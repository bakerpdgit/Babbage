import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine,readout} from '../core/machine.js'
import {noteG,columns} from '../core/program.js'
import {plates,bars,size,parked,admitted,prepareAddress,prepareClearing,addressFrame,addressStop,selected} from '../core/address.js'
import {cardStops,punchVariable,readerFrame,prepareVariable,variableStop} from '../core/variable.js'
import {punchNumber} from '../core/number.js'
import {fixture} from '../audit/transmission.js'
import {decks} from '../audit/decks.js'
import {collect,clashes,loose} from '../audit/install.js'
import {inspectAddress,drawnPlates,findStroke,joint} from '../audit/address.js'

const pins=card=>{
  const p=prepareVariable(card,card.number-1)
  for(const phi of cardStops)variableStop(p,phi)
  return readerFrame(p,360).tips
}
function turn(state,tips,index=4,remove=[]){
  const p=prepareAddress(state,tips,index,remove)
  for(const phi of cardStops)addressStop(p,phi)
  return p.result
}
// The judge stroke of a card with a sweep hole lifts both ratchet pawls.
function sweep(state,remove=[]){
  const p=prepareClearing(state,4,remove)
  for(const phi of cardStops)addressStop(p,phi,null,phi>=150)
  return p.result
}

test('every set of bars admits one plate at most, whatever the figures behind it',()=>{
  const home=parked().bars
  for(let code=0;code<32;code++)for(let index=0;index<10;index++)for(let turns=0;turns<5;turns++){
    const shifts={...home,index:index*size.index,turns:turns*size.digit}
    for(let i=0;i<5;i++)shifts['code.'+i]=code&(1<<i)?size.code:0
    const found=admitted(shifts).map(p=>p.column)
    const want=columns.includes(code)?[code]:code===25&&index>0&&index<5?[20+index]:code===26&&turns<3?[22+turns]:[]
    assert.deepEqual(found,want)
  }
  for(let tens=0;tens<10;tens++)for(let units=0;units<10;units++){
    const id=10*tens+units,shifts={...home,tens:1+2*tens,units:1+2*units}
    assert.deepEqual(admitted(shifts).map(p=>p.column),columns.includes(id)?[id]:[])
  }
  // Halfway between two codes nothing can enter.
  assert.equal(admitted({...home,'code.0':size.code/2}).length,0)
  assert.equal(plates.length,41)
  assert.equal(new Set(plates.map(p=>JSON.stringify(p.teeth))).size,41)
  assert.ok(plates.every(p=>Object.keys(p.teeth).every(k=>bars.includes(k))))
})

test('the feelers read the punched words in order, with the sixth hole beside them',()=>{
  let card
  for(const dest of [columns.toReversed().slice(0,12),columns.slice(0,12)]){
    card={number:4,a:{id:5,restore:false},b:{id:24,restore:true},dest}
    const tips=pins(card)
    let state=parked()
    for(const want of [card.a,card.b,...dest.map((id,i)=>({id,restore:i<11}))]){
      state=turn(state,tips)
      assert.deepEqual(selected(state),want)
    }
    assert.equal(state.word,14)
  }
  assert.equal(punchVariable(card).filter(Boolean).length>0,true)
})

test('V20+n follows the wheel of V3 and V22+k moves on after each use',()=>{
  const card={number:1,a:{id:26,restore:true},b:{id:25,restore:false},dest:[26]}
  const tips=pins(card)
  for(const n of [1,2,3,4]){
    const state=turn({...parked(),word:1},tips,n)
    assert.deepEqual(selected(state),{id:20+n,restore:false})
  }
  let state=turn(parked(),tips)
  assert.equal(selected(state).id,22)
  state=turn({...state,word:2},tips)
  assert.equal(selected(state).id,23)
  // Another address in between does not disturb the ratchet.
  state=turn({...state,word:1},tips)
  assert.equal(state.turns,2)
  state=turn({...state,word:0},tips)
  assert.equal(selected(state).id,24)
  assert.throws(()=>turn({...state,word:0},tips),/No such Store column/)
  state=sweep(state)
  assert.equal(state.turns,0)
  assert.equal(state.plate,-1)
  state=turn({...state,word:0},tips)
  assert.equal(selected(state).id,22)
})

test('bars cannot move under a plate, and a lost spring or link stops the stroke',()=>{
  const tips=pins(noteG()[3])
  const first=turn(parked(),tips)
  const p=prepareAddress(first,tips,4)
  for(const phi of [0,15,30,45])assert.deepEqual({...addressFrame(p,phi).shifts,index:0},first.bars)
  for(const [id,re] of [
    ['bail',/still in the code bars/],['barSpring.code.2',/failed to come home/],['pawl.word',/between words/],
    ['rack.word',/between words/],['plateSpring.4',/No such Store column/],['line.2',/No such Store column/]
  ]){
    // Plate 4 stands over V5, the first operand of this card.
    const state=id==='plateSpring.4'?parked():first
    assert.throws(()=>turn(state,tips,4,['address.'+id]),re,id)
  }
  assert.throws(()=>turn(first,tips,4,['cards.lever.adBail']),/still in the code bars/)
  assert.throws(()=>turn(first,tips,4,['cards.spring.adFeel']),/among the pins|failed to return/)
})

