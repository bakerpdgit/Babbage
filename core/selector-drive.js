// [CONCEIVED] Two banks of face cams. Each profile is cut at half-degree
// intervals. Solve the knife follower on the chord actually rendered.
import {power,lineState,layout} from './rigging.js'
import {MechanicalFault} from './fault.js'
const rise=(a,b,p)=>{
  const t=Math.max(0,Math.min(1,(p-a)/(b-a)))
  return t*t*(3-2*t)
}
const lobe=(a,b,c,d)=>p=>rise(a,b,p)*(1-rise(c,d,p))
const cuts={
  clutch:[1,lobe(0,15,315,330)],
  bolt:[6,lobe(15,60,270,315)],
  index:[12.8,lobe(60,270,330,360)],
  gate:[1.25,lobe(0,4,30,36)],
  seat:[.3,lobe(0,4,30,36)],
  blade:[4,lobe(0,4,13,18)],
  draw:[1,lobe(4,13,21,30)],
  clamp:[.25,lobe(13,18,195,210)],
  bail:[6,lobe(30,45,180,195)],
  lock:[2.5,lobe(45,60,165,180)]
}
export const cams=Object.entries(cuts).map(([id,[throwMm,fn]],i)=>({
  id,y:14+24*i,shift:i<3,throwMm,
  heights:Float64Array.from({length:721},(_,k)=>throwMm*fn(k/2))
}))
export const routes=cams.map(layout)
const byName=new Map(cams.map(c=>[c.id,c]))
export function camAt(id,phi){
  const {heights}=byName.get(id)
  const n=Math.floor(phi*2),d=phi*2-n
  if(!d)return heights[n]
  const a=Math.sin(d*Math.PI/360),b=Math.sin((1-d)*Math.PI/360)
  return heights[n]+(heights[n+1]-heights[n])*a/(a+b)
}
export function followers(shift,phi,remove,port){
  const drive=power(shift,phi,port,remove)
  const state={drive,lines:{}}
  for(let i=0;i<cams.length;i++){
    const cam=cams[i]
    if(cam.shift!==shift)continue
    const value=camAt(cam.id,drive.phase)
    if(remove?.length&&value){
      for(const part of ['control.shaft','control.cam.'+cam.id,'control.follower.'+cam.id,'control.link.'+cam.id])
        if(remove.includes(part))throw new MechanicalFault(phi,part,cam.id,'Control drive interrupted')
    }
    const line=lineState(routes[i],phi,value,remove)
    state.lines[cam.id]=line
    state[cam.id]=line.travel
  }
  return state
}
// Opposed winding on the input capstan selects the direction. The
// sliding clutch is open when the indexing cam winds back to its datum.
export function indexDrive(from,to,phi,cam){
  const steps=(to-from)/8
  const pull=cam.index*steps/4
  const angle=pull/4
  const locked=phi>=315
  if(phi>60&&phi<270&&(cam.clutch!==1||cam.bolt!==6))
    throw new MechanicalFault(phi,'control.index','clutch','Index drive out of phase','interlock')
  const travel=from+angle*10
  if(phi>=270&&!locked&&Math.abs(travel-to)>1e-8)
    throw new MechanicalFault(phi,'control.index','bolt','Missed index detent','interlock')
  // The seated detent has one zero, including on a descending stroke.
  const lift=locked?to:phi>=270?Math.max(0,Math.round(travel)):travel
  return {steps,pull,angle,lift}
}
