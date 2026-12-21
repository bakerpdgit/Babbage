import assert from 'node:assert/strict'
import { test } from 'node:test'
import { Box3, Vector3, Matrix4 } from 'three'
import { Machine } from '../core/machine.js'
import { pitch,tooth } from '../core/kinematics.js'
import { rackPreload } from '../core/contact.js'
import { stations,height,crossbars } from '../core/transmission.js'
import { buildEngine } from '../geometry/engine.js'

// Only texture lettering needs a browser. Retain the actual meshes, transforms
// and machine update, including the half-turn of both front rack banks.
function buildFixture(){
  const noop=()=>{}
  const context={fillRect:noop,strokeRect:noop,clearRect:noop,fillText:noop,
    beginPath:noop,arc:noop,stroke:noop,fill:noop}
  const previous=globalThis.document
  globalThis.document={createElement:()=>({getContext:()=>context})}
  try{
    const engine=buildEngine()
    engine.update(new Machine(),true,'engine')
    engine.root.updateMatrixWorld(true)
    return engine
  }finally{
    if(previous===undefined)delete globalThis.document
    else globalThis.document=previous
  }
}

const engine=buildFixture()
const meshes=engine.root.children.filter(o=>o.isMesh&&!o.isInstancedMesh)
const bounds=o=>new Box3().setFromObject(o,true)
// The slides translate only along X. Include every intermediate position
// on both strokes, irrespective of which digits a programme actually drives.
function sweptRack(rack){
  return bounds(rack).expandByVector(new Vector3(9*pitch,0,0))
}
// The cycle drum also has extruded brass hoops.
const racks=meshes.filter(o=>/^(Store|Mill|Product) rack \d+$/.test(o.name))

function parts(name){
  const batch=engine.root.getObjectByName(name)
  batch.geometry.computeBoundingBox()
  return Array.from({length:batch.count},(_,i)=>{
    const matrix=new Matrix4()
    batch.getMatrixAt(i,matrix)
    return batch.geometry.boundingBox.clone().applyMatrix4(matrix)
  })
}

const near=(a,b)=>assert.ok(Math.abs(a-b)<.00005,a+' differs from '+b)
test('both racks and their crossbars remain joined over the complete slide sweep',()=>{
  const beams=parts('Crossbars'),feet=parts('Crossbar feet'),rivets=parts('Crossbar rivets')
  assert.equal(beams.length,34)
  assert.equal(feet.length,68)
  assert.equal(rivets.length,136)
  const rails=racks.filter(o=>o.position.z!==90)
  assert.equal(rails.length,34)
  for(const [i,beam] of beams.entries()){
    const row=Math.floor(i/2)
    const centre=beam.getCenter(new Vector3())
    near(centre.x,crossbars[i%2])
    near(centre.y,height(row))
    near(beam.min.z,bounds(engine.root.getObjectByName('Store rack '+row)).max.z)
    near(beam.max.z,bounds(engine.root.getObjectByName('Mill rack '+row)).min.z)
    for(const k of [i*2,i*2+1]){
      const foot=feet[k]
      near(beam.max.y,foot.min.y)
      assert.ok(foot.min.x<beam.min.x&&foot.max.x>beam.max.x)
      assert.ok(foot.min.z>=beam.min.z&&foot.max.z<=beam.max.z)
      for(const pin of rivets.slice(2*k,2*k+2)){
        near(pin.min.y,foot.max.y)
        assert.ok(pin.min.x>foot.min.x&&pin.max.x<foot.max.x)
        assert.ok(pin.min.z>foot.min.z&&pin.max.z<foot.max.z)
      }
    }
  }
  // Full swept AABBs are sufficient for the rectilinear slides. Adjacent
  // rows can take completely independent strokes, including opposite limits.
  const obstacles=meshes.filter(o=>!rails.includes(o)&&o.visible)
    .map(o=>[o.name||o.position.toArray().join(','),bounds(o)])
  for(const shoe of parts('Guide shoes'))obstacles.push(['shoe',shoe])
  const moving=[...rails.map(bounds),...beams,...feet,...rivets]
  for(const part of moving){
    const sweep=part.clone().expandByVector(new Vector3(9*pitch,0,0))
    // Faces may touch the bearing surfaces but solids may not overlap.
    sweep.expandByScalar(-1e-5)
    for(const [name,box] of obstacles)
      assert.ok(!sweep.intersectsBox(box),'Slide interference with '+name+' at '+JSON.stringify(part))
  }
  for(let row=0;row<16;row++){
    const lower=moving.filter(b=>Math.abs(b.min.y-height(row))<4)
    const upper=moving.filter(b=>Math.abs(b.min.y-height(row+1))<4)
    assert.ok(Math.max(...lower.map(b=>b.max.y))<Math.min(...upper.map(b=>b.min.y)))
  }
})

