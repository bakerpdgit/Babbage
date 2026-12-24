// [CONCEIVED] The returning flexible shaft drives the rear shaft 1:1.
// Levers magnify the lift of the probe discs. Overrun is taken up at
// each tip separately so one early pin cannot arrest the other fingers.
import {needDrive,throwAt,lifts} from './heads.js'
import {carried} from './spacers.js'
import {MechanicalFault} from './fault.js'

export const stations=[
  {id:'I',x:-362,y:277.5},{id:'J',x:-306,y:277.5},
  {id:'P',x:-194,port:-214,y:213.5},{id:'Q',x:-86,y:21.5},
  {id:'A',x:-292,y:275}
]
export const tracks=['approach','capture','unclamp','erase']
export function rearLift(id,phi){
  const h=throwAt(id,phi)
  return h<1e-9?0:h>lifts(id)-1e-9?lifts(id):h
}
const lanes={signs:['I','J'],zero:['A']}
function check(p,phi,...parts){
  if(!p.remove?.length)return
  needDrive(p,phi)
  for(const part of ['flex','shaft','journals',...parts]){
    if(p.remove.includes('rear.'+part))
      throw new MechanicalFault(phi,'rear.'+part,p.which,'Rear probe transmission interrupted','interlock')
  }
}
// Each probe has its own discs and fingers, and each sign or digit probe a
// pawl. The sixteen zero fingers are held by their brake alone. A probe which has been
// unclamped stays free until its next reading, and so does an erased slide.
export function probeDrive(p,phi,held,rails=p.rails){
  const own={rails,remove:p.remove??[]}
  const each=(lanes[p.which]??[p.which]).map(id=>{
    if(p.remove?.length){
      check(p,phi,'lift.'+id,'brake.'+id,...id==='A'?[]:['pawl.'+id])
      if(!held)for(let k=0;k<(id==='A'?16:1);k++)check(p,phi,'spring.'+id+'.'+k)
    }
    const on=(track,stop=360)=>!rails&&(held||p.which==='signs'&&!['approach','capture'].includes(track))?0:carried(own,id+'.'+track,Math.min(phi,stop))
    const input=lifts('approach')*on('approach'),travel=input*(p.which==='zero'?13:2.5)/lifts('approach')
    const caught=on('capture'),capture=held||p.held?1:caught
    const unlock=on('unclamp',300),clear=on('erase',315),lock=capture*(1-unlock)
    if(lock>0&&clear>0||unlock>0&&travel>0||caught===1&&travel>0&&phi<150)
      throw new MechanicalFault(phi,'rear.pawl',id,'Probe sequence conflict','interlock')
    return {input,travel,lock,clear}
  })
  const least=k=>Math.min(...each.map(e=>e[k]))
  return {each,input:least('input'),travel:least('travel'),lock:least('lock'),clear:least('clear'),release:held&&!!rails?.zero||!held&&p.which!=='signs'}
}
