import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine} from '../core/machine.js'
import {resetPlan} from '../core/reset.js'
import {catchFrame} from '../core/limits.js'
import {setStroke} from '../audit/mill.js'
import {inspectReset} from '../audit/reset.js'
import {fixture,inventory} from '../audit/transmission.js'
import {candidates,gap} from '../audit/scene.js'

function select(m,axis,sign=-1){
  const a=m.axes[axis]
  a.digits=a.digits.map((_,i)=>(9+i*7)%10)
  if(axis!=='P'&&axis!=='Q')a.sign=sign
  m.sequence=[{kind:'clear',axis,direction:-1,reset:resetPlan(axis,a,m.config.remove)}].values()
  m.next()
  return a
}

test('all seven reset routes stop at individual pins and return with both clutches out',()=>{
  for(const axis of ['I','J','P','Q','V6','V7','V11'])for(const sign of [-1,1]){
    const m=new Machine(),a=select(m,axis,sign)
    const {origin,signed}=m.stroke.reset
    const others=()=>Object.entries(m.axes).filter(([key])=>key!==axis)
    const before=structuredClone(others())
    m.advance(120)
    assert.deepEqual(a.digits,m.stroke.start.map(d=>Math.max(0,d-4)))
    if(signed){
      assert.equal(a.sign,sign)
      assert.ok(Math.abs(m.view.signSteps-(sign<0?.5:0))<1e-8)
    }
    m.step('tooth')
    assert.equal(a.sign,1)
    m.advance(180-m.phi)
    assert.equal(m.view.drive.receiver.seat,0)
    assert.equal(m.view.clutch,1)
    for(const [i,r] of m.view.rows.entries()){
      assert.ok(r.caught)
      assert.ok(Math.abs(Math.abs(r.dx)-origin[i]*2*Math.PI)<1e-8)
    }
    m.advance(75)
    assert.equal(m.view.clutch,0)
    assert.ok(m.view.rows.every(r=>!r.caught))
    m.advance(60)
    assert.ok(m.view.rows.every(r=>r.home&&r.dx===0))
    assert.ok(a.digits.every(d=>!d))
    assert.deepEqual(others(),before)
  }
})

test('without its pin or blade a wheel runs on past zero, and without its clutch it stays',()=>{
  const start=i=>(9+i*7)%10,on=i=>(start(i)+1)%10
  for(const [axis,part,row,after] of [['P','reset.P',i=>i<16,on],['P','reset.upper',i=>i>=16,on],['P','reset.blade.P.17',i=>i===17,on],
    ['P','reset.pin.P.4',i=>i===4,on],['Q','counter.Q.16',i=>i===16,on],['Q','reset.blade.Q.3',i=>i===3,on],['Q','reset.Q',()=>true,on],
    ['J','zeroPin.J.2',i=>i===2,on],['J','catch.J.9',i=>i===9,on],['I','catchRail.I',()=>true,on],
    ['J','fork.J.5',i=>i===5,start],['Q','clutch.Q.6',i=>i===6,start],['P','rod.P',i=>i<16,start],['P','selector.upper',i=>i>=16,start],
    ['P','mill.upperBar.3',i=>i===19,start],['I','drawbar.7',i=>i===7,start],['V6','crosshead',()=>true,start]]){
    const m=new Machine({remove:[part]}),a=select(m,axis)
    m.advance(359)
    assert.deepEqual(a.digits,a.digits.map((_,i)=>row(i)?after(i):0),part)
  }
  // The sign wheel has two places only.
  const signed=new Machine({remove:['fork.J.16']}),j=select(signed,'J')
  signed.advance(359)
  assert.equal(j.sign,-1)
  // The racks have to be back before the home jaws close.
  const away=new Machine({remove:['returnDrive']})
  select(away,'P')
  assert.throws(()=>away.step('cycle'),{part:'crossbar',phi:345})
  const m=new Machine(),a=select(m,'I')
  m.advance(90)
  a.digits[0]--
  assert.throws(()=>m.step('cycle'),/outside drive/)
})

test('a mid-reset snapshot reproduces the rack return and the next card',()=>{
  const m=new Machine()
  while(!m.stroke.reset||m.stroke.axis!=='P')m.step('cycle')
  m.advance(113.5)
  const copy=new Machine().restore(m.snapshot())
  assert.deepEqual(copy.view,m.view)
  // To the end of the card, then on into the next.
  for(const x of [m,copy]){x.step('card');x.step('cycle')}
  assert.deepEqual(copy.axes,m.axes)
  assert.equal(m.card.number,2)
  assert.ok(m.axes.P.digits.every(d=>!d))
})

