// Draw the engine's separate parts together. Every part stays in the scene
// graph with its own shape, position and visibility, which the updates and
// audits use. The renderer sees one batch per surface finish instead.
import * as T from 'three'
import {MergedParts} from './merged.js'
import {inRoom} from './room.js'

// Most settings of a turn repeat the last angle. Work out a new quaternion
// only when the angle has changed.
for(const [axis,own] of [['x','_x'],['y','_y'],['z','_z']]){
  const {get,set}=Object.getOwnPropertyDescriptor(T.Euler.prototype,axis)
  Object.defineProperty(T.Euler.prototype,axis,{configurable:true,get,set(v){if(v!==this[own])set.call(this,v)}})
}

// Largest shape error of the distant copies, in installed mm. They appear
// only once a pixel covers more than `distant` mm of the engine.
const error=.4
export const distant=.5

const triangles=g=>(g.index?g.index.count:g.attributes.position.count)/3
const plain=m=>m.isMeshStandardMaterial&&!m.transparent&&!m.alphaTest&&!m.vertexColors&&
  !m.map&&!m.alphaMap&&!m.normalMap&&!m.emissiveMap
const finish=m=>[m.metalness,m.roughness,m.emissive.getHex(),m.emissiveIntensity,m.envMapIntensity,m.side,m.flatShading].join()

// Extruded shapes list every corner again for each face which meets there, and
// the graphics card works all of them out. The drawn copy lists each corner
// once, unless its faces differ in direction or lettering. The picture stays
// the same.
const shared=new WeakMap()
export function shareCorners(geometry){
  const every=Object.values(geometry.attributes)
  if(geometry.index||geometry.attributes.position.count<100||every.some(a=>!(a.array instanceof Float32Array)))return geometry
  if(!shared.has(geometry)){
    const from=Object.entries(geometry.attributes).map(([name,a])=>({name,size:a.itemSize,array:a.array}))
    const {count}=geometry.attributes.position,first=[],index=new Uint32Array(count)
    // A table of the corners met so far. It has at least twice as many slots.
    const slots=new Int32Array(2**Math.ceil(Math.log2(2*count))).fill(-1),mask=slots.length-1
    const words=from.map(({size,array})=>({size,bits:new Int32Array(array.buffer,array.byteOffset,array.length)}))
    const same=(i,j)=>words.every(({size,bits})=>{
      for(let k=0;k<size;k++)if(bits[size*i+k]!==bits[size*j+k])return false
      return true
    })
    for(let i=0;i<count;i++){
      let h=0
      for(const {size,bits} of words)for(let k=0;k<size;k++)h=Math.imul(h^bits[size*i+k],0x9e3779b1)^h>>>15
      let slot=(h^h>>>13)&mask
      while(slots[slot]>=0&&!same(first[slots[slot]],i))slot=slot+1&mask
      if(slots[slot]<0){slots[slot]=first.length;first.push(i)}
      index[i]=slots[slot]
    }
    const g=new T.BufferGeometry()
    for(const {name,size,array} of from){
      const to=new array.constructor(size*first.length)
      first.forEach((i,at)=>{for(let k=0;k<size;k++)to[size*at+k]=array[size*i+k]})
      g.setAttribute(name,new T.BufferAttribute(to,size))
    }
    g.setIndex(new T.BufferAttribute(first.length<65536?new Uint16Array(index):index,1))
    shared.set(geometry,g)
  }
  return shared.get(geometry)
}

function shapeOf(geometry){
  const g=new T.BufferGeometry(),{attributes,index}=shareCorners(geometry)
  g.setAttribute('position',attributes.position)
  g.setAttribute('normal',attributes.normal)
  g.setIndex(index??Array.from({length:attributes.position.count},(_,i)=>i))
  return g
}

// Most rods share one unit cylinder, so choose its facets for each radius.
const rounds=new Map()
function coarseRod(g,radius,allowed=error){
  const p=g.parameters
  if(g.type!=='CylinderGeometry'||p.radiusTop!==p.radiusBottom||p.heightSegments!==1||p.thetaLength!==2*Math.PI)return null
  const y=g.attributes.position.getY(0),r=g.attributes.position.getZ(0)
  if(Math.abs(y-p.height/2)>1e-6||Math.abs(r-p.radiusTop)>1e-6)return null
  const slack=Math.min(1,allowed/(radius*p.radiusTop))
  const n=[5,6,8,10,12,16,24].find(n=>1-Math.cos(Math.PI/n)<=slack)
  if(!n||n>=p.radialSegments)return null
  const key=[p.radiusTop,p.height,n,p.openEnded].join()
  if(!rounds.has(key))rounds.set(key,new T.CylinderGeometry(p.radiusTop,p.radiusTop,p.height,n,1,p.openEnded))
  return rounds.get(key)
}
const radial=e=>Math.max(Math.hypot(e[0],e[1],e[2]),Math.hypot(e[8],e[9],e[10]))

