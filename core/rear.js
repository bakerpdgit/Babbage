// [CONCEIVED] The returning flexible shaft drives the rear shaft 1:1.
// Selected levers magnify a 1.5 mm cam lift. Overrun is taken up at
// each tip separately so one early pin cannot arrest the other fingers.
import {needDrive,throwAt} from './heads.js'
import {MechanicalFault} from './fault.js'

export const stations=[
  {id:'I',x:-362,y:277.5},{id:'J',x:-306,y:277.5},
  {id:'P',x:-194,port:-214,y:213.5},{id:'Q',x:-86,y:21.5},
  {id:'A',x:-292,y:275}
]
export const tracks=['approach','capture','unclamp','erase']
export function rearLift(id,phi){
  const h=throwAt(id,phi)
  return h<1e-9?0:h>1.5-1e-9?1.5:h
}
function check(p,phi,...parts){
  if(!p.remove?.length)return
  needDrive(p,phi)
  for(const part of ['flex','shaft','journals',...parts]){
    if(p.remove.includes('rear.'+part))
      throw new MechanicalFault(phi,'rear.'+part,p.which,'Rear probe transmission interrupted','interlock')
  }
}
export function probeDrive(p,phi,held,release){
  const ids=p.which==='signs'?['I','J']:p.which==='zero'?['A']:[p.which]
  if(p.remove?.length){
    for(const id of ids){
      check(p,phi,'lift.'+id,'brake.'+id,'pawl.'+id)
      if(!held)for(let k=0;k<(id==='A'?16:1);k++)check(p,phi,'spring.'+id+'.'+k)
      for(const track of tracks){
        if((track==='approach'||track==='capture')?held:!release)continue
        check(p,phi,'cam.'+id+'.'+track,'tappet.'+id+'.'+track)
      }
    }
  }
  const input=held?0:rearLift('approach',phi)
  const travel=input*(p.which==='zero'?13:2.5)/1.5
  // The capture pawl seats during dwell. The separate release dogs stay
  // out until a saved result has been consumed by its last stroke.
  const capture=held||p.held?1:rearLift('capture',phi)/1.5
  const unlock=release?rearLift('unclamp',Math.min(phi,315))/1.5:0
  const clear=release?rearLift('erase',Math.min(phi,345))/1.5:0
  const lock=capture*(1-unlock)
  if(lockedConflict(lock,clear,unlock,travel))throw new MechanicalFault(phi,'rear.pawl',p.which,'Probe sequence conflict','interlock')
  return {travel,lock,clear,release,input}
}
function lockedConflict(lock,clear,unlock,travel){
  return lock>0&&clear>0||unlock>0&&travel>0
}
