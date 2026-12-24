import {actuation,pulse,sequencing,selectorCuts,ramp,fence} from './actuator.js'
import {registerSlides,seat} from './pitch-lock.js'
// [CONCEIVED] Five additional profiles on the barrel shaft. Low throws
// operate geared winding sleeves. Positive travel is towards +Z.
import {drivers,winding,differential} from './gearing.js'
import {keyFace,distributor,port} from './decision.js'
import {crankAngle} from './steam.js'
import {rise} from './control-train.js'
import {MechanicalFault} from './fault.js'

// The last gauge reaches its hard face as the crossbar comes to rest.
export const buffer=.5,searchStroke=36+buffer
const tracks=[
  ['tray',5,10,ramp(0,5,357.5,359)],
  ['clamp',1,16,ramp(356.75,357.125,359,359.375)],
  ['lift',4,8,u=>fence(u)/4],
  ['ordinary',searchStroke,24,u=>pulse(u,sequencing[0].search)],
  ['conditional',searchStroke,48,u=>pulse(u,sequencing[1].search)]
]
export const baseCircle=24
// Fine cuts in the working arcs. Exact circular dwells.
export const profiles=tracks.map(([id,stroke,gain,fn],k)=>{
  const count=5760
  const cut=Float64Array.from({length:count+1},(_,i)=>baseCircle+stroke*fn(360*i/count)/gain)
  return {id,stroke,gain,teeth:drivers[k],cut,count,x:-3+6*k}
})
function camTravel(c,angle){
  const arc=Math.max(0,Math.min(c.count,-angle*c.count/(2*Math.PI)))
  const k=Math.min(c.count-1,Math.floor(arc)),a=c.cut[k],b=c.cut[k+1],t=arc-k
  const step=2*Math.PI/c.count
  const r=a===b?a:a*b*Math.sin(step)/(a*Math.sin(t*step)+b*Math.sin((1-t)*step))
  const lift=r-baseCircle
  return Math.abs(lift)<1e-12?0:lift
}
function readCam(c,angle){
  return winding(c.teeth,camTravel(c,angle))
}
export const follow=(c,angle)=>readCam(c,angle).travel

const lost=(p,...ids)=>!!p?.remove.length&&ids.some(id=>p.remove.includes('barrel.'+id))
const chain=['profile','stylus','winder','line','rack','spur0','spur1','spur2']
// A broken train leaves its line at rest. Without its weight it stays wound
// as far as the disc has taken it.
function wind(p,c,angle){
  if(lost(p,...chain.map(k=>k+'.'+c.id)))return winding(c.teeth,0)
  if(!lost(p,'bias.'+c.id))return readCam(c,angle)
  let most=0
  for(let k=0;k<=c.count&&2*Math.PI*k/c.count<=-angle+1e-9;k++)most=Math.max(most,c.cut[k]-baseCircle)
  return winding(c.teeth,most)
}
export function timingGear(p,phi,angle=crankAngle(phi)){
  const trains=profiles.map(c=>p?.remove.length?wind(p,c,angle):readCam(c,angle))
  const throws=trains.map(t=>t.travel)
  if(p?.remove.length){
    if(lost(p,'trayLink'))throws[0]=0
    if(lost(p,'clampLink'))throws[1]=0
    // The springs press the fences down, and the bail holds them up.
    if(lost(p,'fenceSpring'))throws[2]=0
    else if(lost(p,'bail','bailLink'))throws[2]=4
    if(lost(p,'search'))throws[3]=throws[4]=0
  }
  const [back,open,depth,early,late]=throws
  if(open&&depth!==0)fault(phi,'fences','Fence still engaged')
  const auxiliary=selectorCuts.map(c=>camTravel(c,angle))
  return {auxiliary,trains,throws,back:p?back:0,open:p?open:0,depth:p?depth:2,early,late}
}

function fault(phi,id,msg){
  throw new MechanicalFault(phi,'barrel.'+id,'decoder drive',msg,'interlock')
}

