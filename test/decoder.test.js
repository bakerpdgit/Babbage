import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine} from '../core/machine.js'
import {studs,position,barrelTurn,barrelFrame,readComb} from '../core/barrel.js'
import {latchGate} from '../core/decoder-power.js'
import {lanes,decode,fitted,instructions,spare} from '../core/decoder.js'
import {parts} from '../core/parts.js'
import {slideLoss} from '../core/gearing.js'
import {fixture} from '../audit/transmission.js'
import {installedBarrel} from '../audit/barrel.js'
import {inspectDrive} from '../audit/barrel-drive.js'

function plan(id=15){
  const p=barrelTurn(readComb(id,studs[id]),[0,0,0,2.8],id===0)
  if(p.late)latchGate(p,1,270)
  return p
}

test('each of the three fence banks admits only the codes which some track uses',()=>{
  // The third bank has no slide for the units of a track.
  const code=ids=>ids.flatMap(id=>Array.from({length:5},(_,j)=>id&(1<<j)?2.5:0)).map((v,i)=>i===spare?0:v)
  assert.equal(fitted[0].length,29)
  for(let i=0;i<32;i++){
    for(const j of [0,1,2]){
      const ids=[0,0,0];ids[j]=i
      const read=j===2?fitted[2].find(id=>id>>1===i>>1):i
      if(j===2&&i<2)assert.deepEqual(decode(code(ids),360),[0,0,-1])
      else if(!fitted[j].includes(read))assert.throws(()=>decode(code(ids),360),/no fence admitted/)
      else assert.equal(decode(code(ids),360)[j],read)
    }
  }
  // Every successor has its fence, and no fence stands idle.
  for(const j of [1,2])assert.deepEqual([...new Set(instructions.map(t=>t[j]).filter(id=>id!==undefined))].sort((a,b)=>a-b),fitted[j])
  for(const [i,bits] of studs.entries()){
    const w=readComb(i,bits)
    assert.deepEqual(w.drops,[i,bits>>5&31,instructions[i][2]??-1])
    assert.equal(w.slides.length,15)
    assert.ok(Object.isFrozen(w.slides))
    for(const [k,unit] of [.46875,1.25].entries())assert.equal(lanes[i].stops[k],position(i)*unit)
  }
  assert.throws(()=>decode([.4,...Array(14).fill(0)],360),/slide travel/)
})

test('fences stay on the old word until both banks release, then read the seated tails',()=>{
  for(const id of [0,4,15,26]){
    const p=plan(id),next=readComb(p.to,studs[p.to])
    let last
    for(let i=0;i<=5760;i++){
      const phi=i/16,f=barrelFrame(p,phi),r=f.register,d=f.drive
      if(phi<=356)assert.deepEqual(r.drops,p.word.drops)
      if(phi>=359.25)assert.deepEqual(r.drops,next.drops)
      if(r.open>0)assert.equal(r.depth,0)
      if(last&&r.slides.some((v,k)=>v!==last.slides[k])){
        assert.equal(r.depth,0)
        assert.equal(r.open,1)
        assert.deepEqual(d.rails,[0,0])
        assert.equal(f.seat,1)
      }
      if(r.depth>2)assert.equal(d.rails[lanes[id].bank],2*(r.depth-2))
      if(d.tilt)assert.equal(d.lock,1)
      last=r
    }
    assert.deepEqual(last.slides,next.slides)
  }
})

test('the real branch can move the shoe only after sensing and before the beam inclines',()=>{
  const p=plan(26)
  const f=a=>barrelFrame(p,a).drive
  assert.equal(f(270).pickup,0)
  assert.ok(f(275).pickup>0&&f(275).pickup<27.5)
  // The gears leave the shoe out by their free play until the blades seat.
  assert.ok(Math.abs(Math.abs(f(277.5).pickup-27.5)-slideLoss(1))<1e-9)
  assert.equal(f(278).pickup,27.5)
  assert.equal(f(277.5).lock,0)
  assert.equal(f(278).lock,1)
  assert.equal(f(278).tilt,0)
  assert.equal(f(282).tilt,Math.PI/4)
  assert.ok(Math.abs(f(300).radius-27.5)<1e-8)
  assert.equal(f(345).tilt,0)
  assert.equal(f(355).pickup,0)
  p.to=null
  assert.throws(()=>f(271),/branch stop/)
  p.to=7
  assert.throws(()=>f(280),/successor stop/)
})