test('both terminal wires raise a keeper for carry and borrow, held through withdrawal',()=>{
  for(const axis of ['A','P'])for(const borrow of [true,false]){
    const m=new Machine()
    setStroke(m,borrow?'0':'9'.repeat(m.axes[axis].digits.length),'1',borrow,axis)
    const frame=()=>catchFrame(m.stroke,m.phi,m.view)
    m.advance(240)
    assert.equal(frame().wire,2)
    assert.equal(frame().keeper,0)
    m.advance(15)
    assert.equal(frame().keeper,2)
    m.advance(15)
    assert.equal(frame().wire,0)
    assert.equal(frame().locked,true)
    assert.throws(()=>m.advance(45),{kind:'limit',part:'limit.'+axis,phi:315})
    assert.match(m.fault,borrow?/underflow/:/overflow/)
    assert.ok(m.axes[axis].digits.every(d=>d===(borrow?9:0)))
  }
})

test('limit trials stop the drive, preserve the deck and replay from the locked position',()=>{
  for(const [limitTrial,id,phi] of [['carry','A',315],['product','width',315],['quotient','quotient',315]]){
    const m=new Machine({limitTrial}),cards=structuredClone(m.config.cards)
    const fault={kind:'limit',part:'limit.'+id,phi}
    assert.throws(()=>m.run(),fault)
    assert.equal(m.steam.valve,0)
    assert.equal(m.trace.length,0)
    assert.deepEqual(m.config.cards,cards)
    if(id==='width')assert.ok(m.axes.A.digits.every(d=>!d))
    if(id==='quotient')assert.equal(m.axes.Q.digits[16],9)
    const axes=structuredClone(m.axes)
    m.seek(m.position-phi+255)
    assert.equal(catchFrame(m.stroke,m.phi,m.view).locked,true)
    assert.throws(()=>m.run(),fault)
    assert.deepEqual(m.axes,axes)
  }
})

test('each excess product place trips independently, while the largest fitting integer passes',()=>{
  for(const [n,place] of [[1,null],[2,29],[20,30],[200,31]]){
    const m=new Machine()
    m.config.cards[0]={...m.config.cards[0],op:'*',a:{id:1,restore:true},b:{id:2,restore:true},dest:[4]}
    m.reset()
    while(m.stroke.kind!=='index')m.step('cycle')
    const set=(a,v)=>a.digits.splice(13,3,...[...String(v).padStart(3,'0')].reverse().map(Number))
    set(m.axes.V1,999)
    set(m.axes.V2,n)
    if(place===null){
      m.step('card')
      assert.deepEqual(m.axes.V4.digits.slice(13),[9,9,9])
    }else{
      assert.throws(()=>m.step('card'),{kind:'limit',part:'limit.width',phi:315})
      assert.equal(m.stroke.probe.place,place)
      assert.ok(m.axes.V4.digits.every(d=>!d))
    }
  }
})

test('a missing limit component or lost keeper inhibits further motion',()=>{
  for(const [limitTrial,part] of [['carry','cap'],['carry','keeper'],['carry','wire'],
    ['carry','trip'],['product','P'],['product','width'],['quotient','quotient']]){
    const name='limit.'+part
    const m=new Machine({limitTrial,remove:[name]})
    assert.throws(()=>m.run(),{kind:'interlock',part:name})
  }
  const m=new Machine()
  setStroke(m,'9'.repeat(16),'1')
  m.advance(255)
  m.stroke.safety.locked=false
  assert.throws(()=>m.step('cycle'),/Limit latch lost/)
})

test('new parts have a support path and inspection detects a displaced blade or keeper',()=>{
  const {engine,m}=fixture()
  select(m,'P')
  m.advance(180)
  engine.update(m,true,'engine')
  const parts=inventory(engine)
  const supported=new Set(parts.filter(o=>o.motion!=='reset')),pairs=[]
  for(const o of parts){o.a+=.0001;o.b+=.0001;o.c+=.0001}
  candidates(parts,(a,b)=>{
    if((a.motion==='reset'||b.motion==='reset')&&gap(a,b)<.0003)pairs.push([a,b])
  })
  for(let n=-1;n!==supported.size;){
    n=supported.size
    for(const [a,b] of pairs)if(supported.has(a)||supported.has(b)){supported.add(a);supported.add(b)}
  }
  assert.deepEqual(parts.filter(o=>!supported.has(o)).map(o=>o.id),[])
  const stats={poses:0,contacts:0,held:0}
  inspectReset(engine,m,stats)
  const blade=engine.root.getObjectByName('Reset blades')
  blade.position.x+=.25
  assert.throws(()=>inspectReset(engine,m,stats),/Reset blades/)
  blade.position.x-=.25
  setStroke(m,'9'.repeat(16),'1')
  m.advance(270)
  engine.update(m,true,'engine')
  inspectReset(engine,m,stats)
  engine.root.getObjectByName('Reset keepers').position.y+=.1
  assert.throws(()=>inspectReset(engine,m,stats),/Reset keepers/)
})
