import {sequencing,selectorCuts} from './actuator.js'
import {yokeGap,tongueLap} from './pitch-lock.js'
// [CONCEIVED] The common crank turns the reader shaft and its returning
// rear shaft. A second flexible coupling continues that shaft in +X.
import {timingGear,transmission,provePower,profiles} from './decoder-power.js'
import {bankFrame,forkPose,proveDecoder} from './decoder.js'
import {crankAngle} from './steam.js'
import {needDrive} from './heads.js'
import {rise} from './control-train.js'
import {MechanicalFault} from './fault.js'

// Slot ends on the walking beam, as travel of the pickup from its trunnion.
export const beamReach=[-15.5,29]
export const base=25, rollerRadius=4, flatAngle=Math.PI/16
const rad=Math.PI/180
// Rise, start and end of high dwell, end of return. Disc pairs share
// a crosshead. Leave base-circle time to put in and remove the spacers.
// The last figure is the step-up lever between the crosshead and its line.
// It cuts the steep late fork and comb flanks to a third of their lift.
export const tracks=[
  ['fork',40,2,[15,54,186,230],[278,282,321,345],3],
  ['comb',58,5,[5,30,210,255],[210,240,345,355],3],
  // The control cables of the Mill pass between X = 68 and 77.
  ['bolt',81.5,4,[30,60,180,210],[240,270,330,345],1],
  ['clutch',94,1,[60,72,168,180],[272,282,318,328],1]
]
function cut(h,[a,b,c,d]){
  return Float64Array.from({length:721},(_,i)=>base+h*rise(i/2,a,b)*(1-rise(i/2,c,d)))
}
export const cams=tracks.flatMap(([id,x,h,early,late,step])=>[early,late].map((timing,k)=>({
  id,name:id+(k?'.late':'.early'),x:x+(k?3:-3),h:h/step,step,late:!!k,timing,radii:cut(h/step,timing)
})))
export const driveStops=[false,true].map(late=>[...new Set([
  5,...Object.values(sequencing[Number(late)]).flat().filter(a=>a>0),355,356,356.75,357,357.125,357.5,359,359.375,360,...cams.filter(c=>c.late===late).flatMap(c=>c.timing)
])].sort((a,b)=>a-b))
function jam(phi,id,why){
  throw new MechanicalFault(phi,'barrel.'+id,'barrel drive',why,'interlock')
}
// The knife lies on the +Z ray. Intersect the two adjacent cut vertices
// with the ray, retaining circular arcs on exact dwells.
export function throwAt(cam,angle){
  const u=Math.max(0,Math.min(720,-angle*360/Math.PI))
  const i=Math.min(719,Math.floor(u)),a=cam.radii[i],b=cam.radii[i+1]
  const k=Math.PI/360,v=u-i
  const h=(a===b?a:a*b*Math.sin(k)/(b*Math.sin((1-v)*k)+a*Math.sin(v*k)))-base
  return h<1e-9?0:h>cam.h-1e-9?cam.h:h
}
// The cut vertices on either side of every follower on this shaft, at this
// angle and at the end of the driving arc, which sets the completed index.
const discs=[...cams.map(c=>c.radii),...profiles.map(c=>c.cut),...selectorCuts.map(c=>c.cut)]
export function sampleCuts(late,phi){
  const [,,off]=cams[6+Number(late)].timing
  const at=[],radii=[]
  for(const cut of discs)for(const angle of phi>off?[phi,off]:[phi]){
    const k=Math.min(cut.length-2,Math.floor(angle*(cut.length-1)/360+1e-9))
    // The neighbour below also covers rounding at an exact vertex.
    for(const i of [Math.max(0,k-1),k,k+1]){at.push(i);radii.push(cut[i])}
  }
  return {at:Uint16Array.from(at),radii:Float64Array.from(radii),each:at.length/discs.length}
}
export function cutsUnchanged({at,radii,each}){
  for(let i=0;i<at.length;i++)if(discs[Math.floor(i/each)][at[i]]!==radii[i])return false
  return true
}
export function checkLinks(p,phi){
  if(!p.remove.length)return
  needDrive(p,phi)
  for(const id of ['flex','shaft','journals'])if(p.remove.includes('rear.'+id))
    throw new MechanicalFault(phi,'rear.'+id,'barrel takeoff','Rear drive disconnected','interlock')
  const need=id=>{if(p.remove.includes('barrel.'+id))jam(phi,id,'Interrupted transmission')}
  for(const id of ['takeoff','journals','camshaft','selector','plate','roller','spline','spindle','crown','brake','forkBox'])
    need(id)
  for(const c of cams)if(c.late===p.late){
    for(const part of ['cam','knife','gate','spring'])need(part+'.'+c.name)
    for(const part of ['yoke','cable','receiver',...(c.step>1?['step']:[])])need(part+'.'+c.id)
  }
}