// One set of batches, holding every part once. Close views use three.js
// batches, which skip parts outside the picture. Distant views merge them.
function buildSet(parts,shape,merge=false,low=()=>null){
  const root=new T.Group(),groups=new Map()
  for(const part of parts){
    const key=finish(part.material)
    if(!groups.has(key))groups.set(key,[])
    groups.get(key).push(part)
  }
  const places=new Map()
  for(const group of groups.values()){
    const shapes=new Map()
    for(const part of group){
      const g=shape(part)
      if(!shapes.has(g))shapes.set(g,shapeOf(g))
      const l=low(part)
      if(l&&!shapes.has(l))shapes.set(l,shapeOf(l))
    }
    if(merge){
      const batch=new MergedParts(group.map(p=>shapes.get(shape(p))),group[0].material)
      group.forEach((part,id)=>{batch.setColorAt(id,part.material.color);places.set(part,{batch,id})})
      inRoom(batch.material)
      root.add(batch)
      continue
    }
    let vertices=0,indices=0
    for(const g of shapes.values()){vertices+=g.attributes.position.count;indices+=g.index.count}
    const material=inRoom(Object.assign(group[0].material.clone(),{userData:{}}))
    material.color.setHex(0xffffff)
    const batch=new T.BatchedMesh(group.length,vertices,indices,material)
    batch.sortObjects=false
    batch.frustumCulled=false
    const ids=new Map([...shapes].map(([g,s])=>[g,batch.addGeometry(s)]))
    for(const part of group){
      const id=batch.addInstance(ids.get(shape(part)))
      batch.setColorAt(id,part.material.color)
      batch.setVisibleAt(id,false)
      const l=low(part)
      places.set(part,{batch,id,shapes:l&&[ids.get(shape(part)),ids.get(l)],low:false})
    }
    root.add(batch)
  }
  return {root,places,fresh:true}
}

function inBackground(jobs,done){
  const worker=new Worker(new URL('./lod-worker.js',import.meta.url),{type:'module'}),shapes=[]
  let left=jobs.length
  worker.onmessage=({data:{id,...shape}})=>{
    shapes[id]=shape
    if(--left===0){worker.terminate();done(shapes)}
  }
  // Full shapes are always correct, so a failure here only costs speed.
  worker.onerror=e=>{worker.terminate();console.warn('Distant shapes unavailable',e.message)}
  jobs.forEach((job,id)=>worker.postMessage({id,...job}))
}

