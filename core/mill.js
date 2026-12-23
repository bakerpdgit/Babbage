// [CONCEIVED] One indexed draw and return, followed by a common sector
// stroke. Angles at the wheel are unwrapped until they reach a detent.
import {coupleTrain} from './routing.js'
import {stopDrive} from './outputs.js'
import {stopTravel} from './finish.js'
import {pitch,tooth} from './contact.js'
import {controls,slide} from './transfer-drive.js'
import {millRoute,pinionAngle} from './transmission.js'
import {MechanicalFault} from './fault.js'
import {probeStops,readFrame} from './pickup.js'
import {couple,stopFrame} from './decade.js'

export const millStops=[0,...probeStops,45,60,...Array.from({length:9},(_,i)=>65+5*i),
  112.5,120,...Array.from({length:9},(_,i)=>125+5*i),
  180,195,200,210,225,240,250,255,262.5,265,270,285,292.5,300,315,330,345,358,360]
export const carriage={orbit:6.8,pin:.55,roller:.55,rest:7.25,lift:2,break:4,throw:5}
const C=carriage,epsilon=1e-8
const snap=x=>Math.abs(x-Math.round(x))<epsilon?Math.round(x):x
const digit=x=>((Math.round(x)%10)+10)%10
const ramp=(phi,a,b)=>{
  const u=Math.max(0,Math.min(1,(phi-a)/(b-a)))
  return u*u*(3-2*u)
}

// A pin on the top collar passes the central roller halfway between 9
// and 0. The flanking rollers recognise the two propagation positions.
export function follower(angle){
  const lateral=C.orbit*Math.sin(angle)
  const radial=C.orbit*Math.cos(angle)
  const reach=Math.sqrt(Math.max(0,(C.pin+C.roller)**2-lateral*lateral))
  return Math.max(C.rest,radial+reach)
}
const peak=C.orbit+C.pin+C.roller
function swept(a,b){
  const nearest=Math.round((a+b)/(4*Math.PI))*2*Math.PI
  return follower(Math.min(Math.max(nearest,Math.min(a,b)),Math.max(a,b)))>=peak-epsilon
}

export function millStroke(s,axes,remove=[]){
  const route=millRoute(s.driver,s.direction,remove,s.axis)
  const input=axes[s.driver]
  const indexed=s.axis==='P'||s.kind==='count'?couple(s,input,remove):null
  const limit=s.rounding?stopTravel(s.rounding):undefined
  const origin=indexed?.origin??Array.from({length:s.start.length},(_,i)=>
    s.rounding?(i===0?snap(limit/pitch):0):input.digits[i-(s.shift??0)]??0)
  if(s.kind==='count'||s.rounding)s.counts=origin.slice()
  if(origin.some((d,i)=>d!==s.counts[i]))throw Error('Mill input out of register')
  if(s.kind==='write'&&s.start.some(Boolean))throw Error('Accumulator not clear')
  route.train=coupleTrain(route)
  return {route,origin,plan:indexed?.plan,limit}
}

function requirePart(route,phi,name,i,mate){
  const id='mill.'+name+(i===null?'':'.'+i)
  if(route.remove.includes(id))throw new MechanicalFault(phi,id,mate,'Mill drive path interrupted')
}

// [HISTORICAL] An actual wrap lifts the next cage. Otherwise an
// interposed bridge can pass lift from the cage below. A key retains the
// peak lift while the wires and bridges withdraw before sector rotation.
export function carriageFrame(rows,direction,phi,route,cache){
  const insert=ramp(phi,180,210)*(1-ramp(phi,265,270))
  const lift=ramp(phi,210,240)*(1-ramp(phi,255,265))
  const selector=ramp(phi,240,255)*(1-ramp(phi,315,330))
  const advance=ramp(phi,270,315)
  const bail=-direction*tooth*advance*(1-ramp(phi,330,358))
  const reset=ramp(phi,330,345)
  if(phi>=210)requirePart(route,phi,'lift',null,'wire bank')
  let incoming=0
  for(let i=0;i<rows.length;i++){
    let r=rows[i]
    const slot=2*(10*r.start+r.stop)+Number(incoming>0)
    if(cache?.[slot]){
      rows[i]=cache[slot]
      incoming=cache[slot].outgoing
      continue
    }
    if(cache)r=rows[i]={...r}
    const check=(name,mate)=>requirePart(route,phi,name,i,mate)
    const before=(r.start+.5)*tooth
    const after=(r.parallel+.5)*tooth
    const tripped=swept(before,after)
    if(tripped){check('pin','warning roller');check('warning','retaining catch')}
    const aligned=follower(after+direction*tooth/2)>=peak-epsilon
    if(aligned&&phi>=180)check('probe','bridge')
    const bridged=aligned&&phi>=210
    const opening=bridged?0:C.break
    const outgoing=Math.max(tripped?C.lift:0,incoming-opening)
    const selected=incoming>=C.lift-epsilon
    if(i===16&&selected&&phi>=240)check('relay','upper product')
    if(bridged&&selected)check('bridge','wire')
    if(outgoing&&phi>=210)check('wire','lift')
    if(selected&&phi>=240){
      check('key','sector carrier')
      check('sector','carry ring')
      if(phi>=270)requirePart(route,phi,'bail',null,'sector')
    }
    const latched=selected&&phi>=240&&phi<330
    const mesh=selected?selector:0
    if(selected&&phi>270&&phi<315&&(lift||insert||mesh!==1))
      throw new MechanicalFault(phi,'mill.sector.'+i,'wire','Carriage fouled','collision')
    // The sleeve remains at its detent after disengagement. The sector
    // can then turn back without undoing the carry.
    const delta=selected?-(phi<=315?bail:-direction*tooth)/tooth:0
    const output=snap(r.parallel+delta)
    Object.assign(r,{output,digit:digit(r.start+direction*(Math.floor(snap(r.moved))+
        Number(selected&&phi>=315))),tripped,warning:tripped?1-reset:0,
      aligned,bridge:aligned?insert:0,wire:outgoing*lift,incoming:incoming*lift,
      key:latched?C.lift:incoming*lift,latched,mesh,turn:bail,outgoing})
    if(cache)cache[slot]=r
    incoming=outgoing
  }
  const runUp=incoming>=C.lift-epsilon
  // The end catch arrests the shaft after the last digit has settled.
  return {lift,selector,advance,bail,runUp,insert}
}

