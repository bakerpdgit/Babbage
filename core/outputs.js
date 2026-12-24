import {takeoff} from './actuator.js'
// [CONCEIVED] All lengths in mm. A retained slide drives each input.
// The J crank has two opposed pins. The selector picks the direct or
// reflected crosshead before the differential shoes descend onto them.
import {comb,land} from './comparator.js'
import {carried,bolted} from './spacers.js'
import {requireLink,rise} from './control-train.js'
import {MechanicalFault} from './fault.js'

export const neutral=comb.rest-(land(0)+land(5))/2
export const guardEdge=comb.rest-(land(4)+land(5))/2
export const reach=12.35,barStroke=.65,halfSpan=25,crank=6
const eps=1e-8
function jam(phi,id,reason){
  throw new MechanicalFault(phi,'output.'+id,'Mill decision linkage',reason,'interlock')
}
function need(p,phi,...ids){
  if(!p.remove?.length)return
  for(const id of ids)if(p.remove.includes('output.'+id))jam(phi,id,'Output linkage disconnected')
}
export function differential(slides,selector,seat){
  const [i,j]=slides
  const angle=Math.asin((j-neutral)/crank)
  const direct=neutral+crank*Math.sin(angle)
  const reverse=neutral-crank*Math.sin(angle)
  // A raised shoe clears BOTH crossheads when moving laterally.
  const contact=selector===1?reverse:direct
  const floor=4.6*(1-seat)
  const a=Math.max(i,floor),b=Math.max(contact,floor)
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
  return differential(held?.slides??[0,0],selector,seat)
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
    need(p,phi,'I','J','shuttle','beam','pivot','fork',p.op==='-'?'reverse':'direct')
    const d=signPosition({kind:'signs',reading:p},{phi:capturePhase},{slides})
    if(d.seat!==1||d.selector!==Number(p.op==='-'))jam(phi,'shuttle','Unseated sign selector')
    if(!Number.isFinite(d.tilt)||[d.left,d.right].some(v=>Math.abs(Math.abs(v-neutral)-.375)>eps))
      jam(phi,'beam','Sign crosshead off its land')
    return {left:d.left>neutral?-1:1,right:d.right>neutral?-1:1,opposed:Math.abs(d.difference)>.375}
  }
  if(p.which==='zero'){
    need(p,phi,'bar','zeroReturn','zeroLine','veto')
    if(p.remove?.length)for(let i=0;i<16;i++)need(p,phi,'toe.'+i)
    const travel=zeroBar(slides)
    if(!Number.isFinite(travel)||travel>eps&&travel<barStroke-eps)jam(phi,'bar','Zero bar between stops')
    return {empty:travel<barStroke/2}
  }
  need(p,phi,'guard.'+p.which,'line.'+p.which,'roundTrip')
  const lever=guardLever(slides[0])
  if(!(lever<eps||lever>1-eps))jam(phi,'roundTrip','Guard trip between stops')
  return {raise:lever>.5}
}
export function checkDecision(p,phi){
  // Reconstruct the captured position, even on a later stroke whose
  // local phase is unrelated to the original sensing dwell.
  const state=registerDecision(p,p.held,phi,270)
  for(const id in state)if(state[id]!==p[id])jam(phi,id,'Retained linkage out of register')
  return state
}
export function signGate(p,swap,phi){
  need(p,phi,'signLine','selector')
  const q=checkDecision(p,phi)
  return p.op==='*'||p.op==='/'?(q.opposed?-1:1):swap?q.right:q.left
}
export function socketFor(p,choice,swap,phi){
  if(p.which==='zero'&&choice&&!p.empty&&signGate(choice,swap,phi)<0)return 'minus'
  if(p.raise)return 'round'
}
export function boltSeat(p,minus,phi){
  const id=minus?'minus':'round'
  if(!p.socket||p.socket!==id)jam(phi,id,'Unseated stop latch')
  if(p.remove?.length){
    requireLink(p.remove,phi,'shaft','bearing')
    for(const part of ['takeoff','shaft','bearings'])if(p.remove.includes('heads.'+part))jam(phi,id,'Reader drive disconnected')
    for(const part of ['flex','shaft','journals'])if(p.remove.includes('rear.'+part))jam(phi,id,'Rear shaft disconnected')
    need(p,phi,id+'Trip',id+'Core',id+'Lug')
  }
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
  const lift=1.5*carried(own,id,phi)
  return {gate,lift,travel:2*lift,seat:bolted(id,own,phi)}
}
