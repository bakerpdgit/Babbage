// [CONCEIVED] Single-turn overhead camshaft driven from the crank extension.
// The timing discs operate clutches and spring-loaded followers. A selected
// clutch winds until the carriage meets its row stop, then slips.
import {requireLink} from './control-train.js'
import {crankAngle} from './steam.js'
import {MechanicalFault} from './fault.js'

export const drumRadius=16/Math.PI
export const cuts={
  milldraw:[30,60,105,120],
  millreturn:[105,120,180,210],
  millsource:[30,60,180,210],
  bolt:[0,30,180,210],
  approach:[30,150,180,270],
  capture:[150,180,240,270],
  unclamp:[300,315,345,360],
  erase:[315,345,351,360],
  index:[0,4,86,90],
  scanHome:[270,274,326,330],
  read:[90,150,210,270],
  beamLock:[150,180,300,315],
  withdraw:[180,210,345,360],
  centre:[315,345,350,360],
  touch:[90,150,180,240],
  trip:[150,180,190,220],
  unlock:[270,285,315,355],
  retract:[285,300,315,355],
  park:[300,304,356,360],
  countUnlock:[210,225,285,330],
  countRetract:[225,240,285,330],
  countPark:[240,244,326,330]
}
const ease=(a,b,p)=>{
  const u=Math.min(1,Math.max(0,(p-a)/(b-a)))
  return u*u*(3-2*u)
}
export const baseRadius=9
const lift=1.5
const profiles=Object.fromEntries(Object.entries(cuts).map(([id,[a,b,c,d]])=>
  [id,Array.from({length:721},(_,i)=>baseRadius+lift*ease(a,b,i/2)*(1-ease(c,d,i/2)))]))
export const profile=(id,k)=>profiles[id][k]
export const angleOf=phi=>-crankAngle(phi)
export function throwAt(id,phi){
  const position=angleOf(phi)*360/Math.PI
  const k=Math.max(0,Math.min(719,Math.floor(position)))
  const a=profiles[id][k],b=profiles[id][k+1]
  if(a===b)return a-baseRadius
  const step=Math.PI/360,u=position-k
  const r=a*b*Math.sin(step)/(a*Math.sin(u*step)+b*Math.sin((1-u)*step))
  return Math.max(0,Math.min(lift,r-baseRadius))
}
function jam(phi,part,reason){
  throw new MechanicalFault(phi,'heads.'+part,'reader shaft',reason,'interlock')
}
export function needDrive(p,phi,...parts){
  if(!p.remove?.length)return
  requireLink(p.remove,phi,'shaft','bearing')
  for(const id of ['takeoff','shaft','bearings',...parts])
    if(p.remove.includes('heads.'+id))jam(phi,id,'Head drive disconnected')
}
function follow(p,phi,id){
  if(p.remove?.length)needDrive(p,phi,'cam.'+id,'knife.'+id,'spring.'+id)
  const d=throwAt(id,phi)/lift
  return d<1e-9?0:d>1-1e-9?1:d
}
// The dogs engage only on the high dwell. A 40:1 take-up and a
// 64:1 rewind turn a 32 mm circumference drum from the common shaft.
function capacity(p,phi,id){
  const [,inAt,outAt]=cuts[id]
  const high=follow(p,phi,id)
  if(phi<inAt)return 0
  if(phi<=outAt&&high!==1)jam(phi,id,'Index clutch out of phase')
  return (angleOf(Math.min(phi,outAt))-angleOf(inAt))*(id==='index'?40:64)*drumRadius
}
function move(from,to,limit){
  const delta=to-from
  return Math.abs(delta)<=limit+1e-9?to:from+Math.sign(delta)*limit
}
function wind(p,phi,id,home,from,stop,forward,back){
  if(p.remove?.length)needDrive(p,phi,'drum.'+id,'cord.'+id,'detent.'+id)
  const pick=move(from,stop,forward)
  if(phi>=90&&pick!==stop)jam(phi,id,'Unseated row dog')
  const y=move(pick,home,back)
  return {id,y,home,stop,rotation:(y-home)/drumRadius}
}
export function scanDrive(p,phi,home){
  if(p.remove?.length)needDrive(p,phi,'scan','bail.left','bail.right','pin','brake','centering')
  const forward=capacity(p,phi,'index')
  const finished=p.exit!==undefined&&(p.exit!==0||p.place===0||p.last)
  const back=finished?capacity(p,phi,'scanHome'):0
  const drums=p.target.map((stop,i)=>{
    const last=p.prior[i]
    for(const v of [stop,last])if(v!==home&&(!Number.isInteger((v-21.5)/16)||v<21.5||v>261.5))
      jam(phi,'scan.'+i,'Row between detents')
    return wind(p,phi,'scan'+i,home,last,stop,forward,back)
  })
  const press=3*follow(p,phi,'read')
  const clamp=follow(p,phi,'beamLock'),pin=follow(p,phi,'withdraw')
  if(press&&drums.some(d=>d.y!==d.stop))jam(phi,'scan','Traversing with engaged plunger')
  return {drums,press,clamp,pin,centre:follow(p,phi,'centre'),finished}
}
export function counterDrive(p,phi,kind,home){
  const axis=p.axis,sense=kind==='sense',count=kind==='count'
  if(p.remove?.length)needDrive(p,phi,'carrier.'+axis,'rod.'+axis+'.0','rod.'+axis+'.1','pawl.'+axis)
  const stop=22.8+16*p.row
  const releaseHere=sense&&(p.blocked||p.divisor)
  const forward=sense?capacity(p,phi,'index'):0
  const back=releaseHere?capacity(p,phi,'park'):count?capacity(p,phi,'countPark'):0
  const drum=wind(p,phi,axis,home,sense?home:stop,stop,forward,back)
  const press=sense?follow(p,phi,'touch'):0
  const shutter=sense?follow(p,phi,'trip'):0
  const release=releaseHere?follow(p,Math.min(phi,285),'unlock'):
    count?follow(p,Math.min(phi,225),'countUnlock'):0
  const clear=releaseHere?follow(p,Math.min(phi,300),'retract'):
    count?follow(p,Math.min(phi,240),'countRetract'):0
  const clamp=(p.seated?1:shutter)*(1-release)
  if((press||clamp)&&drum.y!==stop||clear&&clamp)
    jam(phi,axis,'Counter release out of sequence')
  return {drum,press,shutter,clamp,release,clear}
}