export function batchParts(root){
  // Parents come before children, so one pass settles inherited visibility.
  const nodes=[],parts=[],instanced=[],index=new Map()
  // Sizes and mirrored parts are judged from where each part stands.
  root.updateMatrixWorld(true)
  root.traverse(o=>{
    const node={o,parent:index.get(o.parent)??-1,part:null}
    index.set(o,nodes.length);nodes.push(node)
    if(o.isInstancedMesh)instanced.push({o,node:nodes.length-1,full:o.geometry,first:o.geometry,low:null})
    else if(o.isMesh&&plain(o.material)&&o.matrixWorld.determinant()>0){
      node.part={o,geometry:o.geometry,version:o.geometry.attributes.position.version,material:o.material,
        moves:0,shown:null,direct:false}
      if(!o.geometry.boundingSphere)o.geometry.computeBoundingSphere()
      parts.push(node.part)
      o.layers.set(1)
    }
  })
  // The renderer gets a flat list of the parts which are drawn alone. It need
  // not search the whole engine for them.
  const alone=new T.Group(),listed=new Uint8Array(nodes.length)
  alone.children=[];alone.updateMatrixWorld=()=>{}
  // Where every node stood when its place was last worked out.
  const placed=new Float64Array(10*nodes.length).fill(NaN),moved=new Uint8Array(nodes.length)
  function place(){
    for(let i=0,k=0;i<nodes.length;i++,k+=10){
      const {o,parent}=nodes[i],p=o.position,q=o.quaternion,s=o.scale
      const own=placed[k]!==p.x||placed[k+1]!==p.y||placed[k+2]!==p.z||placed[k+3]!==q._x||placed[k+4]!==q._y||
        placed[k+5]!==q._z||placed[k+6]!==q._w||placed[k+7]!==s.x||placed[k+8]!==s.y||placed[k+9]!==s.z
      if(own){
        placed[k]=p.x;placed[k+1]=p.y;placed[k+2]=p.z;placed[k+3]=q._x;placed[k+4]=q._y
        placed[k+5]=q._z;placed[k+6]=q._w;placed[k+7]=s.x;placed[k+8]=s.y;placed[k+9]=s.z
        o.updateMatrix()
      }
      if(moved[i]=own||parent>=0&&moved[parent]?1:0){
        if(parent<0)o.matrixWorld.copy(o.matrix)
        else o.matrixWorld.multiplyMatrices(nodes[parent].o.matrixWorld,o.matrix)
      }
    }
  }
  const drawing=new T.Group(),shown=new Uint8Array(nodes.length),lows=new Map(),rodLows=new Map()
  let near=buildSet(parts,p=>p.geometry),far=null,current=near
  drawing.add(near.root,alone)

  const eye=new T.Vector3(),point=new T.Vector3(),ball=new T.Sphere(),matrix=new T.Matrix4(),frustum=new T.Frustum()
  // Close up, sort one family of instances by distance and leave out those
  // outside the picture. The original keeps its order for the next update.
  function sortInstances(entry,range){
    const {o,full}=entry,shapes=[full,entry.low??full].map(shareCorners)
    entry.copies??=shapes.map(()=>{
      const copy=new T.InstancedMesh(full,o.material,o.instanceMatrix.count)
      copy.frustumCulled=false
      if(o.instanceColor)copy.instanceColor=new T.InstancedBufferAttribute(new Float32Array(o.instanceColor.array.length),3)
      drawing.add(copy)
      return copy
    })
    if(!full.boundingSphere)full.computeBoundingSphere()
    const used=[0,0]
    for(let i=0;i<o.count;i++){
      matrix.fromArray(o.instanceMatrix.array,16*i).premultiply(o.matrixWorld)
      ball.copy(full.boundingSphere).applyMatrix4(matrix)
      if(!frustum.intersectsSphere(ball))continue
      const k=ball.center.distanceTo(eye)-ball.radius>range?1:0,copy=entry.copies[k],at=used[k]++
      matrix.toArray(copy.instanceMatrix.array,16*at)
      if(o.instanceColor)for(let c=0;c<3;c++)copy.instanceColor.array[3*at+c]=o.instanceColor.array[3*i+c]
    }
    entry.copies.forEach((copy,k)=>{
      copy.geometry=shapes[k];copy.material=o.material
      copy.count=used[k];copy.visible=used[k]>0
      copy.instanceMatrix.needsUpdate=true
      if(copy.instanceColor)copy.instanceColor.needsUpdate=true
    })
  }

  // Draw what the scene graph shows now. Beyond `range` mm from the camera
  // a distant copy cannot be told from the full shape.
  function sync(isFar,camera,range){
    place()
    camera.updateMatrixWorld()
    eye.setFromMatrixPosition(camera.matrixWorld)
    frustum.setFromProjectionMatrix(matrix.multiplyMatrices(camera.projectionMatrix,camera.matrixWorldInverse))
    const next=isFar&&far?far:near
    if(next!==current){current.root.visible=false;next.root.visible=true;current=next;next.fresh=true}
    const all=current.fresh
    current.fresh=false
    alone.children.length=0
    for(let i=0;i<nodes.length;i++){
      const {o,parent,part}=nodes[i]
      const visible=o.visible&&(parent<0||shown[parent]===1)
      shown[i]=visible?1:0
      // Whatever hangs from a listed part is found through it.
      const under=parent>=0&&listed[parent]===1
      listed[i]=under?1:0
      if(!part){
        if(visible&&!under&&(o.isMesh||o.isLine||o.isPoints||o.isSprite)){listed[i]=1;alone.children.push(o)}
        continue
      }
      // A part showing another finish or shape is drawn by itself.
      const direct=o.material!==part.material||o.geometry!==part.geometry||
        o.geometry.attributes.position.version!==part.version
      if(direct!==part.direct){part.direct=direct;o.layers.set(direct?0:1)}
      if(direct&&visible&&!under){listed[i]=1;alone.children.push(o)}
      if(moved[i])part.moves++
      const place=current.places.get(part),use=visible&&!direct
      if(all||use!==part.shown){part.shown=use;place.batch.setVisibleAt(place.id,use)}
      if(!use)continue
      // Each set knows how far it has followed the part. One hidden until now
      // may have moved while the other set was drawn.
      if(place.moves!==part.moves){place.moves=part.moves;place.batch.setMatrixAt(place.id,o.matrixWorld)}
      if(place.shapes){
        const {center,radius}=part.geometry.boundingSphere
        const low=point.copy(center).applyMatrix4(o.matrixWorld).distanceTo(eye)-radius*o.matrixWorld.getMaxScaleOnAxis()>range
        if(low!==place.low){place.low=low;place.batch.setGeometryIdAt(place.id,place.shapes[Number(low)])}
      }
    }
    if(current===far)for(const batch of far.root.children)batch.commit()
    for(const entry of instanced){
      const {o}=entry
      // The engine may choose its own close-up shape on any frame.
      if(o.geometry!==entry.low)entry.full=o.geometry
      entry.low=rodLows.get(o)??lows.get(entry.full)??lows.get(entry.first)??null
      const visible=shown[entry.node]===1,sorted=visible&&!isFar&&triangles(entry.full)*o.count>5000
      o.geometry=isFar&&entry.low||entry.full
      o.layers.set(sorted?1:0)
      if(sorted)sortInstances(entry,range)
      else if(entry.copies)for(const copy of entry.copies)copy.visible=false
    }
  }

  // Prepare the distant copies in the background, largest saving first.
  function prepare(done,simplifyAll=inBackground){
    const jobs=new Map()
    const request=(g,scale,count)=>{
      const job=jobs.get(g)??{scale:0,count:0}
      job.scale=Math.max(job.scale,scale);job.count+=count
      jobs.set(g,job)
    }
    const rods=new Map()
    for(const part of parts){
      const rod=coarseRod(part.geometry,radial(part.o.matrixWorld.elements))
      if(rod)rods.set(part,rod)
      else request(part.geometry,part.o.matrixWorld.getMaxScaleOnAxis(),1)
    }
    for(const {o,full} of instanced){
      let scale=0,radius=0
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,matrix)
        scale=Math.max(scale,matrix.getMaxScaleOnAxis());radius=Math.max(radius,radial(matrix.elements))
      }
      // Facets show sooner under lettering, so keep the figure drums rounder.
      const rod=radius&&coarseRod(full,radius,o.material.map?error/4:error)
      if(rod)rodLows.set(o,rod)
      // Lettering needs its texture positions, so keep other lettered shapes.
      else if(scale&&!o.material.map)request(full,scale,o.count)
    }
    const list=[...jobs].map(([g,j])=>({g,...j,work:triangles(g)*j.count}))
      .filter(j=>triangles(j.g)>12&&j.work>150).sort((a,b)=>b.work-a.work)
    simplifyAll(list.map(({g,scale})=>({position:g.attributes.position.array,index:g.index?.array??null,tolerance:error/scale})),shapes=>{
      shapes.forEach((shape,i)=>{
        const low=new T.BufferGeometry()
        low.setAttribute('position',new T.BufferAttribute(shape.position,3))
        low.setAttribute('normal',new T.BufferAttribute(shape.normal,3))
        low.setIndex(new T.BufferAttribute(shape.index,1))
        // Keep the original if it could not be reduced usefully.
        if(triangles(low)<.8*triangles(list[i].g))lows.set(list[i].g,low)
      })
      const low=p=>rods.get(p)??lows.get(p.geometry)??null
      far=buildSet(parts,p=>low(p)??p.geometry,true)
      far.root.visible=false
      // Give the close batches both shapes, to use whichever suits each part.
      for(const batch of near.root.children)batch.dispose()
      near.root.removeFromParent()
      current=near=buildSet(parts,p=>p.geometry,false,low)
      drawing.add(near.root,far.root)
      done?.()
    })
  }
  return {drawing,sync,prepare,get sets(){return {near,far,parts,instanced}}}
}
