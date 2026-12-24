// Take away one part at a time and record what the engine does about it.
//   acts    the engine stops or errs at another part, because the motion went wrong
//   named   a check on the part's own name stops the engine
//   silent  the programme finishes with the right answers, right on paper too
import {Machine} from '../core/machine.js'
import {parts} from '../core/parts.js'
import {operators} from '../core/operation.js'
import {decks,overs} from './decks.js'

// An array which notes each name it is asked about and never holds one.
class Witness extends Array{
  static get [Symbol.species](){return Array}
  includes(id){this.ask(id);return false}
}
// The short decks with a figure in every place come first. They notice most
// losses within a few turns.
export const programmes={
  columns:decks.columns(),carries:decks.carries(),
  work:decks.work(),loops:decks.loops('3'),index:decks.index(),turns:decks.turns(),least:decks.least(),quotients:decks.quotients(),holes:decks.holes(),minus:decks.minus(),
  // Worn gears leave a blade out of its slot. The tongue must then stop the disc.
  worn:{slack:[0,4],ends:'barrel.disc yoke'},
  published:{},bootstrap:{bootstrap:true,corrected:true},
  carry:{limitTrial:'carry',ends:'limit.A'},product:{limitTrial:'product',ends:'limit.width'},quotient:{limitTrial:'quotient',ends:'limit.quotient'},
  ...Object.fromEntries(overs.map((make,i)=>['over'+(i+1),make()]))
}
// A trial of a safeguard ends at the stop which it is there to make.
export const stopped=(e,config)=>e.kind==='limit'||config.ends!==undefined&&e.part===config.ends
// Walk from one checkpoint to the next, noting the cycle at which each
// name is first asked for.
export function asked(config,point,until=Infinity){
  const m=new Machine(config),names=new Map(),list=Witness.of('none')
  list.ask=id=>{if(!names.has(id))names.set(id,m.cycle)}
  m.config.remove=list
  m.reset(point)
  try{while(!m.done&&m.cycle<until)m.step('cycle')}catch(e){
    if(!stopped(e,config))throw e
    if(config.limitTrial)m.rearm(1e6)
  }
  return names
}
// Fit the fault one turn before it can matter, so all of the earlier
// strokes run at full speed on the sound engine.
export function remove(m,id,cycle,limit=Infinity,like){
  const last=Math.max(0,cycle-1)
  if(m.cycle!==last||m.phi)throw Error('Start the trial at turn '+last)
  m.config.remove=[id]
  if(m.steam)m.steam.remove=m.config.remove
  if(cycle===0)m.reset()
  try{
    while(!m.done&&m.cycle<limit){
      m.step('cycle')
      const n=m.trace.length-1
      if(like&&n>=0&&m.trace[n].result!==like[n])return {id,effect:'acts',cycle:m.cycle,why:'Wrong result'}
    }
    return {id,effect:'silent',cycle:m.cycle,done:m.done,trace:outcome(m)}
  }catch(e){
    // Only a trial of the limits may end at one, and only at its own.
    if(e.part===m.config.ends){
      if(!m.config.limitTrial)return {id,effect:'silent',cycle:m.cycle,done:true,trace:[]}
      try{
        m.rearm(1e6)
        return m.steam.tripped?{id,effect:'acts',cycle:m.cycle,phi:m.phi,why:'Never rearmed'}:{id,effect:'silent',cycle:m.cycle,done:true,trace:[]}
      }catch(f){e=f}
    }
    if(!(e instanceof Error)||e instanceof TypeError)throw e
    return {id,effect:e.part===id?'named':'acts',at:e.part??null,cycle:m.cycle,phi:m.phi,why:e.reason??e.message}
  }
}
// What a run leaves behind: its results and its printed sheet.
export const outcome=m=>[...m.trace.map(r=>r.result),...m.printer.lines]
export {operators,parts}