test('the index bar needs its spring as soon as V3 counts down',()=>{
  const run=remove=>new Machine({...decks.index(),remove}).run()
  assert.deepEqual(run([]).trace.map(r=>r.expression.split(' → ')[1]),['V22','V3','V21'])
  assert.throws(()=>run(['address.barSpring.index']),/V22 must be cleared/)
})
test('the third place of the advancing column needs its plate and spring',()=>{
  const run=remove=>new Machine({...decks.turns(),remove}).run()
  assert.deepEqual(run([]).trace.map(r=>r.expression.split(' → ')[1]),['V22','V23','V24'])
  for(const id of ['address.plate.23','address.plateSpring.23'])assert.throws(()=>run([id]),/No such Store column/,id)
})
test('a transfer needs the press bar, and a restoring read needs the restore slide',()=>{
  for(const id of ['address.pressBar','address.pressBail','cards.cam.stPress','cards.gate.transfer']){
    const m=new Machine({remove:[id]})
    assert.throws(()=>m.step('card'),/out of phase/,id)
    assert.equal(m.phi,60)
  }
  for(const id of ['address.line.5','cards.lever.stHold','cards.gate.read','address.restoreLug']){
    const m=new Machine({remove:[id]})
    let fault
    try{m.step('card')}catch(e){fault=e}
    if(id==='address.line.5')assert.ok(!fault&&readout(m.axes.V2)==='0.0000000000000','V2 erased')
    else assert.match(fault.message,/out of phase/,id)
  }
})

test('no card is punched again while the programme runs',()=>{
  const m=new Machine({bootstrap:true}),deck=JSON.stringify(m.config.cards)
  const holes=JSON.stringify(m.config.cards.map(punchVariable)),seen={21:new Set(),24:new Set()}
  while(!m.done){
    m.step('card')
    const {number,expression}=m.trace.at(-1)
    seen[number]?.add(expression)
    assert.equal(JSON.stringify(m.variable.holes),JSON.stringify(punchVariable(m.config.cards[number-1])))
  }
  assert.equal(JSON.stringify(m.config.cards),deck)
  assert.equal(JSON.stringify(m.config.cards.map(punchVariable)),holes)
  assert.deepEqual([...seen[21]],['V22 × V11 → V12','V23 × V11 → V12'])
  assert.deepEqual([...seen[24]].map(s=>s.slice(-3)),['V21','V22','V23','V24'])
})

test('number cards choose their column through two bars of the same selector',()=>{
  const m=new Machine({numberCards:[punchNumber(13,'2.5'),punchNumber(22,'-7')]})
  m.step('cycle')
  assert.equal(plates[m.store.plate].column,13)
  assert.deepEqual([m.store.bars.tens,m.store.bars.units],[3,7])
  m.step('cycle');m.step('cycle')
  assert.equal(m.stroke.axis,'V22')
  assert.equal(readout(m.axes.V13),'2.5000000000000')
})
test('the drawn bars admit the plate which the solver found, and displaced parts are noticed',()=>{
  const {engine}=fixture(),address=engine.address,m=new Machine(),set=collect(engine,address.root)
  const show=()=>{engine.update(m,true,'engine');engine.root.updateMatrixWorld(true)}
  const look=()=>inspectAddress(address,m,m.view,{})
  for(const id of ['number','address','readRestore','write']){
    m.reset();m.seek(0)
    const at=findStroke(m,id)
    m.seek(at*360+(id==='number'||id==='address'?359:120));show();look()
    // The notches alone single out the plate, as they do in the metal.
    const {inside}=m.view.address
    assert.equal(inside.length,1)
    assert.deepEqual(drawnPlates(address),inside)
    assert.deepEqual(loose(set),[])
    assert.equal(clashes(set,joint).size,0,id)
  }
  const [plate]=m.view.address.inside,column=Object.keys(plates[plate].teeth)[0]
  const bar=address.parts.get('Bar '+column),x=bar.position.x
  bar.position.x+=1.2;engine.root.updateMatrixWorld(true)
  assert.throws(look,/stands in solid bar/)
  assert.ok(clashes(set,joint).size>0)
  bar.position.x=x
  address.parts.get('Lug '+plate).position.y-=.3;engine.root.updateMatrixWorld(true)
  assert.throws(look,/cuts its cap/)
  show();look()
  m.reset();m.seek(findStroke(m,'load')*360+120);show();look()
  address.parts.get('Stop pinion 3').rotation.y+=.1
  assert.throws(look,/Stop pinion 3/)
})