test('broken retention, selected rail or fork stops the engine before the Mill adds',()=>{
  const m=new Machine()
  while(!m.stroke.barrel)m.step('cycle')
  const initial=m.snapshot()
  for(const part of ['bail','bank.0','slide.0','fence.0.3','fence.0.0',
    'scale','crossSlide','trunnion','inputPin','pickup','beam','crosshead']){
    m.restore(initial)
    const axes=structuredClone(m.axes.A)
    m.stroke.barrel.remove=['barrel.'+part]
    assert.throws(()=>m.step('cycle'),e=>/^barrel\./.test(e.part)&&!parts.has(e.part),part)
    assert.deepEqual(m.axes.A,axes)
  }
  // The cheek holds the slides off the teeth while a track is in force.
  const q=plan()
  q.remove=['barrel.retainer']
  assert.throws(()=>barrelFrame(q,5),/pinched by its slides/)
  const p=plan()
  p.remove=['barrel.bank.1']
  assert.throws(()=>barrelFrame(p,280),/before pitch selection/)
  p.remove=[]
  p.late=false
  assert.throws(()=>barrelFrame(p,1),/instruction fence/)
  p.late=true
  p.word=structuredClone(p.word)
  p.word.slides[0]=0
  assert.throws(()=>barrelFrame(p,1),/slide retention/)
})

test('installed audit catches moved teeth, selector contacts, locks and fork joints',()=>{
  const {engine}=fixture(),v=engine.barrelDrive,setup=installedBarrel(engine).drive
  const p=plan(),f=barrelFrame(p,300)
  v.update(f)
  engine.readers.barrel.update(f,p.keys)
  const inspect=()=>inspectDrive(engine,f,setup)
  inspect()
  for(const [name,k] of [['Code slide 1','z'],['Retainer','x'],['Tooth 0.15.2','z'],['Fence 0.15','y'],
    ['Bail 0','y'],['Dog 15','y'],['Selector rail late','y'],['Bank input late','y'],['Bank lift late','y'],
    ['Gate stem 43','y'],['Trunnion','x'],['Input pin','x'],['Lock 1 -1','x'],['Moving datum','x'],
    ['Pickup','x'],['Lift bridge','y'],['Lift heel','y']]){
    const o=v.parts.get(name)
    o.position[k]+=.15
    assert.throws(inspect,Error,name)
    o.position[k]-=.15
  }
})

test('manual product-trip recovery holds the track of the last decision and makes no other',()=>{
  const m=new Machine({limitTrial:'product'})
  assert.throws(()=>m.run(),{kind:'limit'})
  // The branch is chosen at 270 degrees and the drum has turned before the trip.
  const axes=structuredClone(m.axes),id=m.barrel.command,{to}=m.stroke.barrel
  assert.notEqual(to,id)
  assert.throws(()=>barrelFrame({...m.stroke.barrel,to:null},270.5),/branch stop/)
  for(let i=0;i<150;i++){
    m.rearm(.5)
    const f=m.view.barrel
    // The disc runs clear while its roller goes back to the centre.
    if(m.phi>=318)assert.equal(f.position,position(to))
    if(m.phi>=346)assert.equal(Math.abs(f.drive.radius),0)
    assert.equal(m.barrel.command,id)
    assert.equal(m.stroke.barrel.to,to)
  }
  assert.deepEqual(m.axes,axes)
  assert.equal(m.view.barrel.bolt,1)
  assert.equal(m.view.barrel.seat,1)
  assert.deepEqual(new Machine().restore(m.snapshot()).view.barrel,m.view.barrel)
})