// The retained field dogs have graduated lengths. At the 5 mm tray
// stop the end of a lowered dog stands in the corresponding gauge path.
export const zero=200,park=206,unit=1.25
export const nose=id=>zero+unit*(id<=4?id:4-id)
export const gaugeY=j=>56+30*j
// The crossbar pushes each gauge through a spring. A second, conical
// spring behind the nose takes a growing share from first contact, so the
// gauge slows evenly and stops on its hard face. The crossbar runs on.
export function arrest(sweep,stop){
  const over=stop+buffer-sweep
  if(over<=0)return sweep
  return over>=2*buffer-1e-9?stop:stop+buffer-over+over*over/(4*buffer)
}
export const branchNames=['Hold','Next','Alternate','Entry']
export function latchGate(p,field,phi,pilot={source:'advance',travel:3*field,stroke:.75*(field+1)}){
  if(!Number.isInteger(field)||field<0||field>3||!!p.entry!==(field===3))
    fault(phi,'branch dogs','Invalid branch gate')
  const id=field===3?p.lane:p.word.drops[field]
  p.pilot=pilot
  p.gate=port(pilot.travel,phi)
  if(p.gate!==field)fault(phi,'pilot bar','Unseated distributor')
  p.to=id
}
const idle={remove:[]}
export function transmission(p,phi,gear,bank){
  const late=bank===1,ready=p&&(!late||phi>=270),whole=!p?.remove.length
  const power=actuation(phi,gear,bank,p)
  const valve=distributor(p,phi,late,power)
  const {field,dogs,engage}=valve
  if(ready&&phi>270&&p.to==null)fault(phi,'branch dogs','No branch stop')
  if(ready&&p.to!=null&&p.to!==(field===3?p.lane:p.word.drops[field]))
    fault(phi,'branch dogs','No selected successor stop')
  if(ready&&field==null&&phi>270)fault(phi,'branch dogs','Branch dog not seated')
  const drive=p?(late?gear.late:gear.early):0
  if(drive&&(gear.back!==5||gear.depth!==4||whole&&engage!==1))fault(phi,'gauges','Gauge advanced before selection')
  // Only the lowered tooth of each comb bank crosses the 1 mm
  // gauge. Its end face advances with the tray as it moves out.
  // A gauge which meets none goes as far as the crossbar.
  const stops=drive?[...p.word.drops.map(id=>id<0?-Infinity:nose(id)-5+gear.back),keyFace(p.keys,phi,!whole)]:[]
  if(!whole&&drive)for(let j=0;j<4;j++){
    const key=j===3&&p.lane-1,id=p.word.drops[j]
    if(lost(p,'gaugeBuffer.'+j,...j<3?id<0?[]:['fence.'+j+'.'+id]:key<0?[]:['key.'+key,'entryPin.'+key]))stops[j]=-Infinity
  }
  const sweep=park-drive
  const gauges=Array.from({length:4},(_,i)=>drive?arrest(sweep,stops[i]):park)
  // The stationary signals shift the sliding dogs 2 mm in X.
  // Only a dog overlapping the 179.3 mm gauge edge can stop the slide.
  let target=park,caught=-1
  for(let j=0;j<4;j++){
    if(180.5-dogs[j]>=179.3||lost(p,'gauge.'+j,'branch'))continue
    if(caught!==-1)fault(phi,'branch dogs','Two branch dogs engaged')
    target=gauges[j]
    caught=j
  }
  if(whole&&drive&&caught!==field)fault(phi,'gauges','Missed gauge')
  if(!Number.isFinite(target))fault(phi,'gauges','Missing selected dog')
  // A gauge comes back on its spring, before the fences rise past it.
  if(ready&&phi>=355&&gear.depth<4&&lost(p,'gaugeReturn'))fault(phi,'gauges','Fence rising against a gauge')
  // Both pickup wires pay in from the same zero. A third sleeve on
  // the drive subtracts the 6 mm run-in from the datum wire.
  const reference=arrest(sweep,lost(p,'zeroBuffer','reference')?-Infinity:zero)
  const pitch=power.clutch.seat
  if(drive&&pitch!==bank)fault(phi,'pitch clutch','Search before pitch selection')
  const ratio=pitch===1?1:3/8
  // A wire which is cut turns no reel. A gap in one of the two trains leaves
  // its slide at home.
  const reel=(name,wire,u)=>lost(p,'reel.'+name,wire)?0:u
  const gearing=whole?differential(park-gauges[0],park-target,park-reference,Math.max(0,pitch)):
    differential(reel('origin','gauge.0',park-gauges[0]),reel('selected','selectedLine',park-target),reel('zero','reference',park-reference),Math.max(0,pitch))
  const train=(id,line)=>lost(p,'differential','pitchSleeve',line,...['sun0','sun1','planet0','planet1','carrier','change'+Math.max(0,pitch)].map(k=>id+'.'+k))
  const geared=gearing.stages.map((s,k)=>train(...k?['shoe','shoeLine']:['datum','datumLine'])?0:s.travel)
  const locks=registerSlides(p??idle,phi,p?bank:-1,drive,searchStroke,geared,power.locks)
  const {datum,pickup}=locks
  const lock=bank<0?0:Math.min(...locks.blades[bank])/seat
  if(p&&locks.strokes[bank]&&(whole?drive!==searchStroke||gauges[0]!==stops[0]||target!==stops[field]:
      phi>=sequencing[bank].search[3]))
    fault(phi,'scales','Locks ahead of gauge stops')
  return {valve,gearing,stops:gauges.map((_,i)=>stops[i]??-Infinity),datum,pickup,dogs,lock,locks,drive,field:field??-1,engage,gauges,target,reference,ratio}
}
