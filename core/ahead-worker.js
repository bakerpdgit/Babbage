// Runs a whole programme on a second machine with the same cards, so that the
// page knows how long it takes. It sends back each card boundary, from which
// the machine on show can start again.
import {Machine} from './machine.js'

self.onmessage=({data:config})=>{
  const m=new Machine(config),sent=new Set()
  let told=performance.now(),problem=null
  const tell=ended=>{
    // The card under the pins is known only once its boundary has passed.
    const points=[...m.checkpoints].filter(([cycle,p])=>!sent.has(cycle)&&(ended||p!==m.point))
    for(const [cycle] of points)sent.add(cycle)
    self.postMessage({position:m.position,points,ended,problem})
    told=performance.now()
  }
  try{
    while(!m.done){
      m.step('cycle')
      if(performance.now()-told>200)tell(false)
    }
  }catch(e){if(!m.fault)problem=e.message}
  tell(true)
}
