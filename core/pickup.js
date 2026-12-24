// [CONCEIVED] Probe a selected ingress by temporarily closing its clutch
// on the shared rack. The zero pin limits each rack individually.
import {countLimit} from './counter.js'
import {drive,zeroPin,joined,held,dragged,drawn,returned,stopped} from './transfer-drive.js'
import {pitch,tooth} from './contact.js'
import {MechanicalFault} from './fault.js'
import {camAt,routes} from './selector-drive.js'
import {delivered} from './rigging.js'
import {crankAt} from './pack.js'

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
// The racks have read when the draw cam of the pack stands at 13 degrees.
export const read=crankAt(13)
export const probeStops=[...[2,4,...crossings(false)].map(crankAt),read,15,18,21,...crossings(true),30,33,36,39]
const snap=x=>Math.abs(x-Math.round(x))<1e-8?Math.round(x):x

// Calculate the first tangent to the zero blade on the decreasing turn.
// This read is non-destructive only after the return has completed.
export function probeLimits(s,input,remove=[]){
  const moves=i=>drawn(remove)&&dragged(remove,i)
  if(s.kind==='count')return [moves(0)?countLimit(s,pickup.face):0]
  return input.digits.map((d,i)=>{
    if(!moves(i))return 0
    if(!(joined(remove,s.driver,i)&&held(remove,s.driver,i)))return 9*pitch
    const pin=zeroPin(d,-1)
    let a=Math.atan2(pin.x,pin.z)
    if(a<0)a+=2*Math.PI
    const tangent=Math.asin((drive.pinRadius-drive.catchX)/drive.orbit)
    return snap((a-tangent)/tooth)*pitch
  })
}

// What the lines and their last links make of one phase of the pickup when a
// part is missing. A plunger which has lost its spring stays down.
const lacks=(remove,...ids)=>ids.some(id=>remove.includes(id))
export function links({remove,port},cam){
  const pad=(id,most,...more)=>!port?cam[id]/most:lacks(remove,'buffer.'+id+'.'+port)?1:lacks(remove,'drive.'+port,...more)?0:cam[id]/most
  return {gate:lacks(remove,'pickup.gate')?0:cam.gate/1.25,clamp:lacks(remove,'pickup.clamp')?0:cam.clamp/.25,
    seat:pad('seat',.3),blade:pad('blade',4,'pulley.blade.'+port+'.0')}
}
const slack=(id,remove)=>delivered(routes.find(r=>r.id===id),0,1,remove)
// How far the racks run and the keys are pushed. `cam` is the pack at the end
// of the draw, and `shoes` tells how far each shoe lets its rack go.
export function drawKeys(plan,limits,cam,shoes){
  const {remove,count,port}=plan,{gate,seat,blade}=links(plan,cam)
  const pulled=cam.draw&&!slack('draw',remove)
  const reach=limits.map((x,i)=>pulled&&drawn(remove)&&dragged(remove,i)?Math.min(count||port&&seat&&blade?x:9*pitch,shoes(i)):0)
  const keys=reach.map((x,i)=>gate&&!lacks(remove,...['stud','dog','fan','tongue','pushrod'].map(k=>'pickup.'+k+'.'+i))?x:0)
  return {reach,keys,turns:!!port&&!!seat}
}
function astray(plan,phi,cam){
  const {keys,reach,count,port,remove}=plan,{gate,seat,clamp,blade}=links(plan,cam)
  const fault=(part,mate,why)=>{throw new MechanicalFault(phi,part,mate,why,'interlock')}
  if(port&&phi>=6.5&&(slack('seat',remove)||slack('blade',remove)))fault('ingress bars','shuttle','Shuttle moved under a lowered bar')
  if(clamp&&phi<=13&&gate&&reach.some(Boolean))fault('pickup.keys','clamp','Keys gripped before the draw')
  if(port&&blade===1&&phi>=21&&phi<=30&&plan.turns)fault('zero blades',port,'Blades still in on the return')
  const stuck=slack('draw',remove),stroke=stuck?0:cam.draw*(count?reach[0]:9*pitch),back=phi>=18,out=reach.some(Boolean)
  if(phi>=33&&(stuck||!returned(remove)&&out))fault('crossbar','home jaws','Racks still out before the main draw')
  if(port&&phi>=60&&seat)fault(port+'.source','racks','Second clutch closed under the rack')
  if(phi>=60&&phi<=165&&gate&&plan.limits?.some((x,i)=>i<16&&x>(keys[i]??0)))fault('pickup.dogs','racks','Dogs still held as the racks are drawn')
  const run=snap(stroke/pitch)*pitch
  const dx=reach.map(x=>back&&!count&&x&&!stopped(remove)?x-9*pitch+run:Math.min(x,run))
  // The shoes push a key back which nothing grips.
  const set=keys.map((x,i)=>back?x:x?Math.min(x,run):0),held=phi>=18&&phi<=195
  const retained=set.map(x=>held||phi>195?x*(held&&clamp!==1?0:clamp):x)
  return {gate,seat,clamp,stroke,dx,set,retained,port:cam.drive.branch,turns:plan.turns,tip:12.5-4*blade}
}

export function probe(plan,phi,cam){
  if(plan.remove?.length)return astray(plan,phi,cam)
  const {keys,count,port}=plan,at=cam.drive?.phase??phi
  const selected=cam.drive?.branch??null
  if(port&&at>=4&&at<=30&&selected!==port)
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
    at>=4&&at<=13&&cam.blade!==4||at>=21&&at<=30&&cam.blade!==0)
    throw new MechanicalFault(phi,'pickup.drive','clamp','Pickup out of phase','interlock')
  const dx=keys.map(limit=>Math.min(limit,snap(stroke/pitch)*pitch))
  const grip=plan.captured??keys
  const retained=caught?grip:phi>195?grip.map(x=>x*clamp):dx
  return {gate,seat,clamp,stroke,dx,set:dx,retained,port,turns:true,tip:12.5-cam.blade}
}

export function readFrame(s,frame,bank){
  const p=bank.probe
  const rows=frame.rows.map((r,i)=>{
    const dx=p.dx[i]??0
    return {...r,dx,source:snap((p.port?s.mill.plan.digits[i]??0:(s.mill.plan.keys[i]??0)/pitch)-dx/pitch)}
  })
  return {...frame,rows,source:rows.map(r=>r.source),sourcePlate:p.seat,targetPlate:0,
    label:p.port?(frame.phi<read?'Read '+p.port+' to zero':frame.phi<21?'Grip keys':'Restore '+p.port):'Set counter key',
    drive:{...frame.drive,x:p.stroke,angle:p.stroke/drive.pitchRadius,tip:p.tip},
    rack:rows.map(r=>r.dx),active:rows.filter(r=>r.dx).length}
}
