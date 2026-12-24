// [CONCEIVED] A reversible pinion raises a travelling comb. Each key is
// read by the stationary shoe at its actual height. Dimensions in mm.
import {followers,indexDrive} from './selector-drive.js'
import {probe,probeLimits} from './pickup.js'
import {pitch,tooth,rackContact} from './contact.js'
import {MechanicalFault} from './fault.js'

export const selector={spacing:8,base:14,radius:10,park:60,face:4,
  ends:[-228+67*pitch/2,-140+23*pitch/2]}
const D=selector,eps=1e-8
export const shiftStops=[0,15,30,45,60,90,120,150,180,210,240,255,270,285,300,315,330,360]
function requireLink(remove,phi,id,mate){
  const part='decade.'+id
  if(remove?.includes(part))throw new MechanicalFault(phi,part,mate,'Selector path interrupted')
}
function check(ok,phi,id,mate){
  if(!ok)throw new MechanicalFault(phi,'decade.'+id,mate,'Selector out of register','interlock')
}
export function station(lift,phi=0){
  const n=Math.round(lift/D.spacing)
  check(n>=0&&n<=16&&Math.abs(n*D.spacing-lift)<eps,phi,'bolt','index comb')
  return n
}

export function shiftFrame(s,phi){
  const from=s.lift,target=s.shift*D.spacing
  station(from);station(target)
  const cam=followers(true,phi,s.remove)
  const drive=indexDrive(from,target,phi,cam)
  const {clutch,bolt:withdrawn}=cam
  const lift=drive.lift,rotation=lift/D.radius
  const moving=phi>60&&phi<270&&from!==target
  if(phi>=15)requireLink(s.remove,phi,'clutch','index shaft')
  if(phi>=30)requireLink(s.remove,phi,'bolt','index comb')
  if(phi>=60)for(const id of ['shaft','pinion','rack','carrier'])
    requireLink(s.remove,phi,id,'travelling comb')
  if(moving)check(clutch===1&&withdrawn>=4,phi,'pinion','locking bolt')
  if(withdrawn<4)station(lift,phi)
  const contact=rackContact(tooth/2+rotation,lift)
  check(Math.max(Math.abs(contact.negative),Math.abs(contact.positive))<eps,phi,'pinion','rack')
  return {cam,drive,lift,rotation,withdrawn,clutch,locked:withdrawn===0,
    label:phi<15?'Seat clutch':phi<60?'Withdraw bolt':phi<270?'Index rack':
      phi<315?'Lock comb':'Release clutch'}
}

function alignedRows(lift,count){
  // Match opposing faces. Open slots bear on the common zero rail.
  const keys=Array.from({length:count},(_,i)=>D.base+lift+i*D.spacing)
  return Array.from({length:32},(_,i)=>keys.findIndex(y=>Math.abs(y-(D.base+i*D.spacing))<eps))
}
export function couple(s,input,remove){
  const n=station(s.lift)
  check(n===s.offset&&n===(s.kind==='count'?s.offset:s.shift),0,'carrier','requested decade')
  const count=s.kind==='count'
  const slots=alignedRows(s.lift,count?1:16)
  if(count)check(n<s.start.length,0,'counter',s.axis)
  const keys=probeLimits(s,input,remove)
  const plan={slots,keys,remove,count,port:count?null:s.driver,digits:input?.digits.slice()}
  // Read the nominal lock positions. Test installed components at the
  // actual engagement phase, before changing a wheel.
  const {limits}=stopFrame({...plan,remove:[]},60)
  return {plan,origin:limits.slice(0,s.start.length).map(x=>Math.round(x/pitch))}
}

// The return bail holds every shoe beyond maximum draw during transit.
// The bias brings each unloaded shoe up against a key or the zero rail.
// A descending comb then blocks the back of every shoe under rack load.
export function stopFrame(plan,phi){
  const cam=followers(false,phi,plan.remove,plan.port)
  const pickup=probe(plan,phi,cam)
  const bail=D.park-10*cam.bail
  const lock=cam.lock/2.5
  const keys=pickup.retained
  const limits=plan.slots.map(k=>Math.max(bail,k<0?0:keys[k]))
  if(lock){
    check(!bail&&pickup.clamp===1,phi,'lock','return bail')
    for(const x of limits)check(Math.abs(x-Math.round(x/pitch)*pitch)<eps,phi,'lock','shoe')
  }
  if(phi>=60&&phi<=165&&plan.remove?.length){
    for(const id of ['carrier','bolt','bail','lock','zero'])
      requireLink(plan.remove,phi,id,'stop bank')
    if(plan.count)requireLink(plan.remove,phi,'counter','index finger')
    for(const [i,k] of plan.slots.entries()){
      if(k>=0)requireLink(plan.remove,phi,'key.'+k,'shoe '+i)
      if(!plan.count||k>=0)requireLink(plan.remove,phi,'shoe.'+i,'rack '+i)
    }
  }
  return {cam,probe:pickup,keys,limits,bail,lock}
}
