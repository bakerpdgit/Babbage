import test from 'node:test'
import assert from 'node:assert/strict'
import {Machine} from '../core/machine.js'
import {parts,obstructions,checkNames} from '../core/parts.js'
import {asked,remove,programmes} from '../audit/ablation.js'
import {survey} from '../audit/ledger.js'
import {classify,matching,solids} from '../audit/parts.js'
import {fixture} from '../audit/transmission.js'

test('a name outside the register is refused',()=>{
  assert.throws(()=>new Machine({remove:['barrel.cog']}),/Unknown part barrel\.cog/)
  assert.throws(()=>new Machine({remove:'barrel.drum'}),/List the parts/)
  assert.doesNotThrow(()=>checkNames(['number.stuck.3','barrel.bail']))
  assert.doesNotThrow(()=>new Machine({mode:'carry',remove:['key.1']}))
})
test('every drawn solid has a purpose and every working solid a real part',()=>{
  const {faults,rows}=survey()
  assert.deepEqual(faults,[])
  assert.ok(rows.size>=13)
  assert.equal(classify('drive','Nameless bracket'),null)
  assert.deepEqual(matching('barrel.cog.*'),[])
})
test('in the engine group no name lacks a solid of its own',()=>{
  // A row of the table joins one kind of solid, or a few, with a set of names.
  // There must be as many solids of one kind as names, or a multiple of them.
  // Two rollers may answer to the probe of a wheel and one to its warning.
  const {engine}=fixture(),rows=new Map(),feet={'Mill wires':3} // one stands below each of the three banks
  for(const {group,name,count} of solids(engine)){
    if(group!=='engine')continue
    const {ids}=classify(group,name),names=new Set(ids.flatMap(matching))
    if(names.size<2)continue
    const key=[...names].join(' '),row=rows.get(key)??{names,sets:ids.map(g=>matching(g).length),kinds:new Map()}
    row.kinds.set(name,(row.kinds.get(name)??0)+count-(feet[name]??0))
    rows.set(key,row)
  }
  assert.ok(rows.size>20)
  for(const {names,sets,kinds} of rows.values())
    assert.ok([...kinds.values()].some(n=>n%names.size===0||n>names.size&&(names.size<16||sets.every(k=>n%k===0))),[...kinds].join(' ')+' for '+names.size+' names from '+[...names][0])
})
test('the solver asks only for registered parts',()=>{
  const names=asked({},undefined,60)
  assert.ok(names.size>1000)
  for(const id of names.keys())assert.ok(parts.has(id)||obstructions.has(id),id)
})
test('one lost part from each mechanism stops the first card',()=>{
  for(const id of ['steam.shaft','rod.V2','variable.pin.6','operation.key.2','barrel.shaft','barrel.lock0.blade.0',
    'heads.shaft','rear.shaft','route.pack','mill.bail','compare.drive']){
    const m=new Machine({remove:[id]})
    let fault
    try{while(m.trace.length<4)m.step('cycle')}catch(e){fault=e}
    assert.ok(fault,id+' was not missed')
  }
})
test('a fault can be fitted one turn before the part is needed',()=>{
  const m=new Machine()
  while(m.cycle<20)m.step('cycle')
  const r=remove(m,'steam.crank',21,40)
  assert.equal(r.cycle,20)
  assert.equal(r.effect,'acts')
  assert.equal(r.at,'input spindle')
})
test('nothing asks for a lost part by its name',()=>{
  // One or more parts from every mechanism whose loss used to be noticed so.
  const trials={
    carries:['variable.drive','variable.link.0','operation.wing.2','number.rail','train.shaft','train.return.I','train.buffer.J','address.bail','number.pin.20','barrel.slide.13',
      'heads.takeoff','heads.cord.J','heads.pawl.J','rear.flex','rear.brake.I','rear.spring.J.0','finish.I','output.pivot','route.line.J','counter.bolt',
      'control.shaft','cable.draw','spring.seat','pickup.gate','decade.carrier','decade.shaft','compare.left','steam.regulator',
      'barrel.retainer','barrel.index','barrel.return','barrel.spur1.lift','barrel.shoe.carrier','barrel.outletReturn.2'],
    work:['train.buffer.upper','steam.flywheel'],
    // These two matter only when the steam trip goes off, or when gears are worn.
    carry:['train.gate.keeperA','limit.cap'],worn:['barrel.tongue','barrel.tongueSpring']}
  for(const [name,ids] of Object.entries(trials)){
    const config=programmes[name],good=new Machine(config)
    try{good.run()}catch(e){if(e.part!==config.ends)throw e}
    const like=good.trace.map(t=>t.result)
    for(const id of ids){
      const r=remove(new Machine(config),id,0,good.cycle+60,like)
      assert.ok(r.effect==='acts'||r.effect==='silent'&&(!r.done||r.cycle!==good.cycle),id+' '+r.effect+' '+(r.why??''))
      if(r.at)assert.ok(!parts.has(r.at),id+' stops at '+r.at)
    }
  }
})
test('the decks for the trials give the right results and end where they should',()=>{
  const results={carries:['970.5509014196945','129.6381583093968','369.9296150293897','100.0000000000000','133.3333333333332'],
    quotients:['111.1111111111111','0.1428571428571']}
  for(const [name,config] of Object.entries(programmes)){
    if(!results[name]&&!config.ends)continue
    const m=new Machine(config)
    if(config.ends)assert.throws(()=>m.run(),{kind:name==='worn'?'interlock':'limit',part:config.ends},name)
    else assert.deepEqual(m.run().trace.map(r=>r.result),results[name],name)
  }
})
test('a lost part of the drive spoils a figure, and no check names it',()=>{
  for(const [name,...ids] of [['columns','clutch.V7.4','fork.V9.0','groove.I.16','catch.V12.8','zeroPin.J.3','catchRail.V21','bridge.5','shoe.11','drawbar.2','homeJaw','returnDrive'],
    ['carries','mill.pin.A.5','mill.wire.P.9','mill.key.P.20','mill.relay','mill.upperRack.3','reset.blade.P.12','reset.upper'],['over5','mill.warning.P.29']])
    for(const id of ids){
      const config=programmes[name],good=new Machine(config)
      try{good.run()}catch(e){if(e.part!==config.ends)throw e}
      const r=remove(new Machine(config),id,0,good.cycle+60,good.trace.map(t=>t.result))
      assert.ok(r.effect==='acts'||!r.done||r.cycle!==good.cycle,id+' was not missed')
    }
})
