// [CONCEIVED] Serial, non-destructive magnitude test. Two independent
// spring bails follow ten flat lands on the upper figure wheel collars.
import {scanDrive} from './heads.js'
import {tooth} from './contact.js'
import {MechanicalFault} from './fault.js'

export const banks=[
  {id:'I',x:-364,z:54,offset:0},{id:'J',x:-308,z:54,offset:0},
  {id:'P',x:-196,z:54,offset:0},{id:'P',x:-140,z:100,offset:16}
]
export const comb={radius:11.1,step:.15,rest:13.4,play:.6,home:13.5,pivot:12,arm:32}
export const compareStops=[0,45,90,120,150,165,180,195,210,240,255,270,300,315,330,345,360]
const eps=1e-8
export const land=d=>comb.radius+comb.step*d
const lost=(p,...ids)=>!!p.remove?.length&&ids.some(id=>p.remove.includes('compare.'+id))
function jam(phi,id,reason){
  throw new MechanicalFault(phi,'compare.'+id,'magnitude beam',reason,'interlock')
}
function sample(bank,place,digit){
  const row=place-banks[bank].offset
  const blank=row<0||row>=16
  if(!blank&&(!Number.isInteger(digit)||digit<0||digit>9))jam(0,'wheel','Unsettled wheel')
  return {bank,row,blank,angle:blank?0:digit*tooth,y:blank?comb.home:21.5+16*row}
}

// The rack intercept is set by the flat perpendicular to the feeler.
// Vacant positions below and above the shifted divisor meet a fixed stop.
export function limit(tip){
  const step=Math.round(tip.angle/tooth)
  if(Math.abs(tip.angle-step*tooth)>eps)jam(150,'wheel','Between detents')
  return comb.play+comb.rest-land(tip.blank?0:step)
}
// `last` is a pin of the place wheel, met by the feeler of this scan.
export function comparison(axes,left,place,offset,prior=null,remove=[],last=place===0){
  const a=sample(left==='I'?0:place<16?2:3,place,axes[left].digits[place])
  const b=sample(1,place-offset,axes.J.digits[place-offset])
  const target=banks.map((_,i)=>i===a.bank?a.y:i===1?b.y:comb.home)
  return {a,b,place,offset,prior:prior??banks.map(()=>comb.home),target,remove,last}
}
export const verdict=angle=>{
  const throwMm=comb.arm*Math.tan(angle)
  return throwMm>.2?1:throwMm<-.2?-1:0
}
export function balance(p,phi){
  const drive=scanDrive(p,phi,comb.home)
  const {press,pin}=drive,clamp=lost(p,'clamp')?0:drive.clamp
  // A feeler or a snail which is missing lets its bail go through. Without the
  // shoes neither feeler moves.
  const tip=t=>lost(p,t.blank?'zero':t.bank+'.'+t.row)?Infinity:limit(t)
  const left=lost(p,'left','drive')?0:Math.min(drive.left,tip(p.a)),right=lost(p,'right','drive')?0:Math.min(drive.right,tip(p.b))
  // The left feeler carries the pivot, the right one the pin 12 mm from it.
  const tilt=lost(p,'pivot','pin')?0:Math.atan2(right-left,comb.pivot)
  const angle=phi>=180?(p.latch??tilt)*(1-drive.centre):tilt
  const heights=drive.drums.map(d=>d.y)
  const label=phi<90?'Index shoes':phi<150?'Read collars':phi<180?'Clamp beam':
    phi<210?'Withdraw pin':phi<270?'Release feelers':phi<290?'Test latch':'Reset beam'
  return {left,right,clamp,pin,angle,heights,label,press,drive,
    decision:phi>=180&&phi<290?verdict(angle):null}
}

// Capture once, withdraw under lock, then take the branch from the
// retained lever position. There is no direct digit comparison fallback.
export function senseStop(p,phi,axes){
  const state=balance(p,phi)
  for(const tip of [p.a,p.b])if(!tip.blank){
    const bank=banks[tip.bank]
    if(axes[bank.id].digits[tip.row+bank.offset]*tooth!==tip.angle)
      jam(phi,'wheel','Wheel moved during comparison')
    if(state.press>0&&Math.abs(state.heights[tip.bank]-tip.y)>eps)jam(phi,'guide','Misaligned feeler')
  }
  if(phi===180){
    const whole=!p.remove.length
    if(state.pin||whole&&(state.clamp!==1||state.left!==limit(p.a)||state.right!==limit(p.b)))
      jam(phi,'beam','Unseated comparison')
    // A beam which is not clamped swings back when the feelers withdraw.
    p.latch=state.clamp===1?state.angle:0
    if(!whole)p.scale=state.left
  }
  if(phi>180&&phi<=270&&!Number.isFinite(p.latch))jam(phi,'beam','Unlatched comparison')
  if(phi===270){
    if(state.press||state.pin!==1||!p.remove.length&&state.clamp!==1)
      jam(phi,'beam','Unlatched comparison')
    // Every follower asks the dog, which has kept what the beam showed.
    p.exit=p.remove.length&&p.order?p.order.notch:state.decision
  }
  if(phi===360&&(!Number.isInteger(p.exit)||state.left||state.right||state.angle||state.clamp||state.pin||
    state.heights.some((y,i)=>y!==(state.drive.finished?comb.home:p.target[i]))))
    jam(phi,'beam','Incomplete comparison')
}
