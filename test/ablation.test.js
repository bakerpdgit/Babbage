import test from 'node:test'
import assert from 'node:assert/strict'
import {Machine} from '../core/machine.js'
import {parts,obstructions,checkNames} from '../core/parts.js'
import {asked,remove} from '../audit/ablation.js'
import {survey} from '../audit/ledger.js'
import {classify,matching} from '../audit/parts.js'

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
test('the solver asks only for registered parts',()=>{
  const names=asked({},undefined,60)
  assert.ok(names.size>1000)
  for(const id of names.keys())assert.ok(parts.has(id)||obstructions.has(id),id)
})
test('one lost part from each mechanism stops the first card',()=>{
  for(const id of ['steam.shaft','rod.V2','variable.pin.6','operation.key.2','barrel.shaft','barrel.lock0.blade.0',
    'heads.shaft','rear.shaft','route.pack','decade.shaft','mill.bail','compare.drive']){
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
  assert.equal(r.effect,'named')
})
