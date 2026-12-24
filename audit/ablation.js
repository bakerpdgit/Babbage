// Take away one part at a time and record what the engine does about it.
//   acts    the engine stops or errs at another part, because the motion went wrong
//   named   a check on the part's own name stops the engine
//   silent  the programme finishes with the right answers, right on paper too
// A cut profile is also read by the solver, so its shape matters as well as
// its name. The last group lists those.
import {Machine} from '../core/machine.js'
import {parts} from '../core/parts.js'
import {operators} from '../core/operation.js'
import {decks} from './decks.js'

export const cut=[
  /^barrel\.cam\./,/^barrel\.(press|tap|lock)\d\.cam$/,/^barrel\.profile\./,
  /^(number|variable|operation)\.pin\./,/^barrel\.(stud|fence|slide|lug)\./,
  /^zeroPin\./,/^compare\.\d\./,/^(heads|rear|route|train|cards)\.cam\./
]
// An array which notes each name it is asked about and never holds one.
class Witness extends Array{
  static get [Symbol.species](){return Array}
  includes(id){this.ask(id);return false}
}
export const programmes={
  published:{},bootstrap:{bootstrap:true,corrected:true},
  work:decks.work(),loops:decks.loops('3'),columns:decks.columns(),index:decks.index(),turns:decks.turns(),
  carry:{limitTrial:'carry'},product:{limitTrial:'product'},quotient:{limitTrial:'quotient'}
}
// Walk from one checkpoint to the next, noting the cycle at which each
// name is first asked for.
export function asked(config,point,until=Infinity){
  const m=new Machine(config),names=new Map(),list=Witness.of('none')
  list.ask=id=>{if(!names.has(id))names.set(id,m.cycle)}
  m.config.remove=list
  m.reset(point)
  try{while(!m.done&&m.cycle<until)m.step('cycle')}catch(e){
    if(e.kind!=='limit')throw e
    m.rearm(1e6)
  }
  return names
}
// Fit the fault one turn before it can matter, so all of the earlier
// strokes run at full speed on the sound engine.
export function remove(m,id,cycle,limit=Infinity){
  const last=Math.max(0,cycle-1)
  if(m.cycle!==last||m.phi)throw Error('Start the trial at turn '+last)
  m.config.remove=[id]
  if(m.steam)m.steam.remove=m.config.remove
  if(cycle===0)m.reset()
  try{
    while(!m.done&&m.cycle<limit)m.step('cycle')
    return {id,effect:'silent',cycle:m.cycle,done:m.done,trace:outcome(m)}
  }catch(e){
    if(e.kind==='limit'){
      try{m.rearm(1e6);return {id,effect:'silent',cycle:m.cycle,done:true,trace:[]}}catch(f){e=f}
    }
    if(!(e instanceof Error)||e instanceof TypeError)throw e
    return {id,effect:e.part===id?'named':'acts',at:e.part??null,cycle:m.cycle,phi:m.phi,why:e.reason??e.message}
  }
}
// What a run leaves behind: its results and its printed sheet.
export const outcome=m=>[...m.trace.map(r=>r.result),...m.printer.lines]
export {operators,parts}
