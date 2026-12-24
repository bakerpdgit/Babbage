import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine} from '../core/machine.js'
import {catchFrame} from '../core/limits.js'
import {follower,combThrow,push} from '../core/control-train.js'
import {inspectTrain,supports} from '../audit/train.js'
import {fixture} from '../audit/transmission.js'
import {setStroke} from '../audit/mill.js'

test('the crank leaves an insertion dwell, draws both P banks and releases before rack return',()=>{
  for(const phi of [0,3,6,12,18,24,30,60,180,210,225,240,255,315,360]){
    const d=combThrow('P',phi)
    assert.equal(d,follower('upper',phi))
    if(phi<=6||phi>=240)assert.equal(d,0)
    if(phi>=30&&phi<=210)assert.equal(d,4)
    if(phi===18||phi===225)assert.equal(d,2)
    assert.equal(push('I',phi,0),0)
  }
  assert.throws(()=>push('Q',12,.4),/Partly inserted/)
})

test('a comb line which is broken stays down, and one without its springs stays up or jams',()=>{
  for(const phi of [30,90,210])for(const key of ['shaft','bearing','cam.I','shoe.I','line.I','gate.I'])
    assert.equal(combThrow('I',phi,['train.'+key]),0,key)
  assert.equal(combThrow('I',300,[]),0)
  assert.equal(combThrow('I',300,['train.buffer.I']),4)
  assert.throws(()=>combThrow('I',90,['train.return.I']),/Spacer against a raised follower/)
  // Without the crank no shaft of the barrel turns either.
  assert.throws(()=>new Machine({remove:['train.shaft']}).step('card'),{part:'barrel.fences'})
})
test('both auxiliary pickups, cap returns, keepers and the valve must transmit',()=>{
  // Without one of these the valve never shuts, and the engine runs past its limit.
  for(const [limitTrial,ids] of [
    ['carry',['capA','gate.keeperA','bellA','cam.close','seat','dog','valve']],
    ['product',['pointer','senseP','line.width','cam.keeperP','capP','bellP','line.close']]
  ])for(const key of ids){
    const m=new Machine({limitTrial,remove:['train.'+key]})
    assert.throws(()=>m.run(),e=>e.kind!=='limit',key)
    assert.equal(m.steam.tripped,false)
  }
  // Without one of these it shuts too early, at a figure which is within the limit.
  const turns=t=>{try{t.run()}catch(e){assert.equal(e.kind,'limit')}return t.cycle}
  for(const [limitTrial,ids] of [['product',['receiverP']],['quotient',['senseA','fence','receiverA']]])for(const key of ids)
    assert.ok(turns(new Machine({limitTrial,remove:['train.'+key]}))<turns(new Machine({limitTrial})),key)
  assert.throws(()=>new Machine({limitTrial:'quotient',remove:['train.return.close']}).run(),{part:'closing slide'})
})

test('a retained dog transmits the closing profile, blocks pulses and resets on rewind',()=>{
  for(const [limitTrial,end] of [['carry',315],['product',315],['quotient',315]]){
    const m=new Machine({limitTrial})
    assert.throws(()=>m.run(),{phi:end,kind:'limit'})
    const origin=m.position-end
    assert.equal(m.steam.tripped,true)
    assert.equal(m.steam.update(.5,true),0)
    assert.equal(m.steam.valve,0)
    assert.throws(()=>m.steam.transmit(end,10,true),/Trip valve shut/)
    m.seek(origin+255)
    assert.equal(m.steam.tripped,false)
    m.advance((end-255)/2)
    const f=catchFrame(m.stroke,m.phi,m.view)
    assert.ok(f.locked)
    assert.equal(f.cutoff,1)
    const copy=new Machine().restore(m.snapshot())
    assert.deepEqual(catchFrame(copy.stroke,copy.phi,copy.view),f)
    assert.throws(()=>copy.drive(1,1,true),{phi:end,kind:'limit'})
    assert.equal(copy.steam.tripped,true)
  }
})

test('normal carriage runs the timing slide past the disengaged dog',()=>{
  const m=new Machine()
  setStroke(m,'111','99')
  m.advance(315)
  const c=catchFrame(m.stroke,m.phi,m.view)
  assert.equal(c.ram,2)
  assert.equal(c.cutoff,0)
  assert.equal(m.steam.tripped,false)
})
test('the installed end motion rejects a displaced follower and a missed valve',()=>{
  const {engine,m}=fixture()
  setStroke(m,'9'.repeat(16),'1')
  m.advance(285)
  engine.update(m,true,'engine')
  assert.deepEqual(supports(engine),[])
  inspectTrain(engine,m)
  const knife=engine.train.parts.get('Knife keeperA')
  knife.position.x+=.3
  assert.throws(()=>inspectTrain(engine,m),/Knife keeperA/)
  knife.position.x-=.3
  engine.train.parts.get('Cutoff stem').position.z-=.25
  assert.throws(()=>inspectTrain(engine,m),/stop valve/)
})
