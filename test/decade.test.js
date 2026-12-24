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

test('a lost shoe, key or comb sends the racks too far or stops them short',()=>{
  const add=(id,digits='9876543210987654')=>{
    const m=new Machine({remove:id?['decade.'+id]:[]})
    setStroke(m,'0',digits,false,'P',8)
    m.advance(360)
    return [...m.axes.P.digits].reverse().join('')
  }
  assert.equal(add(),'00000000987654321098765400000000')
  assert.equal(add('carrier'),'0'.repeat(32))
  assert.equal(add('bail'),'0'.repeat(32))
  assert.equal(add('lock'),'9'.repeat(32))
  assert.equal(add('key.13'),'00000000980654321098765400000000')
  assert.equal(add('shoe.31'),'90000000987654321098765400000000')
})

test('a comb which nothing carries falls to the bottom and one which nothing drives stays',()=>{
  const lift=(from,to,...remove)=>{
    const s={lift:8*from,shift:to,remove}
    return [180,360].map(phi=>shiftFrame(s,phi).lift/8)
  }
  assert.deepEqual(lift(3,7,'none').at(-1),7)
  for(const id of ['clutch','shaft','pinion','rack'])assert.deepEqual(lift(3,7,'decade.'+id),[0,0],id)
  assert.equal(lift(3,7,'decade.bolt')[1],0)
  assert.equal(lift(3,7,'cable.bolt')[1],0)
  for(const id of ['control.cam.index','cable.index','drive.input'])assert.deepEqual(lift(3,7,id),[3,3],id)
  assert.throws(()=>shiftFrame({lift:24,shift:7,remove:['control.cam.bolt']},120),{part:'decade.comb'})
  assert.throws(()=>shiftFrame({lift:24,shift:7,remove:['cable.clutch']},330),{part:'decade.comb'})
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
