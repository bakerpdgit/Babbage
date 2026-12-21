import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine} from '../core/machine.js'
import {pitch} from '../core/contact.js'
import {shiftFrame,station} from '../core/decade.js'
import {fixture,inventory} from '../audit/transmission.js'
import {setStroke} from '../audit/mill.js'
import {inspectDecade} from '../audit/decade.js'

test('the shaft takes the load before the bolt clears and holds it through relocking',()=>{
  for(let i=0;i<=16;i++)for(let j=0;j<=16;j++){
    const s={lift:i*8,shift:j}
    for(const phi of [0,15,45,60,90,165,240,270,285,315,330,360]){
      const f=shiftFrame(s,phi)
      if(phi<=60)assert.equal(f.lift,i*8)
      if(phi>=270)assert.equal(f.lift,j*8)
      if(phi>=15&&phi<=315)assert.equal(f.clutch,1)
      if(phi>=60&&phi<=270)assert.equal(f.withdrawn,6)
      if(phi===315)assert.equal(station(f.lift),j)
    }
  }
  for(const lift of [-8,4,136,NaN])assert.throws(()=>station(lift),/out of register/)
})

test('a shifted operand seats on the correct physical stops in both banks',()=>{
  const m=new Machine()
  for(let n=0;n<=16;n++){
    const right='9876543210987654'
    setStroke(m,'0',right,false,'P',n)
    const digits=[...(right+'0'.repeat(n)).padStart(32,'0')].reverse().map(Number)
    m.advance(45)
    assert.equal(m.view.bank.lock,0)
    assert.equal(m.view.bank.bail,0)
    assert.deepEqual(m.view.bank.limits,digits.map(x=>x*pitch))
    m.advance(60)
    assert.equal(m.view.bank.lock,1)
    for(const [i,r] of m.view.rows.entries())assert.ok(Math.abs(r.dx-digits[i]*pitch)<1e-8)
    m.advance(105)
    assert.equal(m.view.bank.bail,60)
    assert.deepEqual(m.axes.P.digits,digits)
  }
})

test('missing indexing, probing and stop links interrupt Turbo even after warming the detent cache',()=>{
  new Machine().run()
  for(const id of ['clutch','pinion','shaft','rack','bolt','carrier','bail','lock','zero',
    'key.13','shoe.31','counter']){
    const part='decade.'+id,m=new Machine({remove:[part]})
    assert.throws(()=>m.run(),/Selector path interrupted/)
    assert.equal(m.failure.part,part)
    assert.equal(m.done,false)
  }
})

test('a displaced key cannot reuse a cached detent or advance a single wheel',()=>{
  const m=new Machine()
  setStroke(m,'0','1',false,'P',8)
  m.advance(165)
  setStroke(m,'0','1',false,'P',8)
  m.advance(45)
  m.stroke.mill.plan.keys[0]=2*pitch
  assert.throws(()=>m.advance(60),/Stop moved/)
  assert.equal(m.phi,60)
  assert.equal(m.failure.part,'decade.shoe.8')
  assert.ok(m.axes.P.digits.every(x=>x===0))
})

test('seek, snapshot and restore agree across a moving and locked selector',()=>{
  const m=new Machine({bootstrap:true})
  while(m.stroke.kind!=='shift'||m.stroke.shift!==14)m.step('cycle')
  const start=m.position
  for(const delta of [165,315,360+105]){
    m.seek(start+delta)
    const snapshot=m.snapshot(),view=m.view
    assert.deepEqual(new Machine().restore(snapshot).view,view)
    m.step('card')
    assert.deepEqual(m.seek(start+delta).view,view)
  }
})

test('assembled inspection rejects a misplaced stop and a displaced bolt',()=>{
  const {engine,m}=fixture()
  setStroke(m,'0','9988776655443322',false,'P',8)
  m.phi=105
  engine.update(m,true,'engine')
  const parts=inventory(engine)
  const report={locked:0,contacts:0,mesh:0,poses:0}
  inspectDecade(parts,m.view,report)
  assert.equal(report.contacts,32)
  for(const name of ['stop rods','bolt','keys','pinion']){
    const p=parts.find(p=>p.name==='Decade '+name)
    p.x+=.3
    assert.throws(()=>inspectDecade(parts,m.view,report),/Decade/)
    p.x-=.3
  }
  // Put a stationary guide into the path of a moving key. Registration
  // of the key itself remains correct, so the collision test must catch it.
  const guide=parts.find(p=>p.name==='Decade standards')
  const key=parts.find(p=>p.name==='Decade keys')
  Object.assign(guide,{x:key.x,y:key.y,z:key.z})
  assert.throws(()=>inspectDecade(parts,m.view,report),/Decade standards.*gap/)
})
