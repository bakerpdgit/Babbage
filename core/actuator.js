// [CONCEIVED] Auxiliary profiles at the gaps on the register shaft.
// Each pair drives one common crosshead through bank-operated spacers.
import {rise} from './control-train.js'
import {MechanicalFault} from './fault.js'

// How far the fence of the address stands down, in mm. It rests on the bars for
// the first 2 mm. The last 2 mm press the command rails, with .1 mm of play.
export const ramp=(a,b,c,d)=>u=>rise(u,a,b)*(1-rise(u,c,d))
export const fence=u=>2+2*ramp(0,5,355,356)(u)-2*ramp(356,356.75,359.375,360)(u)
export const plunge=phi=>Math.max(0,fence(phi)-2.1)

export const sequencing=[
  {signal:[0,5,252.5,257.5],press:[5,6.5,251,252.5],tap:[6.5,7.5,250,251],search:[7.5,13,232,250],lock:[13,15,230,232]},
  {signal:[270,271.5,353.5,355],press:[271.5,273,352,353.5],tap:[273,274,350.5,352],search:[274,277.5,345.5,350.5],lock:[277.5,278,345,345.5]}
]
export const pulse=(phi,[a,b,c,d])=>rise(phi,a,b)*(1-rise(phi,c,d))
export const takeoff=phi=>rise(phi,270,sequencing[1].signal[1])
// Follower lift, lane, bank spacing and disc width in mm. The two lock
// discs are narrow. Each drives the blades of its own scale.
const cuts=[['press',.5,0,6,2],['tap',.25,12,6,2],['lock',.07,23.2,2.2,.9]]
export const selectorCuts=cuts.flatMap(([kind,h,x,step,w])=>sequencing.map((seq,bank)=>{
  const count=5760,own=kind==='lock'
  return {id:kind+bank,head:own?kind+bank:kind,x:x+step*bank,w,h,bank,count,kind,
    cut:Float64Array.from({length:count+1},(_,i)=>24+h*pulse(i/16,seq[kind]))}
}))
function jam(phi,id,message){
  throw new MechanicalFault(phi,'barrel.'+id,'selector power',message,'interlock')
}
const lost=(p,...ids)=>!!p?.remove.length&&ids.some(id=>p.remove.includes('barrel.'+id))
// What reaches the pilots from a pair of discs. Without its spring the
// crosshead stays up.
function reaches(p,kind,bank,phi,v,most){
  if(!lost(p,...['cam','knife','spacer'].map(k=>kind+bank+'.'+k),kind+'.crosshead',kind+'.cable'))
    return lost(p,kind+'.return')&&phi>=sequencing[bank][kind][1]?most:v
  return 0
}

// The two bank rods pull opposite ends of one push-pull line.
// Two slots on a common beam reduce ±4 mm to ±0.3 mm. A sun is
// driven only when the sleeve face actually meets a change wheel.
export function clutchFrame(rails,phi,p){
  if(rails[0]&&rails[1])jam(phi,'pitch clutch','Opposed bank pulls')
  const broken=lost(p,'clutchBeam','clutchYoke','pitchSleeve','forkRing.0','forkRing.1','forkRing.2','forkRing.3')
  const pull=broken?0:(lost(p,'bankPull.1')?0:rails[1])-(lost(p,'bankPull.0')?0:rails[0]),angle=Math.atan2(pull,40)
  const shift=3*Math.tan(angle)
  const gaps=[.3+shift,.3-shift]
  if(Math.min(...gaps)<-1e-9)jam(phi,'pitch clutch','Sleeve overtravel')
  const seat=gaps.findIndex(g=>Math.abs(g)<1e-10)
  return {angle,shift,pull,seat}
}

export function actuation(phi,gear,bank,p){
  const rails=[0,1].map(i=>i===bank&&!lost(p,'bank.'+i)?2*Math.max(0,gear.depth-2):0)
  const clutch=clutchFrame(rails,phi,p)
  const lifts=gear.auxiliary
  const cross=lifts.map((v,i)=>{
    const travel=rails[i%2]
    if(v&&travel&&travel!==4)jam(phi,'spacers','Loaded selector spacer')
    return travel===4?v:0
  })
  let press=cross[0]+cross[1],tap=cross[2]+cross[3]
  const locks=cross.slice(4)
  if(p?.remove.length&&bank>=0&&rails[bank]===4){
    press=lost(p,'hinge')?0:reaches(p,'press',bank,phi,press,.5)
    tap=reaches(p,'tap',bank,phi,tap,.25)
  }
  if(press<0||press>.5||tap<0||tap>.25)jam(phi,'tappets','Selector cam overtravel')
  if(tap&&press!==.5)jam(phi,'tappets','Tappet descending before fence seat')
  const rock=-Math.atan2(press,1),pitch=Math.atan2(tap,1.5)
  const lift=lost(p,'tappet')?0:12*Math.tan(pitch)
  if((press||tap||locks.some(Boolean))&&clutch.seat!==bank)jam(phi,'pitch clutch','Unseated pitch clutch')
  return {clutch,cross,press,tap,locks,rock,pitch,lift}
}
