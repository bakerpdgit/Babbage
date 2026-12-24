import test from 'node:test'
import assert from 'node:assert/strict'
import {parts} from '../core/parts.js'
import {disc} from '../core/card-drive.js'
import {steepest} from '../core/cam-cut.js'
import {press,slack,wound,platenRadius,blankSheet} from '../core/printer.js'
import {Machine} from '../core/machine.js'
import {decks} from '../audit/decks.js'
import {remove,outcome} from '../audit/ablation.js'
import {checkSheet} from './golden.js'
import {fixture} from '../audit/transmission.js'
import {collect,clashes,loose} from '../audit/install.js'
import {find,joint,inspectPrinter} from '../audit/printer.js'

const lines=[' 008.7000000000000','-003.7000000000000',' 006.5123456789876']
const work=()=>new Machine(decks.print()),sound=work().run()
test('the sheet keeps each result, whatever the wheels do afterwards',()=>{
  checkSheet(sound)
  assert.deepEqual(sound.printer.lines,lines)
  assert.ok(sound.axes.A.digits.every(d=>d===0))
  const deck=decks.print(),silent=deck.cards.map(c=>({...c,control:c.control.filter(k=>k!=='print')}))
  assert.deepEqual(new Machine({...deck,cards:silent}).run().printer,blankSheet())
})
test('the accumulator gets its figure back from the racks',()=>{
  const m=work()
  while(m.stroke.kind!=='print')m.step('cycle')
  const before=structuredClone(m.axes.A)
  m.advance(200)
  assert.ok(m.axes.A.digits.every(d=>d===0))
  assert.deepEqual(m.printer.lines,[])
  m.step('cycle')
  assert.deepEqual(m.axes.A,before)
  assert.deepEqual(m.printer.lines,[lines[0]])
})
test('the carriage lets the types go, then winds the paper on by one line',()=>{
  assert.equal(wound(0),0);assert.equal(wound(slack),0)
  assert.ok(slack>1&&wound(slack+.1)>0)
  assert.ok(Math.abs(wound(press.travel)-1)<1e-9)
  assert.ok(Math.abs(platenRadius*2*Math.PI/press.teeth-press.line)<1e-12)
  assert.ok(steepest(disc,'print')<30)
})
// Start each trial at the turn before the first impression.
const m=work()
while(m.stroke.kind!=='print')m.step('cycle')
const first=m.cycle,point=[...m.checkpoints.values()].at(-1)
function without(id){
  const m=work()
  m.reset(point)
  while(m.cycle<first-1)m.step('cycle')
  const r=remove(m,id,first)
  return r.trace?{...r,sheet:r.trace.slice(sound.trace.length)}:r
}
test('the loss of any part of the printer stops the engine or spoils the sheet',()=>{
  const good=outcome(sound).join(),mine=[...parts].filter(p=>/^print\.|\.prPress$|gate\.printer$|\.printer$/.test(p))
  assert.ok(mine.length>45)
  assert.deepEqual(mine.filter(id=>{const r=without(id);return r.effect==='silent'&&r.trace.join()===good}),[])
})
test('each fault shows on the paper as it would on a real one',()=>{
  assert.deepEqual(without('print.line').sheet,[])
  assert.deepEqual(without('print.cloth').sheet,[])
  assert.equal(without('print.type.12').sheet[2],' 006. 123456789876')
  assert.equal(without('print.point').sheet[1],'-003 7000000000000')
  // Without its pawl the paper stays where it is. The cloth stays as well,
  // so later lines find no ink.
  assert.deepEqual(without('print.pawl').sheet,[lines[0]])
  // The platen turns but the paper slips: one line falls on the other.
  assert.deepEqual(without('print.cord.paper').sheet,['-00#.#############'])
  assert.match(without('print.spring.0').why,/drag the types/)
})
test('a checkpoint and a replay carry the sheet with them',()=>{
  const m=work().run(),end=m.printer
  m.seek((first+1)*360+10)
  assert.deepEqual(m.printer.lines,[lines[0]])
  m.run()
  assert.deepEqual(m.printer,end)
})
test('the drawn printer sets, presses and winds as the solver says',()=>{
  const {engine}=fixture(),set=collect(engine,engine.printer.root),[m,cycle]=find('second'),stats={}
  const show=phi=>{m.seek(cycle*360+phi);engine.update(m,true,'engine');engine.root.updateMatrixWorld(true)}
  const check=()=>inspectPrinter(engine,m,m.view,stats),part=n=>engine.printer.parts.get(n)
  for(const phi of [0,120,199,220,241,250,300]){show(phi);assert.doesNotThrow(check,'at '+phi);assert.equal(clashes(set,joint).size,0,'at '+phi)}
  assert.deepEqual(loose(set,/^type\.\d+$/),[])
  assert.ok(stats.types>60&&stats.pressed===1&&stats.wound===2)
  // Faults which the audit has to see.
  show(220);part('Types 12').position.x+=1;assert.throws(check,/Type 12/)
  show(220);part('Platen').parent.position.z+=.2;engine.root.updateMatrixWorld(true);assert.throws(check,/Platen/)
  part('Platen').parent.position.z-=.2
  show(241);part('Paper ratchet').parent.rotation.y-=.1;engine.root.updateMatrixWorld(true);assert.throws(check,/Paper pawl/)
  show(220);part('Anvil').position.z+=3;engine.root.updateMatrixWorld(true)
  assert.ok([...clashes(set,joint).keys()].some(k=>/Anvil/.test(k)))
})
