// [CONCEIVED] Single-turn overhead camshaft driven from the crank extension.
// The timing discs operate clutches and spring-loaded followers. A selected
// clutch winds until the carriage meets its row stop, then slips.
import {requireLink} from './control-train.js'
import {crankAngle} from './steam.js'
import {MechanicalFault} from './fault.js'
import {carried,coupled,dropped} from './spacers.js'

export const drumRadius=16/Math.PI
export const cuts={
  milldraw:[30,60,105,120],
  millreturn:[105,120,180,210],
  millsource:[30,60,180,210],
  bolt:[0,30,180,210],
  approach:[30,150,180,270],
  capture:[150,180,240,270],
  unclamp:[285,300,315,330],
  erase:[300,315,320,335],
  index:[29,37,86,94],
  scanHome:[262,270,318,326],
  read:[90,150,210,270],
  beamLock:[150,180,275,290],
  withdraw:[180,210,306,330],
  centre:[290,306,322,338],
  touch:[90,150,180,240],
  trip:[150,180,190,220],
  unlock:[270,285,315,340],
  retract:[285,300,315,340],
  park:[293,300,336,343],
  countUnlock:[210,225,285,330],
  countRetract:[225,240,285,330],
  countPark:[236,244,326,334]
}
const ease=(a,b,p)=>{
  const u=Math.min(1,Math.max(0,(p-a)/(b-a)))
  return u*u*(3-2*u)
}
export const baseRadius=9
// The clutches of the drums must close within a few degrees, so their discs
// have a low lift and slotted levers in the case. No flank passes 31 degrees.
const low=['index','scanHome','park','countPark'],rear=['bolt','approach','capture']
export const lifts=id=>low.includes(id)?.4:rear.includes(id)?1.5:1
const profiles=Object.fromEntries(Object.entries(cuts).map(([id,[a,b,c,d]])=>
  [id,Array.from({length:721},(_,i)=>baseRadius+lifts(id)*ease(a,b,i/2)*(1-ease(c,d,i/2)))]))
export const profile=(id,k)=>profiles[id][k]
export const angleOf=phi=>-crankAngle(phi)
export function throwAt(id,phi){
  const position=angleOf(phi)*360/Math.PI
  const k=Math.max(0,Math.min(719,Math.floor(position)))
  const a=profiles[id][k],b=profiles[id][k+1]
  if(a===b)return a-baseRadius
  const step=Math.PI/360,u=position-k
  const r=a*b*Math.sin(step)/(a*Math.sin(u*step)+b*Math.sin((1-u)*step))
  return Math.max(0,Math.min(lifts(id),r-baseRadius))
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
// The dogs engage only on the high dwell. Gears of 64:1, or 80:1 where the
// J head goes home, turn a 32 mm circumference drum from the common shaft.
// A clutch whose plunger has lost its spring never lets go.
const ratio=id=>id==='park'?80:64
function capacity(p,phi,id,law){
  if(dropped(p,id))return angleOf(phi)*ratio(law)*drumRadius
  const [,inAt,outAt]=cuts[law]
  if(!coupled(p,id)||phi<inAt)return 0
  if(phi<=outAt&&carried(p,id,phi)!==1)jam(phi,law,'Index clutch out of phase')
  return (angleOf(Math.min(phi,outAt))-angleOf(inAt))*ratio(law)*drumRadius
}
function move(from,to,limit){
  const delta=to-from
  return Math.abs(delta)<=limit+1e-9?to:from+Math.sign(delta)*limit
}
function wind(p,phi,id,home,from,stop,forward,back,[ahead,behind]){
  if(p.remove?.length)needDrive(p,phi,'drum.'+id,'cord.'+id,'detent.'+id)
  if(dropped(p,ahead)&&back>0||behind&&dropped(p,behind)&&stop!==home)jam(phi,id,'Drum wound both ways')
  const pick=move(from,stop,forward)
  if(phi>=90&&pick!==stop)jam(phi,id,'Unseated row dog')
  const y=move(pick,home,back)
  return {id,y,home,stop,rotation:(y-home)/drumRadius}
}
export function scanDrive(p,phi,home){
  if(p.remove?.length)needDrive(p,phi,'scan','bail.left','bail.right','pin','brake','centering')
  const finished=p.exit!==undefined&&(p.exit!==0||p.last)
  const drums=p.target.map((stop,i)=>{
    const last=p.prior[i]
    for(const v of [stop,last])if(v!==home&&(!Number.isInteger((v-21.5)/16)||v<21.5||v>261.5))
      jam(phi,'scan.'+i,'Row between detents')
    return wind(p,phi,'scan'+i,home,last,stop,capacity(p,phi,'index.'+i,'index'),capacity(p,phi,'home.'+i,'scanHome'),['index.'+i,'home.'+i])
  })
  // Each bail of the feelers has a cam of its own.
  const [left,right]=['left','right'].map(k=>3*carried(p,'read.'+k,phi)),press=Math.max(left,right)
  const clamp=carried(p,'beamLock',phi),pin=carried(p,'withdraw',phi)
  if(press&&drums.some(d=>d.y!==d.stop))jam(phi,'scan','Traversing with engaged plunger')
  // Once the beam has been centred, the pin and the spent feelers keep it so.
  const centre=phi>=cuts.centre[1]&&coupled(p,'centre')?1:carried(p,'centre',phi)
  return {drums,press,left,right,clamp,pin,centre,finished}
}
export function counterDrive(p,phi,kind,home){
  const axis=p.axis,sense=kind==='sense',count=kind==='count'
  if(p.remove?.length)needDrive(p,phi,'carrier.'+axis,'rod.'+axis+'.0','rod.'+axis+'.1','pawl.'+axis)
  const stop=22.8+16*p.row
  const releaseHere=sense&&(p.blocked||p.divisor)
  // A full quotient stops the engine, so only J is ever sent home untested.
  const own=k=>axis+'.'+k,J=axis==='J',by=(k,stop)=>carried(p,own(k),Math.min(phi,stop))
  const forward=sense||dropped(p,own('index'))?capacity(p,phi,own('index'),'index'):0
  const back=sense&&J?capacity(p,phi,'J.park','park'):count?capacity(p,phi,own('countPark'),'countPark'):0
  const drum=wind(p,phi,axis,home,sense?home:stop,stop,forward,back,[own('index'),sense?J&&'J.park':count&&own('countPark')])
  const touch=[0,1].map(i=>sense?carried(p,own('touch.'+i),phi):0),press=Math.max(...touch)
  const shutter=sense?carried(p,own('trip'),phi):0
  const release=sense?J?by('unlock',285):0:count?by('countUnlock',225):0
  const clear=sense?J?by('retract',300):0:count?by('countRetract',240):0
  const clamp=(p.seated?1:shutter)*(1-release)
  if((press||clamp)&&drum.y!==stop||clear&&clamp)
    jam(phi,axis,'Counter release out of sequence')
  return {drum,press,touch,shutter,clamp,release,clear}
}
