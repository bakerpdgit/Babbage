import {test} from 'node:test'
import assert from 'node:assert/strict'
import {reading,readPhases,readStop} from '../core/finish.js'
import {Machine} from '../core/machine.js'
import {millFrame,millStroke} from '../core/mill.js'
import {timing,pitch} from '../core/kinematics.js'
import {setStroke,auditMill} from '../audit/mill.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' differs from '+b)
const wheels=axis=>axis.digits.toReversed().join('')

test('positive input drives on return, negative input drives on draw, both restore the ingress',()=>{
  for(const subtract of [false,true]){
    const m=new Machine()
    setStroke(m,'12','5',subtract)
    m.advance(105)
    assert.equal(m.axes.I.digits[0],0)
    assert.equal(m.axes.A.digits[0],subtract?7:2)
    assert.equal(m.view.targetPlate,Number(subtract))
    near(m.view.rows[0].dx,5*pitch)
    m.advance(15)
    assert.equal(m.view.targetPlate,Number(!subtract))
    m.advance(45)
    assert.equal(m.axes.I.digits[0],5)
    assert.equal(m.axes.A.digits[0],7)
    near(m.view.rows[0].dx,0)
    m.advance(150)
    assert.equal(wheels(m.axes.A),String(subtract?7:17).padStart(16,'0'))
  }
})

test('a single swept warning propagates through fifteen cages in both directions',()=>{
  for(const subtract of [false,true]){
    const m=new Machine()
    const small='0999999999999999',large='1000000000000000'
    setStroke(m,subtract?large:small,'1',subtract)
    m.advance(255)
    const r=m.view.rows
    assert.deepEqual(r.map(p=>p.warning),[1,...Array(15).fill(0)])
    assert.equal(r.filter(p=>p.mesh===1).length,15)
    assert.ok(r.slice(1,15).every(p=>p.bridge===1&&p.incoming===2&&p.wire===2))
    m.advance(15)
    assert.ok(m.view.rows.every(p=>!p.wire&&!p.bridge&&!p.incoming))
    assert.ok(m.view.rows.slice(1).every(p=>p.key===2&&p.latched))
    const before=wheels(m.axes.A)
    m.advance(22.5)
    assert.equal(wheels(m.axes.A),before)
    for(const p of m.view.rows.slice(1))near(p.output-p.parallel,subtract?-.5:.5)
    m.advance(22.5)
    assert.equal(wheels(m.axes.A),subtract?small:large)
    m.advance(43)
    assert.ok(m.view.rows.every(p=>!p.mesh&&!p.turn&&!p.key&&!p.warning))
  }
})

test('every decimal pair and both incoming states agree with independent arithmetic',()=>{
  for(const direction of [1,-1])for(let a=0;a<10;a++)for(let b=0;b<10;b++)for(const incoming of [false,true]){
    const seed=direction<0?100:0
    const start=seed+a*10+(direction===1&&incoming?9:0)
    const amount=b*10+Number(incoming)
    const digits=n=>[...String(n).padStart(16,'0')].reverse().map(Number)
    const s={start:digits(start),counts:digits(amount),direction,driver:'J',kind:direction<0?'subtract':'add'}
    s.mill=millStroke(s,{A:{sign:1},J:{digits:s.counts}})
    const end=millFrame(s,timing(315,s.kind))
    assert.deepEqual(end.rows.map(r=>r.digit),digits(start+direction*amount))
  }
})

test('a rounding impulse takes the same gear path, including overflow and underflow stops',()=>{
  const m=new Machine()
  setStroke(m,'99999','1')
  const s=m.stroke
  m.axes.Q.digits[0]=5
  s.rounding=reading(m.axes,'Q')
  for(const phi of readPhases)readStop(s.rounding,phi,m.axes)
  delete s.driver
  delete s.from
  s.mill=millStroke(s,m.axes)
  m.advance(315)
  assert.equal(wheels(m.axes.A),'0000000000100000')
  for(const subtract of [false,true]){
    const blocked=new Machine()
    setStroke(blocked,subtract?'0':'9999999999999999','1',subtract)
    assert.throws(()=>blocked.advance(360),subtract?/underflow/:/overflow/)
    assert.equal(blocked.failure.kind,'limit')
    assert.equal(blocked.phi,315)
  }
})

