import assert from 'node:assert/strict'
import test from 'node:test'
import * as T from 'three'
import {fixture} from '../audit/transmission.js'
import {batchParts,distant,shareCorners} from '../geometry/batch.js'
import {simplify} from '../geometry/lod.js'

const {engine,m}=fixture()
const camera=new T.PerspectiveCamera(30,1,.5,5000)
camera.position.set(300,500,1200);camera.lookAt(0,98,40)
const range=distant*900/(2*Math.tan(Math.PI/12))
const batch=batchParts(engine.root)
// Simplify only the smaller shapes here, to keep the test quick.
batch.prepare(null,(jobs,done)=>done(jobs.map(j=>{
  const triangles=(j.index?.length??j.position.length/3)/3
  if(triangles<900)return simplify(j.position,j.index,j.tolerance)
  return {position:j.position,normal:j.position,index:j.index??Uint32Array.from({length:3*triangles},(_,i)=>i)}
})))
const {near,far,parts,instanced}=batch.sets
const matrix=new T.Matrix4(),color=new T.Color()

function drawn({batch,id}){
  if(batch.isBatchedMesh){
    batch.getMatrixAt(id,matrix);batch.getColorAt(id,color)
    return {visible:batch.getVisibleAt(id),matrix:matrix.elements,color:color.toArray()}
  }
  const d=batch.data.image.data.slice(16*id,16*id+16),e=Array(16).fill(0)
  for(let row=0;row<3;row++)for(let c=0;c<4;c++)e[4*c+row]=d[4*row+c]
  e[15]=1
  return {visible:d[15]===1&&batch.drawn[id]===1,matrix:e,color:Array.from(d.slice(12,15))}
}
const showing=o=>{for(;o;o=o.parent)if(!o.visible)return false;return true}
const close=(a,b,what)=>a.forEach((x,i)=>assert.ok(Math.abs(x-b[i])<=1e-5*Math.max(1,Math.abs(b[i])),what))

function inspect(isFar){
  engine.root.updateMatrixWorld(true)
  batch.sync(isFar,camera,range)
  const set=isFar?far:near
  let batched=0,direct=0
  assert.equal(set.root.visible,true)
  assert.equal((isFar?near:far).root.visible,false)
  for(const part of parts){
    const now=drawn(set.places.get(part)),own=part.o.layers.test(camera.layers)
    // Exactly one of the batch and the part itself may draw it.
    assert.equal(now.visible,showing(part.o)&&!own,part.o.name+' visibility')
    if(own){direct++;continue}
    assert.equal(part.o.material,part.material)
    if(!now.visible)continue
    batched++
    close(now.matrix,part.o.matrixWorld.elements,part.o.name+' position')
    close(now.color,part.o.material.color.toArray(),part.o.name+' colour')
  }
  return {batched,direct}
}

test('every engine part is drawn once, where the model puts it, near and far',()=>{
  const meshes=[]
  engine.root.traverse(o=>{if(o.isMesh)meshes.push(o)})
  assert.ok(parts.length+instanced.length>4900)
  assert.ok(parts.length+instanced.length<=meshes.length)
  for(const view of ['engine','cards','barrelCams','routing','engine'])for(const phi of [0,75,180,300]){
    m.advance(((phi-m.phi)%360+360)%360||360)
    engine.update(m,false,view,3)
    for(const isFar of [true,false]){
      const {batched}=inspect(isFar)
      assert.ok(batched>(view==='engine'?4500:250),view+' draws only '+batched)
    }
  }
})

test('the engine is measured where it stands, not before it is placed',()=>{
  // The same small tree, handed over before anything has worked out its place.
  const root=new T.Group(),rod=new T.CylinderGeometry(1,1,1,32),metal=new T.MeshStandardMaterial()
  const large=new T.Mesh(rod,metal),mirrored=new T.Mesh(rod,metal)
  large.scale.set(20,5,20);mirrored.scale.set(-20,5,20);root.add(large,mirrored)
  const {sets,prepare}=batchParts(root)
  assert.deepEqual(sets.parts.map(p=>p.o),[large])
  const alone=batchParts(new T.Group().add(large))
  alone.prepare(null,(jobs,done)=>done([]))
  const shape=alone.sets.far.root.children[0].spans[0][1]/3
  assert.ok(shape>=4*16,'a rod of 20 mm keeps '+shape+' triangles')
})

