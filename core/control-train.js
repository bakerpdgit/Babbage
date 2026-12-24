// [CONCEIVED] Disc pack keyed to the exposed end of the common crank.
// A sliding spacer bridges the five millimetres between a follower and
// its cable. A parked spacer leaves even the longest lobe short of contact.
import {MechanicalFault} from './fault.js'
import {crankAngle} from './steam.js'
import {coupling} from './supervisor.js'
export const combs=['I','J','P','upper','Q','V6','V7','V11']
export const tracks=[...combs,'width','quotient','keeperA','keeperP','feel','close']
export const pitchZ=i=>321+5*i
export const rise=(p,a,b)=>{
  const u=Math.max(0,Math.min(1,(p-a)/(b-a)))
  return u*u*(3-2*u)
}
export const engaged=(p,a,b,c,d)=>rise(p,a,b)*(1-rise(p,c,d))
export function radius(id,p){
  if(combs.includes(id))return 19+4*engaged(p,6,30,210,240)
  if(id.startsWith('keeper'))return 19+2*engaged(p,240,255,315,342)
  if(id==='close')return 19+2*engaged(p,255,315,315,342)
  if(id==='feel')return 19+2*engaged(p,150,180,285,310)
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
const lost=(remove,id)=>!!remove?.length&&remove.includes('train.'+id)
// The flexible shaft of the reader hangs on the end of this one. It turns no
// further than the first link which is missing.
export const extended=remove=>!lost(remove,'shaft')&&!lost(remove,'bearing')
const most=id=>combs.includes(id)?4:2,pushed=id=>combs.includes(id)?30:id.startsWith('keeper')?255:240
// How far the follower of a disc stands out. Without its disc it rests on the
// shaft. Without its return spring it stays where the disc last pushed it.
function thrust(id,phi,remove){
  if(!remove?.length)return follower(id,phi)
  if(lost(remove,'shoe.'+id))return 0
  if(lost(remove,'return.'+id))return most(id)
  return !extended(remove)||lost(remove,'cam.'+id)?0:follower(id,phi)
}
export function push(id,phi,gate,remove){
  const h=thrust(id,phi,remove)
  if(gate>0&&id!=='close'&&lost(remove,'return.'+id))
    throw new MechanicalFault(phi,'spacer '+id,'follower','Spacer against a raised follower','interlock')
  // A sliding spacer must be fully seated before a driving rise.
  if(h>0&&gate>1e-8&&gate<1-1e-8)
    throw new MechanicalFault(phi,'spacer '+id,'follower','Partly inserted spacer','interlock')
  if(lost(remove,'line.'+id)||id!=='close'&&lost(remove,'gate.'+id))return 0
  // The buffer brings the line and its button back. Without it they stay
  // where they were pushed.
  if(lost(remove,'buffer.'+id)&&(id==='close'||phi>=pushed(id)&&(gate>=1-1e-8||combs.includes(id))))return most(id)
  return gate>=1-1e-8?h:0
}
export const combGate=coupling // pushed by a clear rail of the supervising barrel
export const combThrow=(id,phi,remove)=>push(id,phi,combGate(phi),remove)
// The upper bank of the product register has a comb of its own.
export function combStands(id,i,remove){
  const comb=id==='P'&&i>=16?'upper':id
  return !remove?.length||combThrow(comb,90,remove)===4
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
// A receiver carries a plate. The feeler of its spacer goes in above the plate
// of the width receiver, or below the plate of the quotient receiver.
export const banks={P:'width',A:'quotient'}
export const lands={width:8.14,quotient:4.9}
// A reader which has lost its line, or what it feels, runs out all the way.
const senses={width:['pointer','senseP'],quotient:['fence','senseA']}
export const spanOf=(id,s,frame,remove)=>springSpan(remove?.length&&senses[id].some(k=>lost(remove,k))?7.5:
  id==='width'?frame?.beam?150.7-pointer(frame.beam):0:
  s.counter?.axis==='Q'?-(frame?.counter?.slides[1]??0):0)
export const open=(id,span)=>id==='width'?span<lands.width:span>lands.quotient
// One bail on the crank holds both feelers back except from 150 to 310 degrees.
// Without its return spring it hangs clear of them for the whole turn.
export const released=(phi,remove)=>lost(remove,'return.feel')||lost(remove,'feelBail')?1:
  !extended(remove)||lost(remove,'cam.feel')||lost(remove,'shoe.feel')?0:follower('feel',phi)/2
export function sampleTrip(id,s,frame,remove){
  if(lost(remove,'feeler.'+id)||lost(remove,'feelSpring.'+id)||released(180,remove)<1)return false
  // A feeler which was never drawn back keeps the plate from moving at all.
  // Without the plate of its receiver nothing is in its way.
  return released(90,remove)===1||lost(remove,'receiver'+(id==='width'?'P':'A'))||open(id,spanOf(id,s,frame,remove))
}
// How far a limit spacer has come down, in mm. The nose of a feeler which is held
// off meets its plate after half a millimetre. Once the plate goes home it may
// still slip in, but a spacer which is late rests on the button of a line at work.
export function dropOf(id,s,phi,frame){
  const free=2*released(phi),clear=open(id,spanOf(id,s,frame))
  if(phi>=180&&(s.picks?.[id]??true))return free
  if(!clear)return Math.min(free,.5)
  return phi>=180&&follower(id,phi)>0?Math.min(free,1.2):free
}
// The key between a striker and its line stands in while the Mill tests the
// width, or while the rail of the Q feelers is in.
export function keyed(id,s,remove){
  if(lost(remove,'limitKey.'+id))return false
  if(lost(remove,'limitSpring.'+id))return true
  if(lost(remove,'limitLine.'+id))return false
  return id==='width'?!!(s.plungers?s.plungers.width:s.width):!!(s.rails?s.rails.testQ:s.counter?.trial&&s.kind==='sense')
}
export function transmission(s,phi,frame,bank,remove){
  const id=banks[bank],aux=!!id&&keyed(id,s,remove)
  const pick=aux&&s.picks?.[id]&&phi>=180?released(phi,remove):0
  const auxiliary=!aux?0:s.picks?.[id]&&phi>=240&&lost(remove,'buffer.'+id)?2:push(id,phi,pick,remove)
  const gone=id=>!!remove?.length&&remove.includes('limit.'+id)
  const wire=frame.rows?.at(-1)?.wire??0
  const input=gone('cap')?0:Math.max(wire,gone(bank)?0:auxiliary)
  // The wire or striker seats the interposer. The keeper then holds
  // the cap up after the sensing element withdraws.
  const stage=s.safety?.armed?2:input
  const keeper=push('keeper'+bank,phi,lost(remove,'cap'+bank)||gone('trip')?0:stage/2,remove)
  // Retain the cap through the falling flank until the keeper clears.
  const recovery=s.recovery
  const lift=Math.max(input,recovery?2*(1-rise(phi,342,354)):keeper===2&&!gone('keeper')?2:0)
  const locked=keeper===2&&lift===2
  const ram=push('close',phi,1,remove)
  // Either keeper can raise the same dog into the closing slide.
  if(ram&&keeper>0&&phi<=255)throw new MechanicalFault(phi,'closing slide','dog','Dog raised against the slide','interlock')
  const reaches=!remove?.length||!['bell'+bank,'dog','valve','seat'].some(k=>lost(remove,k))
  const dog=(locked||recovery)&&reaches?ram:0
  const pull=recovery?.pull??0
  // The spring of the stem opens the valve when the pin lets go.
  const cutoff=recovery?lost(remove,'valveSpring')?2:2*(1-rise(pull,10,20)):dog
  // 0.2 mm engagement on the outer edge of the stem. Its cylindrical
  // surface supports the pin once the valve has sprung back out.
  const pin=pull>0?(.2+.6*(1-rise(pull,20,30)))*rise(pull,0,10):cutoff===2?0:.2
  return {bank,wire,auxiliary,lift,keeper,locked,ram,cutoff,dog,pin}
}
