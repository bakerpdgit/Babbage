// [CONCEIVED] Back-facing probes read the stepped collars. At the rear,
// digit 0 presents land 5 and digit 5 presents land 0. The trip lies
// midway between lands 4 and 5. The same reversed sense reads ± wheels.
import {probeDrive} from './rear.js'
import {land,comb} from './comparator.js'
import {drive,zeroPin,controls,slide} from './transfer-drive.js'
import {millRoute,pinionAngle,signRow} from './transmission.js'
import {pitch,tooth} from './contact.js'
import {MechanicalFault} from './fault.js'

export const probes=[
  {id:'I',x:-364,row:16},{id:'J',x:-308,row:16},
  {id:'P',x:-196,row:12},{id:'Q',x:-84,row:0}
]
export const readPhases=[0,30,60,90,120,150,180,210,240,270,300,315,330,345,360]
export const stops={round:-303+pitch,minus:-303+5*pitch}
export const trip=comb.rest-(land(4)+land(5))/2
const ramp=(phi,a,b)=>{
  const x=Math.max(0,Math.min(1,(phi-a)/(b-a)))
  return x*x*(3-2*x)
}
function jam(phi,id,reason){
  throw new MechanicalFault(phi,'finish.'+id,'Mill selector',reason,'interlock')
}
function need(remove,phi,...ids){
  for(const id of ids)if(remove.includes('finish.'+id))jam(phi,id,'Mill selector disconnected')
}
function angles(axes,which){
  if(which==='signs')return ['I','J'].map(id=>{
    const sign=axes[id].sign
    if(sign!==1&&sign!==-1)jam(0,id,'Sign between detents')
    return sign===1?0:5
  })
  if(which==='zero')return axes.A.digits.slice()
  return [axes[which].digits[which==='P'?12:0]]
}
export function reading(axes,which,remove=[],op){
  const start=angles(axes,which)
  if(start.some(d=>!Number.isInteger(d)||d<0||d>9))jam(0,which,'Wheel between detents')
  return {which,start,remove,op}
}
function limit(d,zero){
  if(!zero)return comb.rest-land((d+5)%10)
  // A pin stops its finger at zero. Otherwise it misses the track and
  // the extra millimetre of movement releases the nonzero catch.
  const pin=zeroPin(d,-1)
  const dz=Math.max(0,Math.abs(pin.z-drive.orbit)-.25)
  return dz>=drive.pinRadius?13:Math.min(13,13+pin.x-Math.sqrt(drive.pinRadius**2-dz**2))
}
export function readFrame(p,phi){
  const zero=p.which==='zero'
  const keep=p.which==='signs'||p.raise
  const drive=probeDrive(p,phi,false,!keep&&phi>=270)
  const {travel,lock,clear}=drive
  const tips=p.start.map(d=>Math.min(travel,limit(d,zero)))
  const slides=(p.held??tips).map(x=>x*(1-clear))
  return {tips,slides,lock,travel,drive,label:phi<30?'Select probes':phi<150?'Press feelers':
    phi<180?'Latch slides':phi<270?'Withdraw feelers':phi<300?'Read latch':keep?'Hold selection':'Reset probes'}
}
function verify(p,phi){
  if(!p.held||p.held.length!==p.start.length||p.held.some((v,i)=>
      !(Math.abs(v-limit(p.start[i],p.which==='zero'))<1e-8)))jam(phi,p.which,'Lost selector reading')
}
export function readStop(p,phi,axes){
  const f=readFrame(p,phi)
  const sign=p.which==='signs',zero=p.which==='zero'
  need(p.remove,phi,'drive','clamp','return',p.which)
  if(sign)need(p.remove,phi,'I','J','difference',...(p.op==='-'?['reverse']:[]))
  if(zero)for(let i=0;i<16;i++){
    need(p.remove,phi,'zero.'+i)
    if(p.remove.includes('zeroPin.A.'+i))jam(phi,'zero.'+i,'Missing accumulator pin')
  }
  if(angles(axes,p.which).some((d,i)=>d!==p.start[i]))jam(phi,p.which,'Wheel moved under feeler')
  if(phi===180){
    if(f.travel!==(zero?13:2.5)||f.lock!==1)jam(phi,p.which,'Clamp open')
    p.held=f.tips.slice()
  }
  if(phi===270){
    verify(p,phi)
    if(f.lock!==1||f.travel)jam(phi,'return','Feeler still engaged')
    if(sign){
      const [a,b]=p.held
      // Reversing the second slide reflects its throw about mid-stroke.
      const right=p.op==='-'?2*comb.rest-land(0)-land(5)-b:b
      p.opposed=Math.abs(a-right)>(land(5)-land(0))/2
      p.left=a>trip?-1:1
      p.right=right>trip?-1:1
    }else if(zero)p.empty=p.held.every(x=>x<12.675)
    else p.raise=p.held[0]>trip
    p.read=true
  }
  if(phi===360){
    verify(p,phi)
    if(!p.read||f.lock!==Number(p.which==='signs'||!!p.raise)||f.travel)jam(phi,p.which,'Incomplete selector cycle')
    p.ready=true
  }
}
export function retained(s,phi,sign){
  const p=sign?s.choice:s.rounding
  if(!p)return null
  const release=!sign||s.stamp||s.kind==='zero'&&(s.signRequest>0||s.reading.empty)
  const drive=probeDrive(p,phi,true,release)
  return {lock:drive.lock,drive,slides:p.held.map(v=>v*(1-drive.clear))}
}
// A slipped latch must arrest the stroke before the next detent commits.
export function checkSelection(s,phi){
  if(s.choice){verify(s.choice,phi);retained(s,phi,true)}
  if(s.rounding){
    verify(s.rounding,phi)
    retained(s,phi,false)
    if(!s.rounding.raise||s.rounding.held[0]<=trip)jam(phi,'round','Rounding trip lost')
  }
  if(s.stamp){
    verify(s.result,phi)
    if(s.start.some((d,i)=>d!==s.result.start[i]))jam(phi,'zero','Accumulator moved after test')
  }
}
export function selectSign(p,swap=false){
  verify(p,360)
  if(!p.ready||p.which!=='signs')jam(360,'signs','Missing sign selection')
  return p.op==='*'||p.op==='/'?(p.opposed?-1:1):swap?p.right:p.left
}
export function stopLift(phi){
  return ramp(phi,0,30)*(1-ramp(phi,180,210))
}
export function stopTravel(p,minus=false){
  verify(p,0)
  const id=minus?'minus':'round'
  if(!p.ready||p.used||(minus?p.which!=='zero'||p.empty:!p.raise||p.held[0]<=trip))
    jam(0,id,'Unarmed output stop')
  need(p.remove,0,id,'stop')
  return stops[id]-(drive.axis+3)
}
export function stampStroke(s,remove){
  if(selectSign(s.choice,s.swap)!==-1)jam(0,'minus','Unexpected sign stroke')
  const distance=stopTravel(s.result,true)
  return {distance,route:millRoute('minus',1,remove)}
}
export function stampFrame(s,t,commit=false){
  const {route,distance}=s.stamp
  const drive=controls(route,t)
  const rows=Array.from({length:17},(_,i)=>slide(route,drive,i,0,i===signRow?distance:0))
  const r=rows[signRow]
  const angle=pinionAngle(route.output,r.dx)-pinionAngle(route.output,r.outward)
  const steps=angle/tooth
  if(t.phi>=60&&t.phi<=165&&stopLift(t.phi)!==1)jam(t.phi,'minus','Sign bolt absent')
  if(t.phi>=145&&Math.abs(steps-5)>1e-8)jam(t.phi,'minus','Missed sign detent')
  if(commit&&t.phi===145)s.result.used=true
  return {...t,drive,rows,signSteps:steps,targetPlate:drive.receiver.seat,clutch:drive.receiver.seat,
    dest:s.start,rack:rows.map(r=>r.dx),offset:s.offset,active:1,load:1,
    label:t.phi<60?'Raise sign stop':t.phi<120?'Draw five teeth':t.phi<145?'Set minus':'Relock sign'}
}
