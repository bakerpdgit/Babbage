// [CONCEIVED] A reversible pinion raises a travelling comb. Each key is
// read by the stationary shoe at its actual height. Dimensions in mm.
import {followers,indexDrive,routes} from './selector-drive.js'
import {delivered} from './rigging.js'
import {probe,probeLimits,drawKeys,links,read} from './pickup.js'
import {pitch,tooth,rackContact} from './contact.js'
import {MechanicalFault} from './fault.js'

export const selector={spacing:8,base:14,radius:10,park:60,face:4,
  ends:[-228+67*pitch/2,-140+23*pitch/2]}
const D=selector,eps=1e-8
export const shiftStops=[0,15,30,45,60,90,120,150,180,210,240,255,270,285,300,315,330,360]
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
  const cam=followers(true,phi,s.remove,undefined,s.idle)
  if(s.remove?.length)return adrift(s,phi,cam,from,target)
  const drive=indexDrive(from,target,phi,cam)
  const {clutch,bolt:withdrawn}=cam
  const lift=drive.lift,rotation=lift/D.radius
  const moving=phi>60&&phi<270&&from!==target
  if(moving)check(clutch===1&&withdrawn>=4,phi,'pinion','locking bolt')
  if(withdrawn<4)station(lift,phi)
  const contact=rackContact(tooth/2+rotation,lift)
  check(Math.max(Math.abs(contact.negative),Math.abs(contact.positive))<eps,phi,'pinion','rack')
  return {cam,drive,lift,rotation,withdrawn,clutch,locked:withdrawn===0,label:step(phi)}
}
const step=phi=>phi<15?'Seat clutch':phi<60?'Withdraw bolt':phi<270?'Index rack':phi<315?'Lock comb':'Release clutch'
const lacks=(remove,...ids)=>ids.some(id=>remove.includes('decade.'+id))
// With a part missing the comb goes where the drive still takes it. It is
// lifted by the pinion and held by the bolt. Without either it falls to the
// bottom of its guides. The ends of each line tell what holds it and when.
function adrift(s,phi,cam,from,target){
  const {remove}=s,still=followers(true,180,remove,undefined,s.idle).drive.phase===0
  const ends=id=>{const r=routes.find(r=>r.id===id);return [0,1].map(x=>delivered(r,Number(x&&!still),1,remove))}
  const [clutched,coupled]=lacks(remove,'clutch')?[0,0]:ends('clutch'),[free,open]=lacks(remove,'bolt')?[1,1]:ends('bolt')
  const geared=coupled&&!lacks(remove,'shaft','pinion','rack')&&!remove.includes('drive.index'),steps=(target-from)/D.spacing
  const jam=why=>{throw new MechanicalFault(phi,'decade.comb','bolt',why,'interlock')}
  const [begun,done]=ends('index'),start=free?0:from,pull=(cam.index-12.8*begun)*steps/4
  let lift=start
  if(!geared)lift=open&&phi>=60?0:start
  else{
    if(phi>60&&pull&&!open)jam('Comb driven against its bolt')
    if(phi>=330&&clutched&&steps&&!free)jam('Comb wound back against its bolt')
    lift=Math.max(0,phi>=315?free?0:start+steps*D.spacing*(done-begun):start+pull/4*D.radius)
    if(phi>=270&&Math.abs(lift-Math.round(lift))<eps)lift=Math.round(lift)
  }
  if(phi>=270&&!Number.isInteger(lift/D.spacing))jam('Comb between two notches')
  return {cam,drive:{steps,pull,angle:pull/4,lift},lift,rotation:lift/D.radius,withdrawn:cam.bolt,clutch:cam.clutch,locked:cam.bolt===0,label:step(phi)}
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
  const plan={slots,keys,remove,count,port:count?null:s.port===undefined?s.driver:s.port,digits:input?.digits.slice()}
  if(remove?.length)return astray(s,plan,keys)
  const {limits}=stopFrame(plan,60)
  return {plan,origin:limits.slice(0,s.start.length).map(x=>Math.round(x/pitch))}
}
// Where every shoe stands with a part missing. A shoe follows the bail until
// it meets a key or the zero rail. A lost shoe lets its rack run to the end.
const bailAt=(plan,cam)=>D.park-10*(lacks(plan.remove,'bail')?6:cam.bail)
const shoeAt=(plan,bail,keys,i)=>{
  const k=plan.slots[i]
  return lacks(plan.remove,'shoe.'+i)?9*pitch:Math.max(bail,k<0||lacks(plan.remove,'carrier','key.'+k)?0:keys[k])
}
const lockAt=(plan,cam)=>lacks(plan.remove,'lock')?0:cam.lock/2.5
function astray(s,plan,limits){
  const at=phi=>followers(false,phi,plan.remove,plan.port,plan.idle)
  plan.idle=!!s.idle
  const first=at(read),grip=at(60),bail=bailAt(plan,first),none=limits.map(()=>0)
  Object.assign(plan,drawKeys(plan,limits,first,i=>shoeAt(plan,bail,none,i)))
  // An unlocked shoe gives way to the rack.
  const kept=links(plan,grip).clamp===1?plan.keys:none,locked=lockAt(plan,grip)===1
  plan.limits=plan.slots.map((_,i)=>locked?Math.min(9*pitch,shoeAt(plan,bailAt(plan,grip),kept,i)):9*pitch)
  return {plan,origin:plan.limits.slice(0,s.start.length).map(x=>Math.round(x/pitch))}
}

// The return bail holds every shoe beyond maximum draw during transit.
// The bias brings each unloaded shoe up against a key or the zero rail.
// A descending comb then blocks the back of every shoe under rack load.
export function stopFrame(plan,phi){
  const cam=followers(false,phi,plan.remove,plan.port,plan.idle)
  const pickup=probe(plan,phi,cam)
  if(plan.remove?.length)return stray(plan,phi,cam,pickup)
  const bail=D.park-10*cam.bail
  const lock=cam.lock/2.5
  const keys=pickup.retained
  const limits=plan.slots.map(k=>Math.max(bail,k<0?0:keys[k]))
  if(lock){
    check(!bail&&pickup.clamp===1,phi,'lock','return bail')
    for(const x of limits)check(Math.abs(x-Math.round(x/pitch)*pitch)<eps,phi,'lock','shoe')
  }
  return {cam,probe:pickup,keys,limits,bail,lock}
}
function stray(plan,phi,cam,pickup){
  const bail=bailAt(plan,cam),lock=lockAt(plan,cam),keys=pickup.retained
  const limits=plan.slots.map((_,i)=>shoeAt(plan,bail,keys,i))
  if(lock&&limits.some(x=>Math.abs(x-Math.round(x/pitch)*pitch)>eps))
    throw new MechanicalFault(phi,'decade.shoes','lock comb','Lock comb between two notches','interlock')
  return {cam,probe:pickup,keys,limits,bail,lock}
}