test('rendered crossbar travel, split tooth phase and clutch gaps follow the live transfer',()=>{
  const m=new Machine()
  while(!m.stroke.route)m.step('cycle')
  for(const angle of [0,45,60,80,180,197,255,264,315,338,359]){
    m.advance(angle-m.phi)
    engine.update(m,true,'engine')
    const t=m.view,beams=parts('Crossbars'),plates=parts('Clutch faces')
    const pinions=engine.root.getObjectByName('Split pinions')
    for(const [i,r] of t.rows.entries()){
      for(const [k,x] of crossbars.entries())
        near(beams[i*2+k].getCenter(new Vector3()).x,x+r.dx)
    }
    let index=0
    for(const port of stations){
      const {id,bank,x}=port
      const seat=id===m.stroke.from?t.sourcePlate:id===m.stroke.axis?t.targetPlate:0
      for(let row=0;row<(id==='P'?16:17);row++,index++){
        const rail=engine.root.getObjectByName((bank.side===1?'Store':'Mill')+' rack '+row)
        near(rail.position.x,bank.x+t.rows[row].dx)
        for(let half=0;half<2;half++){
          const mat=new Matrix4()
          pinions.getMatrixAt(index*2+half,mat)
          const e=mat.elements
          near(e[12],x)
          near(e[13],height(row)+(half?.76:-.76))
          near(e[14],rail.position.z-bank.side*10)
          const expected=tooth/2+bank.side*(rail.position.x-x)/10+(half?1:-1)*rackPreload
          near(e[0],Math.cos(expected))
          near(e[8],Math.sin(expected))
        }
        near(plates[index].min.y-height(row)-1.5,.3*(1-seat))
      }
    }
  }
  engine.update(new Machine(),true,'engine')
  engine.root.updateMatrixWorld(true)
})

test('the quotient rack passes below all four adjacent Mill signs',()=>{
  const bank=racks.filter(o=>o.position.z===44)
  assert.equal(bank.length,17)
  const sweep=sweptRack(bank.sort((a,b)=>b.position.y-a.position.y)[0])
  const signs=meshes.filter(o=>o.geometry.type==='CylinderGeometry' &&
    o.material.map && o.position.z===54 && o.position.x < -84)
  assert.equal(signs.length,4)
  for(const sign of signs){
    const wheel=bounds(sign)
    assert.ok(wheel.min.x<sweep.max.x && wheel.max.x>sweep.min.x)
    // Sign reversal is about Y, preserving the bottom face height.
    const gap=wheel.min.y-sweep.max.y
    assert.ok(gap>0,`sign at x=${sign.position.x}, vertical gap ${gap} mm`)
  }
})

// Full radial envelope of the actual vertices, including the corners of
// the rectangular indicator at intermediate angles of the drum.
function sweptRotor(mesh){
  const box=bounds(mesh)
  const centre=mesh.getWorldPosition(new Vector3())
  const p=new Vector3(),vertices=mesh.geometry.attributes.position
  let radius=0
  for(let i=0;i<vertices.count;i++){
    p.fromBufferAttribute(vertices,i).applyMatrix4(mesh.matrixWorld).sub(centre)
    radius=Math.max(radius,Math.hypot(p.x,p.z))
  }
  for(const axis of ['x','z']){
    box.min[axis]=centre[axis]-radius
    box.max[axis]=centre[axis]+radius
  }
  return box
}

test('product racks clear the drum, ten rings and indicator over a full turn',()=>{
  const slides=racks.filter(o=>o.position.z===90).map(sweptRack)
  assert.equal(slides.length,16)
  const assembly=meshes.filter(o=>o.position.x===-33 && o.position.z>90)
  assert.equal(assembly.length,12)
  assert.equal(new Set(assembly.map(o=>o.position.z)).size,1)
  for(const part of assembly){
    const rotor=sweptRotor(part)
    for(const slide of slides){
      // Require separation in depth even between rack levels, so this
      // covers every trim ring and the complete sweep of the indicator.
      assert.ok(slide.min.x<rotor.max.x && slide.max.x>rotor.min.x)
      const gap=rotor.min.z-slide.max.z
      assert.ok(gap>0,`drum part at y=${part.position.y}, depth gap ${gap} mm`)
    }
  }
})
