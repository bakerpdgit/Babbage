import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine,readout} from '../core/machine.js'
import {columns} from '../core/program.js'
import {lanes,numberGrid,punchNumber,closeDeck,readNumber,shoulder} from '../core/number.js'
import {fixture} from '../audit/transmission.js'
import {inspectNumber} from '../audit/number.js'

const one=()=>new Machine({numberCards:[punchNumber(1,'1')]})
function at(lane,row){
  const index=numberGrid.findIndex(p=>p.lane===lane&&p.row===row)
  assert.notEqual(index,-1)
  return index
}

test('changing only the holes selects the receiver, sign and all sixteen wheels',()=>{
  const m=one(),p=m.stroke.numberPress
  p.holes=closeDeck([punchNumber(24,'-987.6543210987654')])[0]
  m.advance(330)
  assert.equal(m.stroke.kind,'number')
  assert.equal(p.seats.length,19)
  assert.equal(readNumber(p).axis,'V24')
  assert.equal(readout(m.axes.V24),'0.0000000000000')
  m.step('cycle')
  assert.equal(m.stroke.axis,'V24')
  m.advance(120)
  assert.equal(m.axes.V24.sign,1)
  assert.ok(m.view.signSteps>4&&m.view.signSteps<5)
  m.advance(60)
  assert.equal(readout(m.axes.V24),'-987.6543210987654')
  assert.equal(readout(m.axes.V1),'0.0000000000000')
  m.advance(105)
  assert.ok(m.view.rows.some(r=>r.dx!==0))
  assert.equal(m.view.drive.receiver.seat,0)
  m.step('cycle')
  assert.equal(readout(m.axes.V24),'-987.6543210987654')
  assert.throws(()=>readNumber(p),/No held number/)
})

test('all Store addresses and all ten stops at every place work in sequence',()=>{
  const values=columns.map((_,i)=>(i%2?'-':'')+String((i+1)%10).repeat(3)+'.'+String((i+1)%10).repeat(13))
  const m=new Machine({numberCards:columns.map((id,i)=>punchNumber(id,values[i]))})
  for(const [i,id] of columns.entries()){
    m.step('cycle')
    assert.equal(m.stroke.axis,'V'+id)
    m.step('cycle')
    const expected=values[i].includes('000.')?'0.0000000000000':values[i]
    assert.equal(readout(m.axes['V'+id]),expected)
  }
})

test('a nine and a minus have no hole and rest on the shoulders of their slides',()=>{
  assert.equal(punchNumber(1,'999').filter(Boolean).length,16)
  assert.equal(punchNumber(1,'-999').filter(Boolean).length,15)
  assert.ok(numberGrid.every(p=>p.end||(p.lane===2?p.spare===(p.row===5):p.row!==9||p.spare)))
  const m=new Machine({numberCards:[punchNumber(1,'-900.0000000000009')]})
  m.advance(330)
  assert.deepEqual([2,3,4,18].map(i=>m.view.number.slides[i]),[shoulder(2),19,1,19])
  assert.deepEqual([2,3,4,18].map(i=>m.view.number.contacts[i]),[0,0,1,0])
  m.step('cycle');m.step('cycle')
  assert.equal(readout(m.axes.V1),'-900.0000000000009')
})

test('blank, doubled, misregistered and unsupported selections fail before loading',()=>{
  for(const [damage,re] of [
    [p=>p.holes.fill(false),/No such Store/],
    [p=>p.holes[at(18,8)]=true,/More than one punch/],
    [p=>p.holes[at(0,0)]=false,/No such Store/],
    [p=>{p.holes[at(0,0)]=false;p.holes[at(0,2)]=true;p.holes[at(1,1)]=false},/No such Store/],
    [p=>p.offset=.6,/out of register/]
  ]){
    const m=one(),before=structuredClone(m.axes)
    damage(m.stroke.numberPress)
    assert.throws(()=>m.step('cycle'),re)
    assert.deepEqual(m.axes,before)
  }
  const m=new Machine({numberCards:[punchNumber(1,'1'),punchNumber(1,'2')]})
  m.step('cycle');m.step('cycle')
  assert.throws(()=>m.step('cycle'),/must be empty/)
})