// Translation of each selected spacer closes the full 6 mm lost motion.
// In neutral even the highest knife stops 1 mm short of the crosshead.
export function barrelDrive(p,phi){
  if(p){
    checkLinks(p,phi)
    proveDecoder(p,phi)
    provePower(p,phi)
  }
  const angle=crankAngle(phi)
  const gear=timingGear(p,phi)
  const {bank,rails,select}=bankFrame(p,gear.depth)
  const lifts=cams.map(c=>throwAt(c,angle))
  const yokes={},outputs={}
  for(let i=0;i<cams.length;i+=2){
    const out=rails.map((travel,k)=>travel===4?lifts[i+k]:0)
    if(select!==1&&bank>=0&&lifts[i+bank])jam(phi,'selector','Spacer shifting under load')
    const {id,step}=cams[i]
    yokes[id]=out[0]+out[1]
    outputs[id]=step*yokes[id]
  }
  const cam=cams[6+Math.max(0,bank)]
  const [,on,off]=cam.timing
  const train=transmission(p,phi,gear,bank)
  const {pickup,locks}=train
  if(pickup<beamReach[0]||pickup>beamReach[1])jam(phi,'beam','Pickup beyond the walking beam')
  const {radius,reach,tilt}=forkPose(outputs.fork,pickup)
  // The tongue stands in front of the yoke until both blades are home. A
  // short blade leaves the disc clear of the roller.
  if(outputs.clutch>yokeGap&&locks.tongue<tongueLap)jam(phi,'tongue','Disc yoke held by the lock tongue')
  if(outputs.fork&&phi>off&&!locks.strokes[bank])jam(phi,'pickup','Moving pickup on inclined beam')
  const pressed=outputs.clutch===1
  if(pressed&&(outputs.bolt!==4||outputs.comb!==5||outputs.fork!==2))
    jam(phi,'clutch','Contact before release or ratio setting')
  if(outputs.bolt>0&&outputs.comb!==5)jam(phi,'keeper','Bolt against comb tongue')
  if(Math.abs(radius)>32)jam(phi,'fork','Roller beyond disc face')
  const arc=Math.min((off-on)*rad,Math.max(0,-angle-on*rad))
  const running=bank>=0&&phi>=on&&phi<=off
  if(running&&!pressed)jam(phi,'clutch','Lost driving contact')
  // Once released the drag bearing holds the completed displacement
  // as the ratio fork centres and the detent re-enters the wheel.
  let driveRadius=radius
  if(p&&phi>off){
    const release=crankAngle(off)
    if(throwAt(cam,release)!==1)jam(phi,'clutch','Short driving arc')
    driveRadius=forkPose(cams[bank].step*throwAt(cams[bank],release),transmission(p,off,timingGear(p,off),bank).pickup).radius
  }
  const transmitted=arc*driveRadius/rollerRadius/flatAngle
  // Remove roundoff at exact half-pitch and full-pitch readings.
  const half=Math.round(2*transmitted)/2
  const steps=Math.abs(half-transmitted)<1e-12?half:transmitted
  return {angle,bank,select,rails,gear,...train,reach,tilt,lifts,yokes,outputs,radius,pressed,steps}
}
