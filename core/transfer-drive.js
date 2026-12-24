// [CONCEIVED] Positive selector rods, captured thrust forks, unilateral
// zero stops and a reversing pinion driving a common friction drawbar.
import {drivenSeat} from './routing.js'
import {storePress} from './address.js'
import {combThrow} from './control-train.js'
import {pitch,tooth} from './contact.js'
import {MechanicalFault} from './fault.js'

export const drive={
  axis:-306, spine:-386, z:-26, pitchRadius:10, halfStroke:9*pitch,
  pinRadius:.65, orbit:9.75, catchX:.65, catchTravel:4,
  clutchGap:.3, forkY:2.4, forkDepth:.95, jawTravel:57
}
const D=drive
function rise(phi,start,end){
  const v=Math.min(1,Math.max(0,(phi-start)/(end-start)))
  return v*v*(3-2*v)
}
// Nine indexed increments with zero velocity at each ratchet detent.
function index(phi,start,end){
  const position=Math.min(9,Math.max(0,(phi-start)*9/(end-start)))
  const n=Math.floor(position)
  return (n+rise(position-n,0,1))*tooth
}
export function zeroPin(steps,side){
  const angle=steps*tooth
  return {x:-side*D.orbit*Math.sin(angle),z:-side*D.orbit*Math.cos(angle)}
}
export function fork(drop){
  const lower=D.forkY-drop
  const gap=lower-.6-1.5
  const seated=Math.abs(gap)<1e-9
  return {lower,drop,gap:seated?0:gap,seat:seated?1:drop/D.clutchGap}
}
function missing(phi,remove,part,mate){
  if(remove.includes(part))throw new MechanicalFault(phi,part,mate,'Transfer path interrupted')
}
export function controls(route,t){
  const {input,output,restore,remove}=route,{phi}=t
  const direction=route.setting?output.bank.side:-input.bank.side
  const push=rise(phi,30,60)
  // Ingress and accumulator stand on the same side. The Mill drives a
  // difference on the draw stroke or a sum on the restoring stroke.
  const mill=route.mill,reverse=mill===-1
  const release=1-rise(phi,180,210)
  const head=route.train?.source
  // The Store end is pressed through the lug of the selected plate.
  const held=route.store&&storePress(route.store,phi,remove)
  const source=route.setting?fork(0):fork(D.clutchGap*(route.store?.kind==='read'?held:head?drivenSeat(route,head+'.source',phi):
    push*(restore&&!mill?1-rise(phi,315,345):release)))
  const open=route.clearing||route.printing // no register receives
  const receiver=open?fork(0):fork(D.clutchGap*(route.store&&route.store.kind!=='read'?held:route.train?drivenSeat(route,route.train.id,phi):
    mill?drivenSeat(route,output.id+(reverse?'.draw':'.return'),phi):push*release))
  const insertion=rise(phi,0,30)*(1-(mill?rise(phi,105,120):rise(phi,210,240)))
  const tip=route.setting?12.5:12.5-(route.clearing?combThrow(input.id,phi,remove):D.catchTravel*insertion)
  const jaw=D.jawTravel*(1-rise(phi,0,30)*(1-rise(phi,345,360)))
  const opening=side=>side===direction?D.jawTravel:jaw
  const jaws=[-1,1].map(side=>D.axis+side*(4.5+opening(side)))
  const contact=jaws[direction===1?0:1]+direction*4.5-D.axis
  const end=mill?105:180,returnStart=mill?120:255,returnEnd=mill?165:315
  const outward=direction*index(phi,60,end)
  const angle=outward-direction*index(phi,returnStart,returnEnd)
  const x=angle*D.pitchRadius
  const forward=phi>=60&&phi<=end,back=phi>=returnStart&&phi<=returnEnd
  if(forward||back){
    for(const port of route.setting?[output]:[input,output]){
      missing(phi,remove,'selector.'+port.id,'fork rail')
      missing(phi,remove,'rod.'+port.id,'fork rail')
    }
    missing(phi,remove,back?'returnDrive':'crosshead','drive pinion')
    missing(phi,remove,'drivePinion','crosshead')
    missing(phi,remove,'homeJaw','crossbar')
    if(!route.setting)missing(phi,remove,'catchRail.'+input.id,'zero stops')
    const sourceFault=route.setting?source.seat||tip<=D.orbit+D.pinRadius:source.gap||tip>=D.orbit
    if(forward&&(sourceFault||receiver.seat!==Number(!open&&(!mill||reverse))||t.clutch!==1)||
       back&&(receiver.seat!==Number(!!mill&&!reverse)||source.seat!==Number(restore)||
         t.clutch!==Number(!!mill)||tip<=D.orbit+D.pinRadius)||
       contact!==0)
      throw new MechanicalFault(phi,input?.id??'number',output.id,'Transfer clutch out of phase','interlock')
  }
  return {phi,source,receiver,direction,tip,jaws,contact,angle,x,returnStart,
    peak:outward*D.pitchRadius,forward,back}
}

export function slide(route,c,i,initial,hardStop){
  const {input,output,restore,remove}=route
  const {phi,direction,forward,back}=c
  if(forward||back){
    const bridge='bridge.'+i
    const parts=[bridge,'shoe.'+i,'drawbar.'+i]
    if(!route.setting)parts.push('catch.'+input.id+'.'+i,'zeroPin.'+input.id+'.'+i)
    for(const part of parts)
      missing(phi,remove,part,'crosshead')
    for(const port of route.setting?[output]:[input,output]){
      const key=port.id+'.'+i
      for(const part of ['clutch.','fork.','groove.'])missing(phi,remove,part+key,bridge)
    }
  }
  // Compute the first tangent on the decreasing-angle path. At contact
  // the pin centre is one pin radius from the blade's leading face.
  let limit=hardStop
  if(limit==null){
    const pin=zeroPin(initial,input.bank.side)
    let start=Math.atan2(direction*pin.x,direction*pin.z)
    if(start<0)start+=2*Math.PI
    const tangent=Math.asin((D.pinRadius-D.catchX)/D.orbit)
    limit=(start-tangent)*D.pitchRadius
  }
  // Dry friction carries a free slide. At either hard stop the shoe slips
  // along the bar. On reversal take up travel from that row's own stop.
  const reach=direction*c.peak
  const stopped=reach>=limit-1e-9
  const outward=stopped?limit:reach
  const reverse=direction*(c.peak-c.x)
  const home=phi>=c.returnStart&&reverse>=outward-1e-9
  const dx=home?(phi<=315?c.contact:0):direction*(outward-reverse)
  if(Math.abs(dx-c.x)>D.halfStroke+1e-8||Math.abs(dx)>D.halfStroke+1e-8)
    throw new MechanicalFault(phi,'shoe.'+i,'drawbar','Slide beyond stop','interlock')
  return {dx,outward:direction*outward,stop:initial,stopped,home,
    caught:stopped&&c.tip<=D.orbit,slip:c.x-dx}
}