// Headless clicks revisit a small finite set of identical local poses.
// Memoise only these solved detents. Inspection, continuous motion and
// fault trials always solve the links afresh.
const detents=new Map()
export function millFrame(s,t,commit=false){
  const {phi}=t,{route,origin}=s.mill
  const drive=controls(route,t)
  const plan=s.mill.plan
  const bank=plan&&(!commit||phi<=210||route.remove.length)?stopFrame(plan,phi):null
  if(plan&&phi===13&&commit)plan.captured=bank.probe.dx.slice()
  if(plan&&commit&&phi>=18&&phi<=195){
    const bad=plan.keys.findIndex((x,i)=>!plan.captured||Math.abs(x-plan.captured[i])>epsilon)
    if(bad>=0)throw new MechanicalFault(phi,'decade.shoe.'+plan.slots.indexOf(bad),'rack','Stop moved after selection','interlock')
  }
  if(s.axis==='P'&&phi>=60){
    requirePart(route,phi,'shift',null,'P')
    requirePart(route,phi,'upperDrive',null,'drawbar')
  }
  if(s.kind==='count'&&phi>=60)requirePart(route,phi,'counter',s.offset,s.axis)
  // Identical stop settings share the same constrained motion. Fault
  // trials check each individual cage even when the settings coincide.
  let cache
  if(s.rounding&&phi>=60&&phi<=165&&stopDrive(s,phi,false).travel!==3)throw Error('Rounding stop unseated')
  if(commit&&!s.rounding&&!route.remove.length){
    const key=phi+400*Number(s.direction<0)+1000*Number(s.kind==='count')
    if(!detents.has(key))detents.set(key,{motions:[],poses:[]})
    cache=detents.get(key)
  }
  const byStop=cache?.motions
  const rows=origin.map((initial,i)=>{
    if(bank?.lock===1&&Math.abs(bank.limits[i]-initial*pitch)>epsilon)
      throw new MechanicalFault(phi,'decade.shoe.'+i,'rack','Stop moved after selection','interlock')
    const slot=10*s.start[i]+initial
    if(byStop?.[slot])return byStop[slot]
    const motion=slide(route,drive,i,initial,s.rounding&&i===0?s.mill.limit:bank?.lock===1?bank.limits[i]:undefined)
    const {outward,dx}=motion
    // Both pinions face the same rack. The outward angle subtracts
    // while only the angle recovered on return can add.
    const angle=d=>pinionAngle(route.output,d)
    const radians=s.direction<0?angle(outward)-angle(0):angle(dx)-angle(outward)
    const moved=snap(Math.abs(radians/tooth))
    const source=snap(initial-dx/pitch)
    const spent=snap(outward/pitch),restored=snap((outward-dx)/pitch)
    if(source<0||moved>initial||Math.abs(dx)>9*pitch+epsilon)
      throw new MechanicalFault(phi,'mill.rack.'+i,'stop','Excess rack travel','collision')
    const joint={...motion,source,sourceDigit:initial-Math.floor(spent)+Math.floor(restored),moved,
      start:s.start[i],parallel:snap(s.start[i]+radians/tooth)}
    if(byStop)byStop[slot]=joint
    return joint
  })
  if(s.kind==='count'){
    for(const r of rows){
      r.output=r.parallel
      r.digit=r.start+s.direction*Math.floor(r.moved)
      if(r.digit>9||r.digit<0)throw new MechanicalFault(phi,'mill.counter.'+s.offset,s.axis,'Counter beyond stop','limit')
    }
  }
  const mechanism=s.kind==='count'?null:carriageFrame(rows,s.direction,phi,route,cache?.poses)
  if(commit)return {rows,probe:bank?.probe}
  const active=rows.filter(r=>(drive.forward&&!r.stopped)||(drive.back&&!r.home)||r.mesh||r.wire).length
  const label=phi<60?'Select Mill clutches':phi<105?(s.direction<0?'Subtract':'Draw to zero'):
    phi<120?'Change clutch':phi<180?(s.direction<0?'Restore ingress':'Add on return'):
    phi<210?'Insert bridges':phi<240?'Lift wires':phi<255?'Latch sectors':
    phi<270?'Withdraw wires':phi<315?'Turn sectors':'Relock'
  const frame={...t,label,rows,drive,mechanism,active,offset:s.offset,bank,
    sourcePlate:drive.source.seat,targetPlate:drive.receiver.seat,clutch:drive.receiver.seat,
    wires:mechanism?.lift??0,sectors:mechanism?.selector??0,carry:mechanism?.advance??0,
    load:active+2*rows.filter(r=>r.mesh).length,rack:rows.map(r=>r.dx),
    source:rows.map(r=>r.source),dest:rows.map(r=>r.output)}
  return bank&&phi<36?readFrame(s,frame,bank):frame
}
