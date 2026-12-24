// [CONCEIVED] The two feelers approach the same wheel pin in parallel.
// A blocked stroke leaves its measuring slide behind. The clamp keeps
// both slides set until the corresponding draw/count sequence finishes.
import {counterDrive} from './heads.js'
import {MechanicalFault} from './fault.js'
import {drive,zeroPin} from './transfer-drive.js'
import {pitch} from './contact.js'
import {packPhase} from './pack.js'

export const detector={rest:-16,home:11,overrun:1.2,halfWidth:.25}
export const tracks=[0,9].map(d=>{
  const {x,z}=zeroPin(d,-1)
  return {z,stop:x-drive.pinRadius-detector.rest}
})
// The right-hand head approaches from +X. Clock its pin one tooth
// forward and exchange the two tracks to keep both stops on the near side.
const reversed=tracks.toReversed()
export const lanes=axis=>axis==='J'?tracks:reversed
export const testStops=[0,45,90,120,150,165,180,210,240,255,270,285,300,315,345,360]
const ease=(phi,a,b)=>{
  const t=Math.min(1,Math.max(0,(phi-a)/(b-a)))
  return t*t*(3-2*t)
}
function jam(p,phi,id,reason){
  throw new MechanicalFault(phi,'counter.'+id,p.axis+'['+p.row+']',reason,'interlock')
}
const lost=(p,...ids)=>!!p.remove.length&&ids.some(id=>p.remove.includes('counter.'+id))
export function detectorPlan(axis,row,digit,divisor=false,remove=[]){
  const p={axis,row,digit,divisor,remove}
  if(!['J','Q'].includes(axis)||!Number.isInteger(row)||row<0||row>(axis==='Q'?16:15)||
    !Number.isInteger(digit)||digit<0||digit>9)jam(p,0,'guide','Unsettled counter')
  return p
}
function reach(pin,track){
  // First contact of the rectangular nose and cylindrical pin. Digit one
  // is on the same Z track as nine but on the far side of the axis.
  const lateral=Math.max(0,Math.abs(pin.z-track.z)-detector.halfWidth)
  const tangent=pin.x-Math.sqrt(Math.max(0,drive.pinRadius**2-lateral**2))
  const limit=track.stop+detector.overrun
  return lateral>=drive.pinRadius?limit:Math.min(limit,tangent-detector.rest)
}
function contacts(p,press){
  const right=p.axis==='Q'
  const pin=zeroPin(p.digit+Number(right),-1)
  if(right)pin.x=-pin.x // measure along the reversed approach direction
  // Without its pin the wheel lets both feelers through.
  if(p.remove.includes(right?'counter.Q.'+p.row:'zeroPin.J.'+p.row))pin.z=Infinity
  // A slide which has lost its feeler, or its rail, stays where it is.
  return lanes(p.axis).map((t,i)=>lost(p,'head',i?'nine':'zero')?0:Math.min((press[i]??press)*(t.stop+detector.overrun),reach(pin,t)))
}
const decode=slides=>({zero:slides[0]<detector.overrun/2,nine:slides[1]<detector.overrun/2})
function checkClamp(p,phi){
  const expected=contacts(p,1)
  if(p.held?.length!==2||!p.remove.length&&!p.held.every((v,i)=>
    Math.abs(v-Math.max(0,expected[i]-lanes(p.axis)[i].stop))<1e-8))
    jam(p,phi,'slides','Lost counter reading')
}

export function counterFrame(p,phi,kind){
  const sensing=kind==='sense',count=kind==='count'
  const drive=counterDrive(p,phi,kind,detector.home)
  const {press,clear,drum:{y}}=drive,clamp=lost(p,'clamp')?0:drive.clamp
  const travel=contacts(p,drive.touch)
  const slides=(p.held??travel.map((x,i)=>Math.max(0,x-lanes(p.axis)[i].stop))).map(x=>x*(1-clear))
  const state=p.held&&clamp===1?decode(slides):null
  const at=packPhase(phi),bolt=count?ease(at,0,4)*(1-ease(at,30,36)):0
  return {travel,y,slides,clamp,bolt,state,press,drive,
    label:!sensing?(count?'Count one tooth':'Hold reading'):phi<90?'Index head':phi<150?'Test pin':
      phi<180?'Clamp slides':phi<240?'Withdraw feelers':phi<270?'Read stop':(p.blocked||p.divisor)&&p.axis==='J'?'Release test':'Hold reading'}
}

export function testCounter(p,phi,digit){
  const f=counterFrame(p,phi,'sense')
  if(digit!==p.digit)jam(p,phi,'pin','Wheel moved during sensing')
  if(phi===180){
    if(f.clamp!==1||f.press!==1)jam(p,phi,'slides','Premature reading')
    p.seated=true
    p.held=f.slides.slice()
  }
  if(phi===240){
    checkClamp(p,phi)
    if(!p.seated||!f.state||f.press||f.state.zero&&f.state.nine)jam(p,phi,'return','Invalid counter reading')
    p.blocked=p.axis==='J'?f.state.zero:f.state.nine
  }
  if(phi===360){
    if(p.blocked===undefined||f.press)jam(p,phi,'slides','Incomplete sensing stroke')
    p.ready=!p.blocked&&!p.divisor
    const stays=p.ready||p.axis==='Q'
    if(f.clamp!==Number(stays)||f.y!==(stays?f.drive.drum.stop:detector.home)||
      !stays&&f.slides.some(Boolean))jam(p,phi,'return','Head failed to seat or park')
  }
}

// Only the first dog meets this retractable stop. The resulting key
// setting is routed by the existing locked decade selector.
export const stopFace=-160.5+1.2+pitch
export function verifyReading(p,phi){
  checkClamp(p,phi)
  if(!p.seated||!p.ready||p.blocked||p.divisor||p.used)
    jam(p,phi,'slides','Counter not armed')
}
export function countLimit(s,datum){
  const p=s.counter
  if(!p)throw Error('Count without a counter reading')
  verifyReading(p,0)
  if(p.axis!==s.axis||p.row!==s.offset||
    s.direction!==(p.axis==='J'?-1:1)||p.digit!==s.start[p.row]||
    (p.axis==='J'?decode(p.held).zero:decode(p.held).nine))
    jam(p,0,'slides','Counter not armed')
  // Without the bolt nothing stops the first dog.
  return lost(p,'bolt')?drive.halfStroke:stopFace-(datum+1.2)
}

export function verifyCount(s,phi,rows){
  const p=s.counter
  const f=counterFrame(p,phi,'count')
  if(phi<=165)verifyReading(p,phi)
  if(packPhase(phi)>=4&&phi<=30&&f.bolt!==1)jam(p,phi,'pitch stop','Unseated pitch stop')
  if(phi<=210&&(!p.ready||!f.state||f.press))jam(p,phi,'slides','Lost counter reading')
  if(phi===165){
    for(const [i,r] of rows.entries()){
      if(r.moved!==Number(i===p.row))jam(p,phi,'dog','Missed counter detent')
    }
    p.used=true
  }
  if(phi===360&&(!p.used||f.clamp||f.slides.some(Boolean)||f.y!==detector.home))jam(p,phi,'return','Counter failed to park')
}
