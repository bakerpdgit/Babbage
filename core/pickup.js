// [CONCEIVED] Probe a selected ingress by temporarily closing its clutch
// on the shared rack. The zero pin limits each rack individually.
import {countLimit} from './counter.js'
import {drive,zeroPin} from './transfer-drive.js'
import {pitch,tooth} from './contact.js'
import {MechanicalFault} from './fault.js'
import {camAt} from './selector-drive.js'

export const pickup={face:-160.5, first:77, step:.6, depth:.42}
// Put the clicks at pitch crossings on the cut profile. The follower
// velocity is not constant over a rise.
function crossings(back){
  return Array.from({length:8},(_,i)=>{
    let a=back?21:4,b=a+9
    for(let j=0;j<44;j++){
      const mid=(a+b)/2
      const progress=camAt('draw',mid)
      if((back?1-progress:progress)*9<i+1)a=mid
      else b=mid
    }
    return b
  })
}
export const probeStops=[2,4,...crossings(false),13,15,18,21,...crossings(true),30,33,36,39]
const snap=x=>Math.abs(x-Math.round(x))<1e-8?Math.round(x):x

// Calculate the first tangent to the zero blade on the decreasing turn.
// This read is non-destructive only after the return has completed.
export function probeLimits(s,input){
  if(s.kind==='count')return [countLimit(s,pickup.face)]
  return input.digits.map(d=>{
    const pin=zeroPin(d,-1)
    let a=Math.atan2(pin.x,pin.z)
    if(a<0)a+=2*Math.PI
    const tangent=Math.asin((drive.pinRadius-drive.catchX)/drive.orbit)
    return snap((a-tangent)/tooth)*pitch
  })
}

export function probe(plan,phi,cam){
  const {keys,count,port,remove}=plan
  const selected=cam.drive?.branch??null
  if(port&&phi>=4&&phi<=30&&selected!==port)
    throw new MechanicalFault(phi,'drive.shuttle','pickup','Ingress not selected','interlock')
  const throwAt=cam.draw
  const stroke=throwAt*(count?keys[0]:9*pitch)
  const gate=cam.gate/1.25,seat=cam.seat/.3,clamp=cam.clamp/.25
  if(selected){
    for(const [id,installed] of [['seat',4.3],['blade',8.3]]){
      const length=installed-cam[id]
      if(length<=8*.22||length>=installed+2)
        throw new MechanicalFault(phi,'buffer.'+id+'.'+port,'ingress','Buffer spring outside travel','interlock')
    }
  }
  const caught=phi>=18&&phi<=195
  if(stroke>0&&(seat!==1||gate!==1)||caught&&clamp!==1||
    phi>=4&&phi<=13&&cam.blade!==4||phi>=21&&phi<=30&&cam.blade!==0)
    throw new MechanicalFault(phi,'pickup.drive','clamp','Pickup out of phase','interlock')
  if(remove?.length&&phi>=4&&phi<=30){
    const need=part=>{
      if(remove.includes(part))throw new MechanicalFault(phi,part,'pickup','Ingress linkage interrupted')
    }
    for(const id of ['pickup.gate','pickup.clamp','drivePinion','crosshead','returnDrive'])need(id)
    if(!count)for(const id of ['selector.','rod.','catchRail.'])need(id+port)
    for(let i=0;i<keys.length;i++){
      for(const name of ['stud','dog','fan','tongue','pushrod'])need('pickup.'+name+'.'+i)
      if(!count)for(const id of ['fork.','clutch.','catch.','zeroPin.'])need(id+port+'.'+i)
    }
  }
  const dx=keys.map(limit=>Math.min(limit,snap(stroke/pitch)*pitch))
  const held=plan.captured??keys
  const retained=caught?held:phi>195?held.map(x=>x*clamp):dx
  return {gate,seat,clamp,stroke,dx,retained,port,tip:12.5-cam.blade}
}

export function readFrame(s,frame,bank){
  const p=bank.probe
  const rows=frame.rows.map((r,i)=>{
    const dx=p.dx[i]??0
    return {...r,dx,source:snap(((s.mill.plan.keys[i]??0)-dx)/pitch)}
  })
  return {...frame,rows,source:rows.map(r=>r.source),sourcePlate:p.seat,targetPlate:0,
    label:p.port?(frame.phi<13?'Read '+p.port+' to zero':frame.phi<21?'Grip keys':'Restore '+p.port):'Set counter key',
    drive:{...frame.drive,x:p.stroke,angle:p.stroke/drive.pitchRadius,tip:p.tip},
    rack:rows.map(r=>r.dx),active:rows.filter(r=>r.dx).length}
}
