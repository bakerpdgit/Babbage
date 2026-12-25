// [CONCEIVED] Positive selector rods, captured thrust forks, unilateral
// zero stops and a reversing pinion driving a common friction drawbar.
import {drivenSeat,strayClutch,strayStop} from './routing.js'
import {storePress} from './address.js'
import {combThrow,combStands} from './control-train.js'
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
// What a missing part leaves undone. Nothing here stops the engine: a rack
// goes too far or not at all, and the figures come out wrong.
//   joined   the clutch of a wheel closes when its rail goes down
//   held     a stop meets the wheel at zero
//   dragged  the common crosshead takes the rack along
const has=(remove,...ids)=>!ids.some(id=>remove.includes(id))
const upper=(id,i)=>id==='P'&&i>=16 // the second bank of the product register
export function joined(remove,id,i){
  if(!remove?.length||!id)return true
  const at=id+'.'+i,rail=upper(id,i)?'upper':id
  return has(remove,'clutch.'+at,'fork.'+at,'groove.'+at,'selector.'+rail,'rod.'+rail,...rail==='upper'?['route.line.upper']:[])
}
export function held(remove,id,i){
  if(!remove?.length)return true
  const at=id+'.'+i
  if(id==='P')return has(remove,'reset.pin.'+at,'reset.blade.'+at,upper(id,i)?'reset.upper':'reset.P')
  if(id==='Q')return has(remove,'counter.'+at,'reset.blade.'+at,'reset.Q')
  return has(remove,'zeroPin.'+at,'catch.'+at,'catchRail.'+id)
}
export function dragged(remove,i,axis){
  if(!remove?.length)return true
  return upper(axis,i)?has(remove,'mill.upperDrive',...['Rack','Bar','Shoe'].map(k=>'mill.upper'+k+'.'+(i-16))):
    has(remove,'bridge.'+i,'drawbar.'+i,'shoe.'+i)
}
export const drawn=remove=>!remove?.length||has(remove,'crosshead','drivePinion')
export const returned=remove=>!remove?.length||has(remove,'returnDrive')
export const stopped=remove=>!remove?.length||has(remove,'homeJaw')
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
  const outward=drawn(remove)?direction*index(phi,60,end):0
  const angle=drawn(remove)&&returned(remove)?outward-direction*index(phi,returnStart,returnEnd):outward
  const x=angle*D.pitchRadius
  if(phi>=345&&Math.abs(x)>1e-8)throw new MechanicalFault(phi,'crossbar','home jaws','Racks still out when the jaws close','interlock')
  const forward=phi>=60&&phi<=end,back=phi>=returnStart&&phi<=returnEnd
  // Without its comb nothing meets the wheels, see reset.js.
  const comb=route.clearing&&!combStands(input.id,0,remove)
  // The upper bank of the product register is cleared by a comb of its own.
  const late=back&&remove?.length&&route.clearing&&input.id==='P'&&12.5-combThrow('upper',phi,remove)<=D.orbit+D.pinRadius
  if(forward||back){
    if(strayStop(remove))throw new MechanicalFault(phi,'finish.stop','crossbar','Stop bolt left up under the racks','interlock')
    const stray=route.train&&strayClutch(route,phi)
    if(stray)throw new MechanicalFault(phi,stray,output.id,'Second clutch closed under the rack','interlock')
    const sourceFault=route.setting?source.seat||tip<=D.orbit+D.pinRadius:source.gap||tip>=D.orbit&&!comb
    if(forward&&(sourceFault||receiver.seat!==Number(!open&&(!mill||reverse))||t.clutch!==1)||
       back&&(receiver.seat!==Number(!!mill&&!reverse)||source.seat!==Number(restore)||
         t.clutch!==Number(!!mill)||tip<=D.orbit+D.pinRadius||late)||
       contact!==0)
      throw new MechanicalFault(phi,input?.id??'number',output.id,'Transfer clutch out of phase','interlock')
  }
  return {phi,source,receiver,direction,tip,jaws,contact,angle,x,returnStart,
    peak:outward*D.pitchRadius,forward,back}
}

// `route.from` is the register whose wheels stop the racks at zero. A comb
// or a stop bolt gives `hardStop` instead.
export function slide(route,c,i,initial,hardStop){
  const {input,output,from,remove}=route
  const {phi,direction}=c
  if(!dragged(remove,i,output.id))return {dx:0,outward:0,stop:initial,stopped:false,home:true,caught:false,slip:c.x}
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
  // Nothing stops the rack of a wheel which is not coupled, or not caught.
  if(from&&!(joined(remove,from,i)&&held(remove,from,i)))limit=D.halfStroke
  // Dry friction carries a free slide. At either hard stop the shoe slips
  // along the bar. On reversal take up travel from that row's own stop.
  const reach=direction*c.peak
  const arrived=reach>=limit-1e-9
  const outward=arrived?limit:reach
  const reverse=direction*(c.peak-c.x)
  const home=stopped(remove)&&phi>=c.returnStart&&reverse>=outward-1e-9
  const dx=home?(phi<=315?c.contact:0):direction*(outward-reverse)
  if(Math.abs(dx-c.x)>D.halfStroke+1e-8||Math.abs(dx)>D.halfStroke+1e-8)
    throw new MechanicalFault(phi,'shoe.'+i,'drawbar','Slide beyond stop','interlock')
  return {dx,outward:direction*outward,stop:initial,stopped:arrived,home,
    caught:arrived&&c.tip<=D.orbit,slip:c.x-dx}
}
