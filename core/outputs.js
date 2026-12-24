import {takeoff} from './actuator.js'
// [CONCEIVED] All lengths in mm. A retained slide drives each input.
// The J crank has two opposed pins. The selector picks the direct or
// reflected crosshead before the differential shoes descend onto them.
import {comb,land} from './comparator.js'
import {carried,bolted} from './spacers.js'
import {rise} from './control-train.js'
import {MechanicalFault} from './fault.js'

export const neutral=comb.rest-(land(0)+land(5))/2
export const guardEdge=comb.rest-(land(4)+land(5))/2
export const reach=12.35,barStroke=.65,halfSpan=25,crank=6
const eps=1e-8
function jam(phi,id,reason){
  throw new MechanicalFault(phi,'output.'+id,'Mill decision linkage',reason,'interlock')
}
const lost=(p,...ids)=>!!p?.remove?.length&&ids.some(id=>p.remove.includes('output.'+id))
// `bare` tells which of the two slides has no link to its end of the beam.
export function differential(slides,selector,seat,bare=[]){
  const [i,j]=slides
  const angle=Math.asin((j-neutral)/crank)
  const direct=neutral+crank*Math.sin(angle)
  const reverse=neutral-crank*Math.sin(angle)
  // A raised shoe clears BOTH crossheads when moving laterally.
  const contact=selector===1?reverse:direct
  const floor=4.6*(1-seat)
  const a=Math.max(bare[0]?0:i,floor),b=Math.max(bare[1]?0:contact,floor)
  const tilt=Math.asin((b-a)/(2*halfSpan)),centre=(a+b)/2
  const offset=halfSpan*Math.sin(tilt)
  return {angle,direct,reverse,selector,seat,a,b,tilt,centre,
    left:centre-offset,right:centre+offset,difference:2*offset}
}
export function signPosition(s,t,held){
  const active=s.kind==='signs',p=active?s.reading:s.choice
  const release=!active&&held?.drive.release
  const selector=p?.op==='-'?(active?rise(t.phi,0,30):release?1-rise(t.phi,345,360):1):0
  const seat=active?rise(t.phi,180,240):!p?0:release?1-rise(t.phi,285,300):1
  return differential(held?.slides??[0,0],selector,seat,[lost(p,'I'),lost(p,'J','fork',p?.op==='-'?'reverse':'direct')])
}
export function zeroBar(slides){
  let travel=0
  for(const v of slides)travel=Math.max(travel,v-reach)
  return Math.min(travel,barStroke)
}
export function guardLever(stroke){
  // A knife edge at the midpoint of lands four and five operates a
  // spring trip. The shoulders on either side are 0.15 mm apart.
  return Math.min(1,Math.max(0,.5+(stroke-guardEdge)/comb.step))
}
export function registerDecision(p,slides,phi,capturePhase=phi){
  if(p.which==='signs'){
    const d=signPosition({kind:'signs',reading:p},{phi:capturePhase},{slides})
    if(d.seat!==1||d.selector!==Number(p.op==='-'))jam(phi,'selector shoe','Unseated sign selector')
    if(lost(p,'beam','pivot')||!Number.isFinite(d.tilt)||[d.left,d.right].some(v=>Math.abs(Math.abs(v-neutral)-.375)>eps))
      jam(phi,'crosshead','Sign crosshead off its land')
    return {left:d.left>neutral?-1:1,right:d.right>neutral?-1:1,opposed:Math.abs(d.difference)>.375}
  }
  if(p.which==='zero'){
    const travel=zeroBar(p.remove?.length?slides.map((v,i)=>lost(p,'toe.'+i)?0:v):slides)
    if(!Number.isFinite(travel)||travel>eps&&travel<barStroke-eps)jam(phi,'zero bar','Zero bar between stops')
    // The flag of the bar comes home by itself. Nothing then asks for a minus.
    return {empty:lost(p,'bar','zeroLine')||travel<barStroke/2}
  }
  const lever=lost(p,'guard.'+p.which,'line.'+p.which)?0:guardLever(slides[0])
  if(!(lever<eps||lever>1-eps))jam(phi,'guard trip','Guard trip between stops')
  // Without its latch nothing holds the finger of the bolt back.
  return {raise:lever>.5||lost(p,'roundTrip')}
}
export function checkDecision(p,phi){
  // Reconstruct the captured position, even on a later stroke whose
  // local phase is unrelated to the original sensing dwell.
  const state=registerDecision(p,p.held,phi,270)
  for(const id in state)if(state[id]!==p[id])jam(phi,id,'Retained linkage out of register')
  return state
}
export function signGate(p,swap,phi){
  const q=checkDecision(p,phi)
  if(lost(p,'signLine'))return 1
  if(lost(p,'selector'))swap=false
  return p.op==='*'||p.op==='/'?(q.opposed?-1:1):swap?q.right:q.left
}
export function socketFor(p,choice,swap,phi){
  if(p.which==='zero'&&choice&&(lost(p,'minusTrip')||!p.empty&&signGate(choice,swap,phi)<0))return 'minus'
  if(p.raise)return 'round'
}
export function boltSeat(p,minus,phi){
  const id=minus?'minus':'round'
  if(!p.socket||p.socket!==id)jam(phi,id,'Unseated stop latch')
}
// The trip frees the rail of a bolt. The rail goes in at the end of that turn
// and stands under its disc until the bolt has returned in the next.
export function stopDrive(s,phi,minus){
  const id=minus?'minus':'round'
  const p=minus?s.result:s.rounding
  const live=!!(minus?s.stamp:s.rounding)
  const admit=s.reading?.socket===id
  const gate=live?1-rise(phi,210,240):admit?takeoff(phi):0
  if(live)boltSeat(p,minus,phi)
  const own={rails:s.rails??{[id]:live?'armed':true},remove:(p??s.reading)?.remove??[],socket:s.reading?.socket}
  const lift=lost(own,id+'Core')?0:1.5*carried(own,id,phi)
  return {gate,lift,travel:2*lift,seat:bolted(id,own,phi)}
}
