import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine} from '../core/machine.js'
import {selector} from '../core/decade.js'
import {detectorPlan,detector,counterFrame} from '../core/counter.js'
import {candidates,gap} from '../audit/scene.js'
import {fixture,inventory} from '../audit/transmission.js'
import {inspectCounters} from '../audit/counter.js'
import {inspectPickup} from '../audit/pickup.js'
import {countStroke,setStroke} from '../audit/mill.js'

function sense(m,axis,row,digit){
  const digits=m.axes[axis].digits
  digits[row]=digit
  m.done=false
  m.lift=row*selector.spacing
  const counter=detectorPlan(axis,row,digit,false,m.config.remove)
  const stroke={kind:'sense',axis,direction:1,counts:digits.map(()=>0),counter}
  m.sequence=[stroke].values()
  m.next()
  return counter
}

test('both lanes discriminate all ten pin angles at every station, including Q guard',()=>{
  for(const axis of ['J','Q']){
    const m=new Machine(),digits=m.axes[axis].digits
    for(let row=0;row<digits.length;row++)for(let d=0;d<10;d++){
      const p=sense(m,axis,row,d)
      const before=digits.slice()
      m.advance(165)
      assert.equal(m.view.counter.state,null)
      m.advance(15)
      const held=m.view.counter
      assert.deepEqual(held.state,{zero:d===0,nine:d===9})
      assert.equal(p.blocked,undefined)
      m.advance(60)
      assert.deepEqual(m.view.counter.travel,[0,0])
      assert.deepEqual(m.view.counter.slides,held.slides)
      assert.equal(p.blocked,axis==='J'?d===0:d===9)
      m.step('cycle')
      assert.deepEqual(digits,before)
      assert.equal(p.ready,!p.blocked)
      const count={kind:'count',axis,counter:p,direction:axis==='J'?-1:1}
      const start=()=>{
        m.done=false
        m.sequence=[count].values()
        m.next()
      }
      if(p.blocked){
        // A full quotient stops the engine, so its head has no disc to send it home.
        const end=counterFrame(p,360,'sense')
        assert.equal(end.y,axis==='J'?detector.home:end.drive.drum.stop)
        assert.throws(start,/Counter not armed/)
        continue
      }
      start()
      m.advance(axis==='J'?62.5:122.5)
      assert.ok(Math.abs(m.view.rows[row].moved-.5)<1e-10)
      assert.deepEqual(m.view.counter.state,held.state)
      m.step('cycle')
      before[row]+=count.direction
      assert.deepEqual(digits,before)
      assert.equal(m.view.counter.y,detector.home)
      assert.equal(p.used,true)
      assert.throws(start,/Counter not armed/)
    }
  }
})

test('J zero advances the selector and a retained J reading authorises just one addition and count',()=>{
  const m=new Machine()
  let added=0,spent=0,skips=0
  while(!m.trace.length){
    const {kind,counter:p}=m.stroke
    m.step('cycle')
    if(kind==='sense'){
      if(p.blocked){
        assert.equal(m.stroke.kind,'shift')
        skips++
      }else{
        assert.equal(m.stroke.kind,'add')
        assert.equal(m.stroke.counter,p)
        added++
      }
    }else if(kind==='add'&&p){
      assert.equal(m.stroke.kind,'count')
      assert.equal(m.stroke.counter,p)
    }else if(kind==='count'){
      assert.equal(m.stroke.kind,'sense')
      assert.equal(m.stroke.counter.digit,p.digit-1)
      spent++
    }
  }
  assert.deepEqual([added,spent,skips],[4,4,16])
})

function division(){
  const m=new Machine()
  const cards=m.config.cards
  cards[0]={...cards[0],op:'/',a:{id:1,restore:true},b:{id:2,restore:true},dest:[4]}
  m.reset()
  while(m.stroke.kind!=='sense')m.step('cycle')
  return m
}

test('divisor scan cannot arm a count, and a zero divisor halts before loading the remainder',()=>{
  const m=division()
  while(m.stroke.counter?.divisor){
    const p=m.stroke.counter
    m.step('cycle')
    assert.equal(p.ready,false)
    assert.equal(p.blocked,p.row!==13)
    assert.equal(m.view.counter?.clamp??0,0)
  }
  const z=division()
  z.axes.J.digits.fill(0)
  assert.throws(()=>z.step('card'),/Division by zero/)
  assert.equal(z.stroke.counter.row,0)
  assert.equal(z.axes.P.digits.some(Boolean),false)
})

test('a tenth subtraction is blocked by Q at nine before the remainder can move',()=>{
  const m=division()
  // Put 0.001 on the divisor after transfer. 1 / 0.001 exceeds three integer places.
  m.axes.J.digits.fill(0)
  m.axes.J.digits[10]=1
  while(m.stroke.counter?.axis!=='Q'||m.stroke.counter.digit!==9)m.step('cycle')
  const before=structuredClone(m.axes)
  assert.throws(()=>m.step('cycle'),/Quotient overflow/)
  assert.equal(m.stroke.counter.blocked,true)
  assert.deepEqual(m.axes,before)
})

