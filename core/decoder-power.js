// [CONCEIVED] Five additional profiles on the barrel shaft. Low throws
// operate geared winding sleeves. Positive travel is towards +Z.
import {drivers,winding,differential} from './gearing.js'
import {keyFace,distributor,port} from './decision.js'
import {crankAngle} from './steam.js'
import {rise} from './control-train.js'
import {MechanicalFault} from './fault.js'

const ramp=(a,b,c,d)=>u=>rise(u,a,b)*(1-rise(u,c,d))
const bail=u=>2+2*ramp(0,5,355,356)(u)-2*ramp(356,357,359.25,360)(u)
const tracks=[
  ['tray',5,10,ramp(0,5,357.5,359)],
  ['clamp',1,32,ramp(357,357.125,359,359.25)],
  ['lift',4,8,u=>bail(u)/4],
  ['ordinary',36,24,ramp(5.5,13,232,250)],
  ['conditional',36,72,ramp(270.375,272.5,345.5,354.5)]
]
export const baseCircle=24
// Fine cuts in the working arcs. Exact circular dwells.
export const profiles=tracks.map(([id,stroke,gain,fn],k)=>{
  const count=5760
  const cut=Float64Array.from({length:count+1},(_,i)=>baseCircle+stroke*fn(360*i/count)/gain)
  return {id,stroke,gain,teeth:drivers[k],cut,count,x:-3+6*k}
})
function readCam(c,angle){
  const arc=Math.max(0,Math.min(c.count,-angle*c.count/(2*Math.PI)))
  const k=Math.min(c.count-1,Math.floor(arc)),a=c.cut[k],b=c.cut[k+1],t=arc-k
  const step=2*Math.PI/c.count
  const r=a===b?a:a*b*Math.sin(step)/(a*Math.sin(t*step)+b*Math.sin((1-t)*step))
  return winding(c.teeth,r-baseCircle)
}
export const follow=(c,angle)=>readCam(c,angle).travel

export function timingGear(p,phi){
  const angle=crankAngle(phi)
  const trains=profiles.map(c=>readCam(c,angle))
  const throws=trains.map(t=>t.travel)
  const [back,open,depth,early,late]=throws
  if(open&&depth!==0)fault(phi,'clamp','Fence still engaged')
  return {trains,throws,back:p?back:0,open:p?open:0,depth:p?depth:2,early,late}
}

function fault(phi,id,msg){
  throw new MechanicalFault(phi,'barrel.'+id,'decoder drive',msg,'interlock')
}
export function provePower(p,phi){
  if(!p.remove.length)return
  const need=id=>{if(p.remove.includes('barrel.'+id))fault(phi,id,'Disconnected register drive')}
  for(const c of profiles){
    if(c.id===(p.late?'ordinary':'conditional'))continue
    for(const part of ['profile','stylus','winder','line','rack','spur0','spur1','spur2'])need(part+'.'+c.id)
  }
  for(const id of ['trayLink','clampLink','bailLink','gate','datumLine','shoeLine','differential','pitchSleeve'])need(id)
  for(const j of [0,1,2,3])need('gauge.'+j)
  if(p.gate!=null)need('signal.'+p.gate)
  for(const id of ['reference','search','gaugeReturn','selectedLine'])need(id)
  for(const name of ['origin','selected','zero'])need('reel.'+name)
  for(const id of ['datum','shoe'])for(const part of ['sun0','sun1','planet0','planet1','carrier','change'+Number(p.late)])
    need(id+'.'+part)
  need('distributor')
  if(p.pilot)need('pilot.'+p.pilot.source)
  if(p.entry){need('keyGauge');need('entryPin.'+(p.lane-1))}
}

// The retained field dogs have graduated lengths. At the 5 mm tray
// stop the end of a lowered dog stands in the corresponding gauge path.
export const zero=200,park=206,unit=1.25
export const nose=id=>zero+unit*(id<=4?id:4-id)
export const gaugeY=j=>56+30*j
export const branchNames=['Hold','Next','Alternate','Entry']
export function latchGate(p,field,phi,pilot={source:'service',travel:3*field}){
  if(!Number.isInteger(field)||field<0||field>3||!!p.entry!==(field===3))
    fault(phi,'gate','Invalid branch gate')
  const id=field===3?p.lane:p.word.drops[field]
  p.pilot=pilot
  p.gate=port(pilot.travel,phi)
  if(p.gate!==field)fault(phi,'pilot','Unseated distributor')
  p.to=id
}
export function transmission(p,phi,gear,bank){
  const late=bank===1,ready=p&&(!late||phi>=270)
  const valve=distributor(p,phi,late)
  const {field,dogs,engage}=valve
  if(ready&&phi>270&&p.to==null)fault(phi,'scale','No branch stop')
  if(ready&&p.to!=null&&p.to!==(field===3?p.lane:p.word.drops[field]))
    fault(phi,'scale','No selected successor stop')
  if(ready&&field==null&&phi>270)fault(phi,'gate','Branch dog not seated')
  const drive=p?(late?gear.late:gear.early):0
  if(drive&&(gear.back!==5||gear.depth!==4||engage!==1))fault(phi,'gate','Gauge advanced before selection')
  // Only the lowered tooth of each comb bank crosses the 1 mm
  // gauge. Its end face advances with the tray as it moves out.
  const stops=drive?[...p.word.drops.map(id=>nose(id)-5+gear.back),keyFace(p.keys,phi)]:[]
  const sweep=park-drive
  const gauges=Array.from({length:4},(_,i)=>drive?Math.max(sweep,stops[i]):park)
  // The stationary signals shift the sliding dogs 2 mm in X.
  // Only a dog overlapping the 179.3 mm gauge edge can stop the slide.
  let target=park,caught=-1
  for(let j=0;j<4;j++){
    if(180.5-dogs[j]>=179.3)continue
    if(caught!==-1)fault(phi,'gate','Two branch dogs engaged')
    target=gauges[j]
    caught=j
  }
  if(drive&&caught!==field)fault(phi,'gate','Missed gauge')
  if(!Number.isFinite(target))fault(phi,'gate','Missing selected dog')
  // Both pickup wires pay in from the same zero. A third sleeve on
  // the drive subtracts the 6 mm run-in from the datum wire.
  const reference=Math.max(zero,sweep)
  const ratio=late?1:3/8
  const gearing=differential(park-gauges[0],park-target,park-reference,Number(late))
  const [{travel:datum},{travel:pickup}]=gearing.stages
  const lock=!p?0:late?ramp(272.5,273,345,345.5)(phi):ramp(13,15,230,232)(phi)
  if(lock&&(drive!==36||gauges[0]!==stops[0]||target!==stops[field]))
    fault(phi,'scale','Locks ahead of gauge stops')
  return {valve,gearing,datum,pickup,dogs,lock,drive,field:field??-1,engage,gauges,target,reference,ratio}
}
