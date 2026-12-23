import {sequencing} from './actuator.js'
// [CONCEIVED] The common crank turns the reader shaft and its returning
// rear shaft. A second flexible coupling continues that shaft in +X.
import {timingGear,transmission,provePower} from './decoder-power.js'
import {bankFrame,forkPose,proveDecoder} from './decoder.js'
import {crankAngle} from './steam.js'
import {needDrive} from './heads.js'
import {rise} from './control-train.js'
import {MechanicalFault} from './fault.js'

export const base=25, rollerRadius=4, flatAngle=Math.PI/16
const rad=Math.PI/180
// Rise, start and end of high dwell, end of return. Disc pairs share
// a crosshead. Leave base-circle time to put in and remove the spacers.
export const tracks=[
  ['fork',40,2,[15,54,186,230],[278,282,321,345]],
  ['comb',58,5,[5,30,210,255],[210,240,345,355]],
  ['bolt',76,4,[30,60,180,210],[240,270,330,345]],
  ['clutch',94,1,[60,72,168,180],[272,282,318,328]]
]
function cut(h,[a,b,c,d]){
  return Float64Array.from({length:721},(_,i)=>base+h*rise(i/2,a,b)*(1-rise(i/2,c,d)))
}
export const cams=tracks.flatMap(([id,x,h,early,late])=>[early,late].map((timing,k)=>({
  id,name:id+(k?'.late':'.early'),x:x+(k?3:-3),h,late:!!k,timing,radii:cut(h,timing)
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
  if(a===b)return a-base
  const k=Math.PI/360,v=u-i
  const h=a*b*Math.sin(k)/(b*Math.sin((1-v)*k)+a*Math.sin(v*k))-base
  return h<1e-9?0:h>cam.h-1e-9?cam.h:h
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
    for(const part of ['yoke','cable','receiver'])need(part+'.'+c.id)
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
  const outputs={}
  for(let i=0;i<cams.length;i+=2){
    const out=rails.map((travel,k)=>travel===4?lifts[i+k]:0)
    if(select!==1&&bank>=0&&lifts[i+bank])jam(phi,'selector','Spacer shifting under load')
    outputs[cams[i].id]=out[0]+out[1]
  }
  const cam=cams[6+Math.max(0,bank)]
  const [,on,off]=cam.timing
  const train=transmission(p,phi,gear,bank)
  const {pickup,lock}=train
  const {radius,reach,tilt}=forkPose(outputs.fork,pickup)
  if(outputs.fork&&lock!==1)jam(phi,'pickup','Moving pickup on inclined beam')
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
    driveRadius=forkPose(throwAt(cams[bank],release),transmission(p,off,timingGear(p,off),bank).pickup).radius
  }
  const transmitted=arc*driveRadius/rollerRadius/flatAngle
  // Remove roundoff at exact half-pitch and full-pitch readings.
  const half=Math.round(2*transmitted)/2
  const steps=Math.abs(half-transmitted)<1e-12?half:transmitted
  return {angle,bank,select,rails,gear,...train,reach,tilt,lifts,outputs,radius,pressed,steps}
}