test('missing links, a displaced wheel or a lost clamp prevent a count',()=>{
  for(const [part,why] of [['head',/Invalid counter reading/],['nine',/Invalid counter reading/],['clamp',/Premature reading/],['bolt',/Counter beyond stop/]])
    assert.throws(()=>new Machine({remove:['counter.'+part]}).run(),why,part)
  // Without its slide no place of the divisor shows a nought.
  assert.notEqual(new Machine({remove:['counter.zero']}).step('card').trace[0].result,new Machine().step('card').trace[0].result)
  // Without its pin a wheel lets both feelers through, whatever it shows.
  for(const [axis,part] of [['J','zeroPin.J.0'],['Q','counter.Q.0']])for(const digit of [0,4,9]){
    const sound=new Machine(),bare=new Machine({remove:[part]}),seen=x=>{sense(x,axis,0,digit);x.advance(180);return x.view.counter.state}
    const a=seen(sound),b=seen(bare)
    assert.deepEqual([b.zero,b.nine],[false,false])
    assert.deepEqual([a.zero,a.nine],[digit===0,digit===9])
  }
  const m=new Machine()
  sense(m,'Q',0,8)
  m.advance(180)
  m.axes.Q.digits[0]=7
  assert.throws(()=>m.step('cycle'),/Wheel moved during sensing/)
  const slipped=new Machine()
  const c=sense(slipped,'J',1,4)
  slipped.advance(180)
  c.held[0]=0
  assert.throws(()=>slipped.advance(60),/Lost counter reading/)
  const shifted=new Machine()
  sense(shifted,'J',0,1)
  shifted.lift=selector.spacing
  assert.throws(()=>shifted.advance(90),/Counter decade out of register/)
  const lost=new Machine()
  while(lost.stroke.kind!=='add')lost.step('cycle')
  lost.stroke.counter.held[0]=0
  assert.throws(()=>lost.step('cycle'),/Lost counter reading/)
  assert.equal(lost.axes.P.digits.some(Boolean),false)
})

test('seek and replay retain the head setting through test, work and count',()=>{
  const m=new Machine()
  while(!m.stroke.counter||m.stroke.counter.digit!==4)m.step('cycle')
  for(const angle of [210,85,62.5]){
    m.advance(angle)
    const snap=m.snapshot(),head=m.view.counter,axes=structuredClone(m.axes)
    m.step('cycle')
    m.seek(snap.position)
    assert.deepEqual(m.view.counter,head)
    assert.deepEqual(m.axes,axes)
    const copy=new Machine().restore(snap)
    assert.deepEqual(copy.view.counter,head)
    assert.deepEqual(copy.axes,axes)
    m.step('cycle')
  }
})

test('the assembled test rejects displaced pins and keeps the head clear of a full pickup',()=>{
  const {engine,m}=fixture()
  const stats={contacts:0,poses:0,dogs:0,wheels:0,bolts:0}
  sense(m,'Q',16,9)
  m.advance(180)
  engine.update(m,true,'engine')
  inspectCounters(engine,m,stats)
  const pins=engine.root.getObjectByName('Counter pins')
  pins.position.z+=.3
  assert.throws(()=>inspectCounters(engine,m,stats),/Counter pins/)
  pins.position.z=0
  for(const row of [0,8,16]){
    setStroke(m,'9'.repeat(32),'9'.repeat(16),true,'P',row)
    m.axes.J.digits.fill(9)
    m.axes.Q.digits[row]=8
    m.sequence=[{...m.stroke,driver:'J',counter:countStroke(m,'Q',row).counter}].values()
    m.next()
    m.advance(10)
    engine.update(m,true,'engine')
    inspectPickup(engine,m,stats)
    assert.equal(inventory(engine).filter(p=>p.motion==='counter').length,169)
  }
})

// A contact path is necessary for support. It does not establish that a
// particular joint can carry its load. Use fresh envelopes for this test
// so the contact tolerance never changes the collision audit.
function checkSupports(engine){
  const parts=inventory(engine)
  const supported=new Set(),pairs=[]
  for(const part of parts){
    if(part.motion!=='counter')supported.add(part)
    // Include tangent faces in the broad phase despite Float32 rounding.
    part.a+=.0001
    part.b+=.0001
    part.c+=.0001
  }
  candidates(parts,(a,b)=>{
    if((a.motion==='counter'||b.motion==='counter')&&gap(a,b)<=.0003)pairs.push([a,b])
  })
  for(let prior=-1;prior!==supported.size;){
    prior=supported.size
    for(const [a,b] of pairs){
      if(supported.has(a))supported.add(b)
      if(supported.has(b))supported.add(a)
    }
  }
  for(const part of parts)if(!supported.has(part))assert.fail('Detached '+part.id)
}

test('all counter parts retain a contact path to the assembly through test and count',()=>{
  const {engine,m}=fixture()
  for(const axis of ['J','Q']){
    const j=axis==='J',row=j?15:16
    const counter=sense(m,axis,row,j?9:8)
    m.sequence=[{kind:'count',axis,counter,direction:j?-1:1}].values()
    for(const kind of ['sense','count']){
      assert.equal(m.stroke.kind,kind)
      for(const phi of [0,4,13,62.5,90,122.5,150,165,180,210,240,255,285,345]){
        m.advance(phi-m.phi)
        engine.update(m,true,'engine')
        checkSupports(engine)
      }
      m.step('cycle')
    }
  }
  engine.root.getObjectByName('Counter bolt').position.z+=150
  assert.throws(()=>checkSupports(engine),/Detached Counter bolt/)
})