test('a missing warning, probe, wire or sector stops the carry short of its place',()=>{
  // 99 + 1. The units trip, the tens pass the carry on, the hundreds take it.
  for(const [sum,...lost] of [['100'],['90','pin.A.0','warning.A.0','wire.A.0','lift','bail'],
    ['0','probe.A.1','pin.A.1','bridge.A.1','wire.A.1','key.A.2','sector.A.2'],['190','key.A.1','sector.A.1'],
    ['100','warning.A.1','pin.A.2','bridge.A.0','relay']])
    for(const part of lost.length?lost:[null]){
      const m=new Machine({remove:part?['mill.'+part]:[]})
      setStroke(m,'99','1')
      m.advance(359)
      assert.equal(wheels(m.axes.A),sum.padStart(16,'0'),part)
    }
})

test('corrected Note G operation 11 replays twelve selected borrow sectors',()=>{
  const m=new Machine({corrected:true})
  while(!m.done&&!(m.card?.number===11&&m.stroke.kind==='subtract'&&m.stroke.mill))m.step('cycle')
  assert.ok(!m.done)
  m.advance(255)
  assert.equal(m.view.rows.filter(r=>r.latched).length,12)
  m.advance(37.5)
  const snapshot=m.snapshot()
  const replay=new Machine().restore(snapshot)
  assert.deepEqual(replay.view,m.view)
  m.step('card').seek(snapshot.position)
  assert.deepEqual(replay.axes,m.axes)
  assert.deepEqual(replay.view,m.view)
})

test('rendered Mill checks include full-width and alternating carry and borrow paths',()=>{
  const report=auditMill(15)
  assert.deepEqual(report.runs.map(r=>r.peak),[15,15,8,8,0,0,31,31,0,0])
  assert.ok(report.mesh>0&&report.bridges>0&&report.followers>0&&report.relays>0)
})

test('the relay transfers both senses across the split and cannot be bypassed',()=>{
  for(const subtract of [false,true]){
    const left='9'.repeat(31),right='1'+'0'.repeat(31)
    const m=new Machine()
    setStroke(m,subtract?right:left,'1',subtract,'P')
    m.advance(255)
    assert.equal(m.view.rows[15].wire,2)
    assert.equal(m.view.rows[16].incoming,2)
    m.advance(60)
    assert.equal(wheels(m.axes.P),subtract?'0'+left:right)
    // Without the relay the carry ends at the top of the lower bank.
    const cutOff=new Machine({remove:['mill.relay']})
    setStroke(cutOff,subtract?right:left,'1',subtract,'P')
    cutOff.advance(359)
    assert.equal(wheels(cutOff.axes.P),subtract?'1'+'0'.repeat(15)+'9'.repeat(16):'0'+'9'.repeat(15)+'0'.repeat(16))
  }
})

test('stepped multiplication, division and guard counts use the selected decade',()=>{
  const m=new Machine({corrected:true})
  let counts=0
  while(!m.done&&m.trace.length<4){
    const s=m.stroke
    if(s.mill&&s.kind==='count'){
      counts++
      const start=m.axes[s.axis].digits.slice()
      m.advance(165)
      start[s.offset]+=s.direction
      assert.deepEqual(m.axes[s.axis].digits,start)
    }
    m.step('cycle')
  }
  assert.ok(counts>4)
  assert.equal(m.trace[3].result,'0.7777777777778')
})

test('cached detents match direct pose solutions across both directions and bank sizes',()=>{
  const m=new Machine()
  for(const axis of ['A','P'])for(const subtract of [false,true]){
    setStroke(m,subtract?'1'+'0'.repeat(15):'9'.repeat(15),'1',subtract,axis)
    while(m.phi<358){
      m.step('tooth')
      const t=m.view
      assert.deepEqual(m.axes[axis].digits,t.rows.map(r=>r.digit))
      assert.deepEqual(m.stroke.sectors,t.rows.map(r=>r.latched))
      assert.deepEqual(m.stroke.warnings,t.rows.map(r=>!!r.warning))
    }
  }
})
