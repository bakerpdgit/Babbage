import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine} from '../core/machine.js'
import {pitch} from '../core/contact.js'
import {cams,camAt,indexDrive} from '../core/selector-drive.js'
import {probe,read} from '../core/pickup.js'
import {crankAt} from '../core/pack.js'
import {fixture} from '../audit/transmission.js'
import {programmes,remove} from '../audit/ablation.js'
import {setStroke} from '../audit/mill.js'
import {inspectPickup} from '../audit/pickup.js'

test('all ingress teeth read down, stay held and return while keys retain the draw',()=>{
  const m=new Machine()
  setStroke(m,'0','9876543210987654',false,'P',8)
  const before=m.axes.I.digits.slice()
  m.advance(crankAt(4))
  for(let i=1;i<=9;i++){
    m.step()
    assert.deepEqual(m.axes.I.digits,before.map(x=>Math.max(0,x-i)))
    assert.deepEqual(m.view.bank.keys,before.map(x=>pitch*Math.min(x,i)))
  }
  assert.equal(m.phi,read)
  m.advance(21-read)
  for(let i=1;i<=9;i++){
    m.step()
    assert.deepEqual(m.axes.I.digits,before.map(x=>Math.max(0,x-9+i)))
    assert.deepEqual(m.view.bank.keys,before.map(x=>pitch*x))
    assert.ok(m.axes.P.digits.every(d=>d===0))
  }
  assert.deepEqual(m.axes.I.digits,before)
  assert.equal(m.phi,30)
  m.advance(180)
  assert.ok(m.view.bank.keys.every(x=>x===0))
})

test('division probes J independently and a snapshot during restoration replays the same clamped keys',()=>{
  const m=new Machine({corrected:true})
  while(m.stroke.driver!=='J'||m.stroke.axis!=='P')m.step('cycle')
  const {I,J}=structuredClone(m.axes)
  m.advance(18)
  assert.deepEqual(m.axes.I,I)
  assert.ok(m.axes.J.digits.every(d=>d===0))
  assert.deepEqual(m.view.bank.keys,J.digits.map(d=>d*pitch))
  m.advance(7.27)
  const copy=new Machine().restore(m.snapshot())
  assert.deepEqual(m.axes,copy.axes)
  assert.deepEqual(m.view,copy.view)
  m.advance(30-m.phi)
  assert.deepEqual(m.axes.J,J)
})

test('a lost link leaves its key at zero, and a lost pad lets every rack run on',()=>{
  const add=(remove,shift=6)=>{
    const m=new Machine({remove})
    setStroke(m,'0','9876543210987654',false,'P',shift)
    m.advance(360)
    return [...m.axes.P.digits].reverse().join('')
  }
  assert.equal(add([]),'00000000009876543210987654000000')
  for(const part of ['pickup.gate','pickup.clamp','control.cam.gate','tensioner.clamp','cable.bail','control.link.draw'])
    assert.equal(add([part]),'0'.repeat(32),part)
  // Tooth 13 of the operand is the third figure.
  for(const name of ['stud','dog','fan','tongue','pushrod'])assert.equal(add(['pickup.'+name+'.13']),'00000000009806543210987654000000',name)
  for(const part of ['drive.I','control.cam.seat','control.link.blade','pulley.blade.I.0'])
    assert.equal(add([part]),'0'.repeat(10)+'9'.repeat(16)+'0'.repeat(6),part)
  for(const [part,at] of [['spring.clamp','pickup.keys'],['cable.gate','pickup.dogs'],['spring.draw','crossbar'],['cable.seat','ingress bars'],['returnDrive','crossbar']])
    assert.throws(()=>add([part]),{part:at},part)
})

test('each part of the pack which moves the comb is missed',()=>{
  const config=programmes.carries,good=new Machine(config).run(),like=good.trace.map(t=>t.result)
  for(const part of [...cams.filter(c=>c.shift&&c.id!=='bolt').flatMap(c=>['cam','follower','link'].map(stage=>'control.'+stage+'.'+c.id)),'control.shaft','drive.index']){
    const r=remove(new Machine(config),part,0,90,like)
    assert.equal(r.effect,'acts',part)
    assert.notEqual(r.at,part)
  }
})

test('the driven stroke cannot pass an open pickup, a missing zero blade or an incorrect wind',()=>{
  const state=Object.fromEntries(cams.map(c=>[c.id,camAt(c.id,10)]))
  const plan={keys:[pitch]}
  for(const key of ['gate','seat','blade'])assert.throws(()=>probe(plan,10,{...state,[key]:0}),/out of phase/)
  assert.throws(()=>indexDrive(0,128,270,{index:12.7}),/Missed index/)
})

test('a displaced knife or a detached dog fails inspection using real mesh transforms',()=>{
  const {engine,m}=fixture()
  setStroke(m,'0','9'.repeat(16),false,'P',16)
  m.phi=13
  engine.update(m,true,'engine')
  const stats={poses:0,contacts:0,dogs:0,wheels:0}
  inspectPickup(engine,m,stats)
  assert.equal(stats.wheels,16)
  assert.ok(Math.abs(stats.guideGap-.34)<.00005)
  const guide=engine.root.getObjectByName('Reset standard')
  guide.position.z+=.4
  assert.throws(()=>inspectPickup(engine,m,stats),/lane gap/)
  guide.position.z-=.4
  const edge=engine.root.getObjectByName('Control knife draw')
  edge.position.y+=.2
  assert.throws(()=>inspectPickup(engine,m,stats),/knife draw/)
  edge.position.y-=.2
  engine.root.getObjectByName('Pickup dogs').position.x-=.25
  assert.throws(()=>inspectPickup(engine,m,stats),/Pickup dogs/)
})
