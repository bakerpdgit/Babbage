import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine} from '../core/machine.js'
import {parts} from '../core/parts.js'
import {noteG} from '../core/program.js'
import {gear,start,direction} from '../core/backing.js'
import {steepest} from '../geometry/backing.js'
import {fixture} from '../audit/transmission.js'
import {collect,clashes,loose} from '../audit/install.js'
import {trial,trialDeck,cases,findCase,inspectBacking,joint} from '../audit/backing.js'

const order=m=>{m.run();return m.trace.map(t=>t.number).join(' ')}
const rerun=(change,config={})=>{const cards=trialDeck();change(cards);const m=trial(config);return new Machine({...m.config,cards})}
const move=(cards,k,from,to)=>{
  cards[from-1].control=cards[from-1].control.filter(c=>c!==k)
  cards[to-1].control=[...cards[to-1].control,k]
}

test('the control holes alone order the cards, and a loop goes where its landing hole goes',()=>{
  assert.equal(order(trial()),'1 2 3 1 2 4 5')
  assert.equal(order(rerun(c=>move(c,'landB',1,2))),'1 2 3 2 4 5')
  assert.equal(order(rerun(c=>move(c,'landF',4,5))),'1 2 3 1 2 5')
  // Without the exit hole V1 passes through zero and the loop never ends.
  const m=rerun(c=>{c[1].control=[]})
  while(m.trace.length<9)m.step('cycle')
  assert.equal(m.trace.map(t=>t.number).join(' '),'1 2 3 1 2 3 1 2 3')
})
test('the loop of Note G returns to whichever card has the landing hole',()=>{
  const cards=noteG()
  move(cards,'landB',13,15)
  const m=new Machine({cards})
  while(!m.stroke.passing)m.step('cycle')
  assert.equal(m.trace.at(-1).number,23)
  while(m.stroke.kind==='index')m.step('cycle')
  assert.equal(m.card.number,15)
})
test('back turns the chain only after a result other than zero',()=>{
  // Card 3 now always leaves zero, so its back hole finds no pin in line.
  assert.equal(order(rerun(c=>{c[2]={...c[2],op:'-',a:{id:4,restore:true},b:{id:4,restore:false},dest:[4,26]}})),'1 2 3 4 5')
})
test('the stop hole, or the limit hole with V3 beyond 4, shuts off the steam',()=>{
  for(const V3 of [1,2,3,4])assert.equal(order(trial({V3})),'1 2 3 1 2 4 5',V3+'')
  for(const V3 of [0,5,9])assert.equal(order(trial({V3})),'1 2 3 1 2 4',V3+'')
  // The flywheel carries a running engine to the end of its last turn.
  const m=trial()
  for(let i=0;i<200000&&!m.done;i++)m.drive(1/60,5,true)
  assert.ok(m.done&&m.steam.tripped)
  assert.equal(m.fault,null)
  assert.equal(m.position%360,0)
  assert.equal(m.trace.length,7)
})
test('the loss of any part of the backing gear stops the run or changes it',()=>{
  const names=[...parts].filter(id=>id.startsWith('backing.')||/^cards\..*\.(bkJudge|bkLand|judge|land)$/.test(id))
  assert.ok(names.length>40)
  const run=(V3,remove=[])=>{
    const m=trial({V3,remove})
    try{while(!m.done&&m.cycle<400)m.step('cycle')}catch(e){return e.message}
    return m.cycle+' '+m.trace.map(t=>t.number+':'+t.result).join(' ')+' '+m.store.turns
  }
  const good=[1,5].map(V3=>run(V3))
  const unnoticed=names.filter(id=>[1,5].every((V3,i)=>run(V3,[id])===good[i]))
  assert.deepEqual(unnoticed,[])
})
test('a half-made decision replays from a snapshot',()=>{
  const {m,cycle}=findCase('backTaken')
  m.seek(cycle*360+130)
  const f=m.view.backing
  assert.ok(f.run<0&&f.run>-1)
  const copy=new Machine(m.config).restore(m.snapshot())
  assert.deepEqual(copy.view.backing,f)
  copy.step('cycle')
  assert.equal(copy.backing.run,-1)
  assert.equal(direction(copy.backing),-1)
  assert.equal(direction(copy.backing,['backing.reverseLine']),1)
  assert.deepEqual(start(),{run:0,set:0})
})
test('the drawn gear takes the positions of the solver, and displaced parts are noticed',()=>{
  const {engine}=fixture(),b=engine.backing
  const show=(id,phi)=>{
    const {m,cycle}=findCase(id)
    m.seek(cycle*360+phi);engine.update(m,true,'engine');engine.root.updateMatrixWorld(true)
    return ()=>inspectBacking(b,m,m.view,{})
  }
  for(const id of ['exitTaken','backTaken','plain','stop'])for(const phi of [0,120,150,240,330])show(id,phi)()
  assert.ok(Math.abs(b.angle)<1e-9)
  const inspect=show('backTaken',240)
  assert.ok(Math.abs(b.angle+steepest)<.02)
  for(const [name,axis,by] of [['Nose back','x',2],['Nose back','z',.2],['Run-up latch','x',.6],['Halt bar','z',.4]]){
    const o=b.parts.get(name)
    o.position[axis]+=by;o.updateMatrixWorld(true)
    assert.throws(inspect,/differs|out of place|cuts/,name)
    o.position[axis]-=by;o.updateMatrixWorld(true)
  }
  inspect()
  const set=collect(engine,b.root),found=new Map()
  clashes(set,joint,found,'back')
  assert.deepEqual([...found.keys()],[])
  assert.deepEqual(loose(set),[])
})
test('the stop line turns its lever towards the valve stem',()=>{
  const {engine}=fixture(),b=engine.backing,{m,cycle}=findCase('stop')
  m.seek(cycle*360+149.9)
  // Just before the trip the bar has all but finished its stroke.
  engine.update(m,true,'engine');engine.root.updateMatrixWorld(true)
  const z=n=>b.parts.get(n).getWorldPosition(b.root.position.clone()).z
  assert.ok(z('Valve fork 1')>264.5&&z('Valve toe')<260.5,'fork '+z('Valve fork 1')+' toe '+z('Valve toe'))
})
