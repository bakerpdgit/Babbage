import test from 'node:test'
import assert from 'node:assert/strict'
import {audit,cageBodies,MechanicalFault} from '../core/assembly.js'
import {layout,benchStops} from '../core/bench.js'

// Broad-phase regression for the actual Three meshes. Start at the plinth
// and visit touching bounding boxes. This can disprove connectivity but
// cannot prove contact, so also check the specific mates below.
import {Box3,MeshBasicMaterial} from 'three'
import {Bench} from '../core/bench.js'
import {buildCarriage} from '../geometry/carriage.js'
const model=buildCarriage(()=>new MeshBasicMaterial())
function findLoose(){
  model.root.updateMatrixWorld(true)
  const all=[]
  model.root.traverseVisible(mesh=>{
    if(!mesh.isMesh)return
    const box=new Box3().setFromObject(mesh).expandByScalar(.0001)
    const name=mesh.parent.name||mesh.name||mesh.geometry.type
    all.push({box,name})
  })
  const visited=[all.shift()]
  for (const {box} of visited){
    for(let i=all.length-1;i>=0;i--){
      if(box.intersectsBox(all[i].box))visited.push(...all.splice(i,1))
    }
  }
  return all.map(a=>a.name+' '+['x','y','z'].map(c=>((a.box.min[c]+a.box.max[c])/2).toFixed(1)).join(' '))
}

const cases=[
  {left:'099999',op:'+',right:'1'},
  {left:'100000',op:'-',right:'1'},
  {left:'000000',op:'+',right:'999999',restore:true}
]

test('all rendered parts remain connected to the stand at stops and between them',()=>{
  for(const config of cases){
    const bench=new Bench(config)
    const angles=benchStops.flatMap((p,i)=>i?[(p+benchStops[i-1])/2,p]:[p])
    for(const p of angles){
      model.update(bench.solve(p))
      assert.deepEqual(findLoose(),[],config.op+' at '+p)
    }
  }
  const hook=model.root.getObjectByName('hook.0')
  hook.position.y+=300
  assert.ok(findLoose().some(s=>s.includes('hook.0')))
})

test('the solid check rejects lost supports, open clutches and interferences',()=>{
  const bench=new Bench(cases[0])
  const displace=(angle,id,axis,mm,kind)=>{
    const f=bench.solve(angle)
    const parts=f.rows.map((_,i)=>cageBodies(layout,f,i))
    parts.flat().find(body=>body.id===id)[axis]+=mm
    assert.throws(()=>audit(layout,f,parts),e=>e instanceof MechanicalFault &&
      [e.part,e.mate].includes(id) && e.kind===kind && e.phi===angle,id)
  }
  displace(180,'hook.0','z',-.3,'missing')
  displace(195,'bridge.1','x',-.2,'missing')
  displace(255,'bridge.1','y',.2,'collision')
  displace(90,'sleevePlate.1','y',.2,'missing')
  displace(90,'sourcePlate.1','angle',.02,'missing')
  displace(35,'rearRack.2','z',-.05,'collision')
  displace(270,'sleeve.2','x',-.4,'collision')
  displace(286,'sector.2','x',.1,'missing')
})

test('restored nonzero sources reset their dogs only once the rack comes home',()=>{
  const b=new Bench({...cases[0],restore:true})
  assert.equal(b.solve(345).rows[0].open,1)
  assert.equal(b.solve(350).rows[0].open,.5)
  const f=b.solve(360)
  assert.deepEqual(f.rows.map(r=>r.open),b.solve(0).rows.map(r=>r.open))
  assert.ok(f.rows.every(r=>r.locked&&!r.warningSet&&!r.latched))
})

test('the wires unload before the bridges withdraw or the sectors turn',()=>{
  for(const config of cases.slice(0,2)){
    const b=new Bench(config)
    for(let n=0;n<=400;n++){
      const f=b.solve(240+n/10)
      if(f.phi>=265)assert.ok(f.rows.every(r=>!r.wire&&!r.incoming))
      if(f.bail)assert.ok(f.rows.every(r=>!r.bridge))
      if(f.phi<265)assert.ok(f.rows.slice(1,5).every(r=>!r.bridgeOffset))
    }
    assert.ok(b.solve(360).rows.every(r=>r.locked&&!r.latched&&!r.carry&&!r.travel))
  }
})
