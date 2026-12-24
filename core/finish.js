// [CONCEIVED] Back-facing probes read the stepped collars. At the rear,
// digit 0 presents land 5 and digit 5 presents land 0. The trip lies
// midway between lands 4 and 5. The same reversed sense reads ± wheels.
import {registerDecision,guardEdge,checkDecision,signGate,stopDrive,boltSeat,socketFor} from './outputs.js'
import {probeDrive,reports} from './rear.js'
import {land,comb} from './comparator.js'
import {drive,zeroPin,controls,slide,joined} from './transfer-drive.js'
import {millRoute,pinionAngle,signRow} from './transmission.js'
import {pitch,tooth} from './contact.js'
import {MechanicalFault} from './fault.js'

export const probes=[
  {id:'I',x:-364,row:16},{id:'J',x:-308,row:16},
  {id:'P',x:-196,row:12},{id:'Q',x:-84,row:0}
]
export const readPhases=[0,30,60,90,120,150,180,210,240,270,300,315,330,345,360]
export const stops={round:-303+pitch,minus:-303+5*pitch}
export const trip=guardEdge
function jam(phi,id,reason){
  throw new MechanicalFault(phi,'finish.'+id,'Mill selector',reason,'interlock')
}
const lost=(p,id)=>!!p.remove?.length&&p.remove.includes('finish.'+id)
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
function limit(p,i){
  const d=p.start[i]
  // A feeler which has lost its point meets nothing.
  if(p.which!=='zero'&&lost(p,p.which==='signs'?['I','J'][i]:p.which))return 2.5
  if(p.which!=='zero')return comb.rest-land((d+5)%10)
  // A pin stops its finger at zero. Otherwise it misses the track and
  // the extra millimetre of movement releases the nonzero catch.
  if(p.remove.includes('zeroPin.A.'+i))return 13
  const pin=zeroPin(d,-1)
  const dz=Math.max(0,Math.abs(pin.z-drive.orbit)-.25)
  return dz>=drive.pinRadius?13:Math.min(13,13+pin.x-Math.sqrt(drive.pinRadius**2-dz**2))
}
export function readFrame(p,phi){
  const zero=p.which==='zero'
  const keep=p.which==='signs'
  const drive=probeDrive(p,phi,false),lane=i=>drive.each[i]??drive.each[0]
  const {travel,lock}=drive
  const id=i=>zero?'A':keep?['I','J'][i]:p.which
  const tips=p.start.map((d,i)=>!reports(p,id(i),zero?i:0)||zero&&lost(p,'zero.'+i)?0:Math.min(lane(i).travel,limit(p,i)))
  const slides=(p.held??tips).map((x,i)=>x*(1-lane(i).clear))
  return {tips,slides,lock,travel,drive,label:phi<30?'Select probes':phi<150?'Press feelers':
    phi<180?'Latch slides':phi<270?'Withdraw feelers':phi<300?'Read latch':keep?'Hold selection':'Reset probes'}
}
function verify(p,phi){
  if(!p.held||p.held.length!==p.start.length||!p.remove?.length&&p.held.some((v,i)=>
      !(Math.abs(v-limit(p,i))<1e-8)))jam(phi,'probe '+p.which,'Lost selector reading')
}
export function readStop(p,phi,axes,choice,swap=false){
  const f=readFrame(p,phi)
  const zero=p.which==='zero',place='probe '+p.which
  if(angles(axes,p.which).some((d,i)=>d!==p.start[i]))jam(phi,place,'Wheel moved under feeler')
  if(phi===180){
    if(f.travel!==(zero?13:2.5)||f.lock!==1)jam(phi,place,'Clamp open')
    p.held=f.tips.slice()
  }
  if(phi===270){
    verify(p,phi)
    if(f.lock!==1||f.drive.each.some(e=>e.travel))jam(phi,'return','Feeler still engaged')
    Object.assign(p,registerDecision(p,f.slides,phi))
    const socket=socketFor(p,choice,swap,phi)
    if(socket)p.socket=socket
    p.read=true
  }
  if(phi===360){
    verify(p,phi)
    const keep=p.which==='signs'
    if(!p.read||f.drive.each.some(e=>e.travel||e.lock!==Number(keep)||e.clear!==Number(!keep)))jam(phi,place,'Incomplete selector cycle')
    checkDecision(p,phi)
    if(p.socket!==socketFor(p,choice,swap,phi))jam(phi,place,'Stop latch slipped during withdrawal')
    p.ready=true
  }
}
// The sign probes keep their reading until the turn of the zero test sends
// them home. The other probes are free again at the end of their own turn.
export function retained(s,phi){
  const p=s.choice
  if(!p)return null
  const drive=probeDrive(p,phi,true,s.rails??{})
  return {lock:drive.lock,drive,slides:p.held.map((v,i)=>v*(1-drive.each[i].clear))}
}
// A slipped latch must arrest the stroke before the next detent commits.
export function checkSelection(s,phi){
  if(s.choice){
    verify(s.choice,phi)
    const f=retained(s,phi)
    if(phi===360&&s.kind==='zero'&&f.drive.each.some(e=>e.lock||e.clear!==1))jam(phi,'signs','Sign probes not returned')
  }
  // Only the bolt remembers the guard digit and the sign.
  if(s.rounding&&s.rounding.socket!=='round')jam(phi,'round','Rounding trip lost')
  if(s.stamp){
    if(s.result.socket!=='minus')jam(phi,'minus','Sign veto lost')
    if(s.start.some((d,i)=>d!==s.result.start[i]))jam(phi,'zero','Accumulator moved after test')
  }
}
export function selectSign(p,swap=false){
  verify(p,360)
  if(!p.ready||p.which!=='signs')jam(360,'signs','Missing sign selection')
  return signGate(p,swap,360)
}
export function stopTravel(p,minus=false){
  verify(p,0)
  const id=minus?'minus':'round'
  if(!p.ready||p.used||p.socket!==id)
    jam(0,id,'Unarmed output stop')
  checkDecision(p,0)
  boltSeat(p,minus,0)
  // Without the bolt, or without the lug which meets it, the racks run on.
  if(lost(p,'stop')||p.remove?.includes('output.'+id+'Lug'))return drive.halfStroke
  return stops[id]-(drive.axis+3)
}
export function stampStroke(s,remove){
  const distance=stopTravel(s.result,true)
  return {distance,route:millRoute('minus',1,remove)}
}
export function stampFrame(s,t,commit=false){
  const {route,distance}=s.stamp
  const drive=controls(route,t)
  const rows=Array.from({length:17},(_,i)=>slide(route,drive,i,0,i===signRow?distance:0))
  const r=rows[signRow]
  const angle=joined(route.remove,'A',signRow)?pinionAngle(route.output,r.dx)-pinionAngle(route.output,r.outward):0
  const steps=angle/tooth
  if(t.phi>=60&&t.phi<=165&&stopDrive(s,t.phi,true).travel!==3)jam(t.phi,'minus','Sign bolt absent')
  if(t.phi>=145&&Math.abs(steps-5)>1e-8)jam(t.phi,'minus','Missed sign detent')
  if(commit&&t.phi===145)s.result.used=true
  return {...t,drive,rows,signSteps:steps,targetPlate:drive.receiver.seat,clutch:drive.receiver.seat,
    dest:s.start,rack:rows.map(r=>r.dx),offset:s.offset,active:1,load:1,
    label:t.phi<60?'Raise sign stop':t.phi<120?'Draw five teeth':t.phi<145?'Set minus':'Relock sign'}
}