test('a part showing another finish or a new shape is drawn by itself',()=>{
  const part=parts.find(p=>p.o.name==='Reader shaft'),other=parts.find(p=>p.material!==part.material)
  engine.update(m,false,'engine',3)
  const before=inspect(true).direct
  part.o.material=other.material
  assert.equal(inspect(true).direct,before+1)
  part.o.material=part.material
  part.o.geometry=part.geometry.clone()
  assert.equal(inspect(false).direct,before+1)
  part.o.geometry=part.geometry
  assert.equal(inspect(false).direct,before)
})

test('sorted instances keep every instance in the picture',()=>{
  camera.position.set(-60,140,260);camera.lookAt(-140,140,60)
  engine.update(m,true,'engine',3)
  inspect(false)
  const frustum=new T.Frustum().setFromProjectionMatrix(matrix.clone().multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
  let sorted=0,culled=0
  for(const {o,full,copies} of instanced){
    if(!copies||o.layers.test(camera.layers))continue
    sorted++
    const wanted=[],ball=new T.Sphere()
    for(let i=0;i<o.count;i++){
      o.getMatrixAt(i,matrix);matrix.premultiply(o.matrixWorld)
      if(frustum.intersectsSphere(ball.copy(full.boundingSphere).applyMatrix4(matrix)))wanted.push(matrix.elements.map(Math.fround).join())
      else culled++
    }
    const got=copies.flatMap(c=>Array.from({length:c.count},(_,i)=>Array.from(c.instanceMatrix.array.slice(16*i,16*i+16)).join()))
    assert.deepEqual(got.sort(),wanted.sort(),o.name)
  }
  assert.ok(sorted>10&&culled>100,sorted+' families, '+culled+' culled')
})

test('distant shapes stay within the allowed error of the full shape',()=>{
  const g=new T.TorusGeometry(10,2,24,96),tolerance=.4
  const low=simplify(g.attributes.position.array,g.index.array,tolerance)
  assert.ok(low.index.length<.35*g.index.count)
  const a=new T.Vector3(),b=new T.Vector3(),c=new T.Vector3(),p=new T.Vector3()
  for(let i=0;i<low.index.length;i+=3){
    [a,b,c].forEach((v,j)=>v.fromArray(low.position,3*low.index[i+j]))
    // The middle of a facet lies furthest inside the true surface.
    p.copy(a).add(b).add(c).divideScalar(3)
    const away=Math.abs(Math.hypot(Math.hypot(p.x,p.y)-10,p.z)-2)
    assert.ok(away<2*tolerance,'error '+away)
  }
})
test('the drawn copy of a shape lists each corner once and keeps every face',()=>{
  const outline=new T.Shape(Array.from({length:40},(_,i)=>new T.Vector2((i%2?9:11)*Math.cos(i*Math.PI/20),(i%2?9:11)*Math.sin(i*Math.PI/20))))
  const full=new T.ExtrudeGeometry(outline,{depth:3,bevelEnabled:false}),copy=shareCorners(full)
  assert.equal(copy.index.count,full.attributes.position.count)
  assert.ok(copy.attributes.position.count<.7*full.attributes.position.count)
  for(const name of Object.keys(full.attributes)){
    const a=full.attributes[name],b=copy.attributes[name]
    for(let i=0;i<a.count;i++)for(let k=0;k<a.itemSize;k++)
      assert.equal(b.array[b.itemSize*copy.index.getX(i)+k],a.array[a.itemSize*i+k])
  }
  assert.equal(shareCorners(full),copy)
  assert.equal(shareCorners(copy),copy)
})
test('a part hidden while the shapes change is in its place when it shows again',()=>{
  const part=parts.find(p=>p.shown&&far.places.get(p)&&near.places.get(p)),{o}=part,home=o.position.clone()
  for(const isFar of [true,false]){
    batch.sync(!isFar,camera,range)
    o.visible=false;o.position.x+=7
    // The other set takes over while the part is hidden, and then it returns.
    engine.root.updateMatrixWorld(true);batch.sync(isFar,camera,range)
    o.visible=true;batch.sync(isFar,camera,range)
    const seen=drawn((isFar?far:near).places.get(part))
    assert.equal(seen.visible,true)
    close(seen.matrix,o.matrixWorld.elements,'the part is drawn where it stands')
  }
  o.position.copy(home)
})
