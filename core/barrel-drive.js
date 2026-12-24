import {sequencing,selectorCuts} from './actuator.js'
import {yokeGap,tongueLap} from './pitch-lock.js'
// [CONCEIVED] The common crank turns the reader shaft and its returning
// rear shaft. A second flexible coupling continues that shaft in +X.
import {timingGear,transmission,profiles} from './decoder-power.js'
import {bankFrame,forkPose,proveDecoder} from './decoder.js'
import {crankAngle} from './steam.js'
import {turning} from './heads.js'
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
const lost=(p,...ids)=>!!p?.remove.length&&ids.some(id=>p.remove.includes('barrel.'+id))
// A follower without its disc or its knife stays down. Without its spring it
// stays up on the highest part of the disc which has passed it.
function follow(p,c,angle,phi){
  if(lost(p,'cam.'+c.name,'knife.'+c.name))return 0
  return lost(p,'spring.'+c.name)&&phi>=c.timing[1]?c.h:throwAt(c,angle)
}
const crosses=(p,id,part)=>!lost(p,part+'.'+id)

// Translation of each selected spacer closes the full 6 mm lost motion.
// In neutral even the highest knife stops 1 mm short of the crosshead.
export function barrelDrive(p,phi){
  if(p)proveDecoder(p,phi)
  const whole=!p?.remove.length,angle=whole||turning(p.remove,'barrel')?crankAngle(phi):0
  const gear=timingGear(p,phi,angle)
  const {bank,rails,select}=bankFrame(p,gear.depth)
  const lifts=whole?cams.map(c=>throwAt(c,angle)):cams.map(c=>follow(p,c,angle,phi))
  const yokes={},outputs={}
  for(let i=0;i<cams.length;i+=2){
    const {id,step}=cams[i]
    const out=rails.map((travel,k)=>travel===4&&!lost(p,'gate.'+cams[i+k].name)?lifts[i+k]:0)
    // A spacer which stays right out lets its follower pass. One which is
    // pinched by a raised follower cannot come out.
    if(select!==1&&bank>=0&&lifts[i+bank]&&(whole||select||lost(p,'spring.'+cams[i+bank].name)))jam(phi,'spacers','Spacer shifting under load')
    yokes[id]=crosses(p,id,'yoke')?out[0]+out[1]:0
    outputs[id]=lost(p,'cable.'+id,'receiver.'+id,...step===1?[]:['step.'+id])?0:step*yokes[id]
  }
  const cam=cams[6+Math.max(0,bank)]
  const [,on,off]=cam.timing
  const train=transmission(p,phi,gear,bank)
  const {pickup,locks}=train
  if(pickup<beamReach[0]||pickup>beamReach[1])jam(phi,'ratio lever','Pickup beyond the walking beam')
  const {radius,reach,tilt}=pose(p,outputs.fork,pickup)
  // The tongue stands in front of the yoke until both blades are home. A
  // short blade leaves the disc clear of the roller.
  if(outputs.clutch>yokeGap&&locks.tongue<tongueLap&&!lost(p,'tongue','tongueSpring'))jam(phi,'disc yoke','Disc yoke held by the lock tongue')
  if(outputs.fork&&phi>off&&!locks.strokes[bank])jam(phi,'ratio lever','Moving pickup on inclined beam')
  const pressed=outputs.clutch===1
  if(pressed&&phi<=off&&(outputs.bolt!==4||outputs.comb!==5||whole&&outputs.fork!==2))
    jam(phi,'disc','Contact before release or ratio setting')
  if(outputs.bolt>0&&outputs.comb!==5)jam(phi,'detent','Bolt against comb tongue')
  if(Math.abs(radius)>32)jam(phi,'roller','Roller beyond disc face')
  // A disc without the spring of its follower does not let go again.
  const clings=bank>=0&&lost(p,'spring.'+cam.name)
  const arc=Math.min(clings?Infinity:(off-on)*rad,Math.max(0,-angle-on*rad))
  const running=bank>=0&&phi>=on&&phi<=off
  if(whole&&running&&!pressed)jam(phi,'disc','Lost driving contact')
  // Once released the drag bearing holds the completed displacement
  // as the ratio fork centres and the detent re-enters the wheel.
  let driveRadius=radius
  if(p&&phi>off){
    const release=crankAngle(off)
    if(whole){
      if(throwAt(cam,release)!==1)jam(phi,'disc','Short driving arc')
      driveRadius=forkPose(cams[bank].step*throwAt(cams[bank],release),transmission(p,off,timingGear(p,off,release),bank).pickup).radius
    }else driveRadius=barrelDrive(p,off).hold
  }
  // The roller turns the drum only while the disc bears on it.
  if(!whole&&phi<=off&&(!pressed||lost(p,'plate','roller','spindle','crown','shaft')))driveRadius=0
  const transmitted=arc*driveRadius/rollerRadius/flatAngle
  // Remove roundoff at exact half-pitch and full-pitch readings.
  const half=Math.round(2*transmitted)/2
  const steps=Math.abs(half-transmitted)<1e-12?half:transmitted
  return {angle,bank,select,rails,gear,...train,reach,tilt,lifts,yokes,outputs,radius,pressed,steps,arc:cam.timing.slice(1,3),...!whole&&{hold:driveRadius}}
}
// The roller stays on the centre when any link between the scale and its fork
// is missing.
const pose=(p,fork,pickup)=>forkPose(lost(p,'trunnion','inputPin','pickup','beam','crosshead','forkBox')?0:fork,pickup)