test('lost guides, setting links, drive and release arrest the number bank',()=>{
  // The card reads V01 + 001.0… A slide which finds no head goes to its shoulder.
  for(const [id,part] of [['detent','card'],['withdrawal','pins'],['drive','bed'],]){
    const m=new Machine({remove:['number.'+id]})
    assert.throws(()=>{m.step('cycle');m.step('cycle')},{part:'number.'+part},id)
    assert.equal(readout(m.axes.V1),'0.0000000000000')
  }
  for(const [id,shown,card='1'] of [['spring.'+at(2,0),'-1.0000000000000'],['pin.'+at(2,0),'-1.0000000000000'],['spring.'+at(3,0),'901.0000000000000'],['block.'+at(5,1),'9.0000000000000']]){
    const m=new Machine({numberCards:[punchNumber(1,card)],remove:['number.'+id]})
    m.step('cycle');m.step('cycle')
    assert.equal(readout(m.axes.V1),shown,id)
  }
  assert.throws(()=>new Machine({remove:['number.pin.3']}),/Unknown part/)
  // The card says 1. A rack without its stop runs on to nine, and a wheel
  // which nothing takes along stays at zero.
  const one13='0010000000000000',zero='0'.repeat(16),nines='9'.repeat(16)
  for(const [word,...ids] of [[one13,'number.pinion.16','clutch.V1.16'],['0019000000000000','number.stop.12'],['0010000000000009','number.line.0','number.slide.18'],
    [nines,'number.bank','cards.lever.nmStops'],
    [zero,'drivePinion','crosshead','rod.V1','selector.V1','shoe.13','bridge.13','drawbar.13','fork.V1.13','clutch.V1.13','groove.V1.13']])
    for(const id of ids){
      const m=new Machine({remove:[id]})
      m.step('cycle');m.step('cycle')
      assert.equal([...m.axes.V1.digits].reverse().join(''),word,id)
    }
  // With a line to the selector gone, no plate finds its notches.
  for(const id of ['number.slide.0','number.slide.1','number.rail','number.guide','number.prism','number.link.3','number.pin.0','address.line.tens','address.line.units','address.bar.units','address.plate.24']){
    const m=new Machine({remove:[id]})
    assert.throws(()=>m.step('cycle'),/No such Store column/,id)
    assert.equal(m.stroke.kind,'number')
  }
  // Without the pin for its one, the card is read as V9.
  {
    const m=new Machine({remove:['number.pin.11']})
    m.step('cycle');m.step('cycle')
    assert.deepEqual(['V1','V9'].map(id=>readout(m.axes[id])),['0.0000000000000','1.0000000000000'])
  }
  for(const id of ['number.stuck.0','cards.rod.railUp','number.withdraw','returnDrive']){
    const m=new Machine({remove:[id]})
    m.step('cycle')
    assert.throws(()=>m.step('cycle'))
    assert.equal(m.cycle,1)
    assert.equal(readout(m.axes.V1),'1.0000000000000')
  }
  const m=one()
  m.step('cycle')
  m.stroke.numberPress.seats[5]+=2
  assert.throws(()=>m.step('cycle'),/moved under load/)
})

test('a missing shared drive stops turbo on the first affected number sheet',()=>{
  {
    const m=new Machine({remove:['returnDrive']})
    assert.throws(()=>m.run(),/Racks still out/)
    assert.equal(m.stroke.kind,'load')
    assert.equal(m.stroke.axis,'V1')
    assert.equal(m.phi,345)
    assert.equal(m.axes.V1.digits[13],1)
    assert.equal(m.axes.V2.digits[13],0)
    assert.equal(m.axes.I.digits[13],0)
    assert.equal(m.trace.length,0)
  }
})

test('the held press replays through loading and detects displaced hardware',()=>{
  const m=one(),{engine}=fixture()
  for(const position of [265.25,331,480,630]){
    m.seek(position)
    const copy=new Machine().restore(m.snapshot())
    assert.deepEqual(copy.view.number,m.view.number)
    assert.deepEqual(copy.axes,m.axes)
  }
  m.seek(330)
  engine.update(m,true,'engine')
  const v=engine.readers.number
  inspectNumber(engine,m)
  assert.equal(v.links[1].card.geometry.parameters.shapes.holes.length,lanes.length+3) // two pegs and the end hole
  for(const [id,axis] of [['Stop 5','x'],['Guide 1','z'],['Weight 4','y'],['Post 1','x'],
    ['Lift rail','y'],['Pin tails','y'],['Relief 0','x']]){
    const o=v.bankStops.parts.get(id)??v.parts.get(id)
    o.position[axis]+=.6
    assert.throws(()=>inspectNumber(engine,m),Error,id)
    o.position[axis]-=.6
  }
})
