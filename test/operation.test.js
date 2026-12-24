import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine,readout} from '../core/machine.js'
import {operators,punchOperation,readOperation,keyTravel} from '../core/operation.js'
import {inspectOperation} from '../audit/operation.js'
import {fixture} from '../audit/transmission.js'

function atFour(){
  const m=new Machine()
  for(let i=0;i<3;i++)m.step('card')
  assert.equal(m.stroke.operation.number,4)
  return m
}

test('only the long pin under the punch admits its Mill sequence',()=>{
  for(const [i,op] of [...operators].entries()){
    const m=atFour()
    const p=m.stroke.operation
    // The card editor, sequencer template and both variable fields still
    // describe the published division. Change only the operator punches.
    p.holes=punchOperation({number:4,op})
    m.advance(270)
    assert.equal(m.card.op,'/')
    assert.equal(p.keys[i],keyTravel)
    assert.equal(p.locked,op)
    assert.throws(()=>readOperation(p),/No retained/)
    m.advance(60)
    assert.ok(m.view.operation.tips.every(t=>!t))
    assert.equal(m.view.operation.keys[i],2.8)
    m.step('cycle')
    assert.equal(readOperation(m.operation),op)
    assert.equal(m.config.cards[3].op,'/')
    assert.equal(m.card.op,op)
    m.step('card')
    assert.equal(readout(m.axes.V11),['16.0000000000000','2.0000000000000','63.0000000000000','1.2857142857143'][i])
    assert.equal(m.stroke.operation.previous[i],2.8)
    m.advance(45)
    assert.ok(m.view.operation.keys.every(x=>!x))
  }
})

test('blank, double, blocked and out-of-register cards stop before the Store moves',()=>{
  for(const [damage,reason] of [
    [p=>p.holes[3]=false,/Exactly one/],[p=>p.holes[1]=true,/Exactly one/],

    [p=>p.prior=2,/out of step/],[p=>p.offset=.6,/out of register/],
    [p=>p.remove=['operation.stuck.3'],/Trapped pin/]
  ]){
    const m=atFour(),before=structuredClone(m.axes)
    damage(m.stroke.operation)
    assert.throws(()=>m.step('cycle'),reason)
    assert.deepEqual(m.axes,before)
    assert.equal(m.trace.length,3)
  }
})

test('every break in the operation key path arrests the selection',()=>{
  // Nothing asks for the lost part, nor for the key. The card is not read, or
  // no entry pin goes in, and the lock tongue then holds the disc back.
  const fit=id=>{const m=atFour();m.config.remove=m.stroke.operation.remove=['operation.'+id];return m}
  for(const [lost,part] of [['detent','operation.card'],['withdrawal','operation.pins'],['block.3','barrel.disc yoke'],['guide','barrel.disc yoke'],
    ['pin.3','barrel.disc yoke'],['spring.3','barrel.disc yoke'],['wing.3','barrel.disc yoke'],['key.3','barrel.disc yoke'],
    ['keeper','barrel.disc yoke'],['output.3','barrel.disc yoke']]){
    const m=fit(lost)
    assert.throws(()=>m.step('card'),{part},lost)
    assert.equal(m.trace.length,3)
  }
  // With no paper in the way, or with the last key still in, two keys stand
  // in. The gauge stops at the pin of the last of them.
  for(const lost of ['prism','link.5','reset']){
    const m=fit(lost)
    m.step('cycle')
    assert.ok(m.operation.keys.filter(Boolean).length>1,lost)
    assert.equal(m.card.op,'/')
  }
  const m=atFour()
  m.step('cycle')
  const before=structuredClone(m.axes)
  m.operation.keys[3]=0
  assert.throws(()=>m.step('cycle'),/Exactly one/)
  assert.deepEqual(m.axes,before)
})

test('the retained key replays across extraction and the next reset',()=>{
  const m=atFour()
  m.advance(302.5)
  const copy=new Machine().restore(m.snapshot())
  assert.deepEqual(copy.view.operation,m.view.operation)
  const pos=m.position
  m.step('card')
  m.advance(37.5)
  assert.ok(m.view.operation.keys[3]>0&&m.view.operation.keys[3]<keyTravel)
  m.seek(pos)
  assert.deepEqual(m.view.operation,copy.view.operation)
})

test('the installed selector detects collisions, displaced contacts and lost outputs',()=>{
  const m=atFour(),{engine}=fixture()
  m.advance(270)
  engine.update(m,true,'engine')
  inspectOperation(engine,m)
  const v=engine.readers.operation
  assert.equal(v.links[4].card.geometry.parameters.shapes.holes.length,3)
  for(const [name,axis,delta] of [['Wing 3','z',.25],['Dog 3','z',.1],['Latch bar','z',-.2],
    ['Key 1','x',.2],['Return comb','z',.1],['Output 3','z',.2],['Guide 55.7 -1','y',.4]]){
    const o=v.selector.parts.get(name)
    o.position[axis]+=delta
    assert.throws(()=>inspectOperation(engine,m),Error,name)
    o.position[axis]-=delta
  }
  const pins=v.parts.get('Variable pins')
  pins.position.x+=.4
  assert.throws(()=>inspectOperation(engine,m),/Pin column/)
})
