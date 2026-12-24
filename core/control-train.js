// [CONCEIVED] Disc pack keyed to the exposed end of the common crank.
// A sliding spacer bridges the five millimetres between a follower and
// its cable. A parked spacer leaves even the longest lobe short of contact.
import {MechanicalFault} from './fault.js'
import {crankAngle} from './steam.js'
import {coupling} from './supervisor.js'
export const combs=['I','J','P','upper','Q','V6','V7','V11']
export const tracks=[...combs,'width','quotient','keeperA','keeperP','early','late']
export const pitchZ=i=>321+5*i
export const rise=(p,a,b)=>{
  const u=Math.max(0,Math.min(1,(p-a)/(b-a)))
  return u*u*(3-2*u)
}
export const engaged=(p,a,b,c,d)=>rise(p,a,b)*(1-rise(p,c,d))
export function radius(id,p){
  if(combs.includes(id))return 19+4*engaged(p,6,30,210,240)
  if(id.startsWith('keeper'))return 19+2*engaged(p,240,255,315,342)
  if(id==='early'||id==='late')return 19+2*engaged(p,255,id==='early'?270:315,315,342)
  return 19+2*engaged(p,185,240,255,285)
}
const cuts=Object.fromEntries(tracks.map(id=>[id,Array.from({length:721},(_,i)=>radius(id,i/2))]))
export function follower(id,phi){
  const phase=-crankAngle(phi)*180/Math.PI
  const k=Math.max(0,Math.min(719,Math.floor(phase*2)))
  const a=cuts[id][k],b=cuts[id][k+1]
  // A circular dwell and the intersection of a radial ray with a cut flank.
  if(a===b)return a-19
  const unit=Math.PI/360,u=Math.max(0,Math.min(1,phase*2-k))
  const h=a*b*Math.sin(unit)/(b*Math.sin((1-u)*unit)+a*Math.sin(u*unit))-19
  return Math.abs(h-Math.round(h))<1e-9?Math.round(h):Math.max(0,h)
}
export function requireLink(remove,phi,...parts){
  if(!remove?.length)return
  for(const part of parts)if(remove.includes('train.'+part))
    throw new MechanicalFault(phi,'train.'+part,'crank takeoff','Interrupted control drive','interlock')
}
export function push(id,phi,gate,remove){
  if(remove?.length)requireLink(remove,phi,'shaft','bearing',...['cam','shoe','gate','line','return','buffer'].map(x=>x+'.'+id))
  const h=follower(id,phi)
  // A sliding spacer must be fully seated before a driving rise.
  if(h>0&&gate>1e-8&&gate<1-1e-8)
    throw new MechanicalFault(phi,'train.gate.'+id,'follower','Partly inserted spacer','interlock')
  return gate>=1-1e-8?h:0
}
export const combGate=coupling // pushed by a clear rail of the supervising barrel
export const timingGate=phi=>engaged(phi,0,30,342,360)
export const feelerGate=(s,phi)=>s.pick?engaged(phi,180,185,285,300):0
export function combThrow(id,phi,remove){
  const gate=combGate(phi)
  const stroke=push(id,phi,gate,remove)
  if(id==='P'&&stroke!==push('upper',phi,gate,remove))
    throw new MechanicalFault(phi,'train.upper','P','Product combs out of step','interlock')
  return stroke
}
// Read the actual output surfaces. At 180 degrees a zero width reading
// puts the front of the pointer at Z 147.8. One pitch adds over 0.52 mm.
export const pointer=b=>150-b.left+30*Math.tan(b.angle)+.7/Math.cos(b.angle)
// Inextensible cable cores. Increased projection at the measuring
// end raises the receiver head by the same distance at the other end.
// The lost motion spring spans from Y -44 to the underside of the head.
export function springSpan(extension){
  const span=5.5+extension
  if(span<=1.44||span>13)throw new MechanicalFault(180,'train.receiver','detent','Receiver beyond stops','interlock')
  return span
}
export function sampleTrip(s,frame,remove){
  if(s.width){
    requireLink(remove,180,'pointer','senseP','receiverP')
    return springSpan(150.7-pointer(frame.beam))<8.14
  }
  requireLink(remove,180,'fence','senseA','receiverA')
  return springSpan(-frame.counter.slides[1])>4.9
}
export function transmission(s,phi,frame,bank,remove){
  const aux=s.width||s.kind==='sense',id=s.width?'width':'quotient'
  const pick=feelerGate(s,phi)
  const auxiliary=aux?push(id,phi,pick,remove):0
  const wire=frame.rows?.at(-1)?.wire??0
  const input=Math.max(wire,auxiliary)
  // The wire or striker seats the interposer. The keeper then holds
  // the cap up after the sensing element withdraws.
  const stage=s.safety?.armed?2:input
  requireLink(remove,phi,'cap'+bank)
  const keeper=push('keeper'+bank,phi,stage/2,remove)
  // Retain the cap through the falling flank until the keeper clears.
  const recovery=s.recovery
  const lift=Math.max(input,recovery?2*(1-rise(phi,342,354)):keeper===2?2:0)
  const locked=keeper===2&&lift===2
  const ram=push(aux?'early':'late',phi,timingGate(phi),remove)
  // Either keeper can raise the same dog into the closing slide.
  if(keeper>0)requireLink(remove,phi,'bell'+bank,'dog','valve','seat')
  const dog=locked||recovery?ram:0
  const pull=recovery?.pull??0
  const cutoff=recovery?2*(1-rise(pull,10,20)):dog
  // 0.2 mm engagement on the outer edge of the stem. Its cylindrical
  // surface supports the pin once the valve has sprung back out.
  const pin=pull>0?(.2+.6*(1-rise(pull,20,30)))*rise(pull,0,10):cutoff===2?0:.2
  return {bank,wire,auxiliary,lift,keeper,locked,ram,cutoff,dog,pin}
}
