import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine,readout} from '../core/machine.js'
import {noteG,columns,swap} from '../core/program.js'
import {grid,prepareVariable,punchVariable,readerFrame,variableStop,cardStops,readVariable,checkReader} from '../core/variable.js'
import {fixture} from '../audit/transmission.js'
import {inspectVariable,checkChain} from '../audit/variable.js'

function atFour(config={}){
  const m=new Machine(config)
  while(!m.done&&m.stroke.reader?.number!==4)m.step('cycle')
  assert.equal(m.stroke.reader.number,4)
  return m
}
function sense(card){
  const p=prepareVariable(card,card.number-1)
  for(const phi of cardStops)variableStop(p,phi)
  return readVariable(p)
}

test('all variable fields and ordered destinations survive the spring-loaded read',()=>{
  // Two sets of destinations fill the twelve words and name every column.
  for(const id of columns)for(const restore of [true,false]){
    const a={id,restore},b={id:24,restore:!restore},all=columns.toReversed(),dest=restore?all.slice(0,12):all.slice(5)
    const card={number:4,a,b,dest}
    assert.deepEqual(sense(card),{a,b,dest})
  }
  for(const card of noteG()){
    const {a,b,dest}=card
    assert.deepEqual(sense(card),{a,b,dest})
  }
})

test('two punched bits alone reverse Operation 4 and select the actual Store routes',()=>{
  const m=atFour()
  const card=structuredClone(m.card)
  swap(card)
  const reader=m.stroke.reader
  const changed=punchVariable(card)
  assert.deepEqual(changed.flatMap((b,i)=>b===reader.holes[i]?[]:[i]),[6,12])
  reader.holes=changed
  assert.equal(m.config.cards[3].a.id,5)
  m.step('cycle')
  assert.equal(m.trace.length,3)
  m.step('cycle')
  assert.equal(m.stroke.from,'V4')
  m.step('cycle');m.step('cycle')
  assert.equal(m.stroke.from,'V5')
  m.step('card')
  assert.equal(m.trace[3].expression,'V4 ÷ V5 → V11')
  assert.equal(readout(m.axes.V11),'0.7777777777778')
})

test('a blocked hole changes the sensed address, an impossible one stops before transfer',()=>{
  const m=atFour()
  m.stroke.reader.remove=['variable.block.6']
  m.step('cycle');m.step('cycle')
  assert.equal(m.stroke.from,'V4')
  const n=atFour(),before=structuredClone(n.axes)
  n.stroke.reader.remove=['variable.block.14']
  n.step('cycle');n.step('cycle');n.step('cycle')
  before.I=structuredClone(n.axes.I)
  before.V5=structuredClone(n.axes.V5)
  assert.throws(()=>n.step('cycle'),/No such Store column/)
  assert.equal(n.stroke.kind,'address')
  assert.equal(n.phi,255)
  assert.deepEqual(n.axes,before)
})

test('a lost part of the press leaves the others out of place, and no check names it',()=>{
  // The card selects V5 and V4, so its first two words are 5 and 4.
  const run=id=>{
    const p=prepareVariable(noteG()[3],3,['variable.'+id])
    for(const phi of cardStops)variableStop(p,phi)
    return readVariable(p)
  }
  for(const [id,part,pattern] of [['detent','prism',/detent open/],['withdrawal','pins',/Trapped pin/],['drive','bed',/Incomplete sensing/]])
    assert.throws(()=>run(id),e=>e.part==='variable.'+part&&pattern.test(e.message),id)
  for(const id of ['pin.6','spring.6'])assert.equal(run(id).a.id,4)
  for(const id of ['pin.8','spring.8'])assert.equal(run(id).a.id,1)
  // Pins which miss every hole read nothing, and a bare prism stops none.
  for(const id of ['pin.14','guide','prism','link.0','link.7'])assert.throws(()=>run(id),e=>e.part==='variable.address',id)
  // No pin stands where no card can have a hole.
  assert.equal(grid.filter(p=>!p.spare).length,91)
  assert.throws(()=>new Machine({remove:['variable.pin.0']}),/Unknown part/)
})

test('registration and withdrawal faults inhibit the following transfer',()=>{
  const held=atFour()
  held.config.remove=held.stroke.reader.remove=['variable.stuck.6']
  assert.throws(()=>held.step('card'),/Trapped pin/)
  const m=atFour()
  m.stroke.reader.offset=.6
  const before=structuredClone(m.axes)
  assert.throws(()=>m.step('cycle'),/out of register/)
  assert.equal(m.phi,210)
  assert.deepEqual(m.axes,before)
  const n=atFour()
  n.advance(300)
  n.stroke.reader.offset=.6
  assert.throws(()=>n.step('cycle'),/Pins down/)
  const f=readerFrame(prepareVariable(noteG()[3],3),270)
  assert.throws(()=>checkReader(f,90),/obstructs indexing/)
})

test('the installed reader replays a partial stroke and detects moved hardware',()=>{
  const m=atFour({corrected:true}),{engine}=fixture()
  m.advance(246.5)
  const copy=new Machine().restore(m.snapshot())
  assert.deepEqual(copy.view.reader,m.view.reader)
  m.advance(23.5)
  engine.update(m,true,'engine')
  const v=engine.readers.variable
  inspectVariable(engine,m)
  checkChain(v)
  assert.equal(v.links[4].card.geometry.parameters.shapes.holes.length,8)
  const sheet=v.links[4].card
  assert.match(sheet.userData.caption,/V4 C +V5 C/)
  const prior=v.links[3].card
  const original=m.variable.holes
  m.variable.holes=punchVariable({...m.config.cards[2],dest:[23]})
  engine.readers.update(m,'engine')
  assert.match(prior.userData.caption,/→ +V23$/)
  m.variable.holes=original
  engine.readers.update(m,'engine')
  for(const [name,axis] of [['Pin guide','x'],['Pilot 0','z'],['Variable pins','x'],
    ['Pin collars','y'],['Pin springs','z'],['Slide 1','z'],['Relief 0','x']]){
    const o=v.parts.get(name)
    o.position[axis]+=.6
    assert.throws(()=>inspectVariable(engine,m),Error,name)
    o.position[axis]-=.6
  }
  const coil=v.parts.get('Pin springs'),wire=coil.geometry
  coil.geometry=wire.clone().scale(1.3,1.3,1)
  assert.throws(()=>inspectVariable(engine,m),/overhangs collar/)
  coil.geometry=wire
  v.links[4].card.position.y+=.6
  assert.throws(()=>inspectVariable(engine,m),/Registration/)
})
