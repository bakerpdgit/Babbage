// [CONCEIVED] A sliding double-faced clutch drives one cam pack at a
// time. The common input pauses while the fork changes faces.
import {pilot} from './routing.js'
import {seating,packPhase,forkThrow as throwY,shuttleThrow,press} from './pack.js'
import {plunge} from './actuator.js'
import {MechanicalFault} from './fault.js'

const eps=1e-8
export const wire=.09
export const forkY=79.5
export const spring={
  follower:{free:23,installed:16.6,turns:12,gauge:.18,rate:.75},
  takeup:{free:37,installed:18,turns:22,gauge:.22,rate:.18}
}
// A pack stands still if anything between the crank and its shaft is missing,
// or if the keys have left the fork in the middle.
const turned=(remove,idle)=>!idle&&!(remove?.length&&['control.shaft','drive.input','drive.fork','drive.collar','route.pack'].some(id=>remove.includes(id)))
// `port` is where the shuttle goes, and `idle` tells that no pack is coupled.
export function power(shift,phi,port,remove,idle=false){
  const turning=turned(remove,idle),phase=turning?packPhase(phi):0
  const {fork,slide}=pilot(shift,port,turning?plunge(phi)/press:0)
  const lower=Math.abs(fork+throwY)<eps,upper=Math.abs(fork-throwY)<eps
  const branch=Object.keys(shuttleThrow).find(id=>Math.abs(slide-shuttleThrow[id])<eps)??null
  if(turning&&phi>=seating.home&&phi<=360-seating.home&&(lower===upper||lower!==shift||branch!==(port??null)))
    throw new MechanicalFault(phi,'cam packs','clutch faces','Conflicting drive selection','interlock')
  return {phase,fork,slide,branch,lower,upper}
}

// All bends have fixed centres. Return tension keeps the descending
// terminal in contact when the follower pays out line on the cam rise.
export function layout(cam,i){
  const high=cam.y+21,z=186-4*i,roof=319+4*i
  const ends={
    clutch:[[-22,96,151.35],[-22,151.35,78.5]],
    bolt:[[-6,77,142],[.4,142,77]],
    index:[[-35.12,78.25,146.831853]],
    gate:[[-97.8,97,263.5],[-97.8,263.5,49.05]],
    seat:[[-336,68,311]],
    blade:[[-332,86,311]],
    draw:[[-308.12,-8,296.5],[-308.12,296.5,-36]],
    clamp:[[-26,63,267],[-26,267,66.25]],
    bail:[[74,71.5,271],[69,271,71.5]],
    lock:[[77,67.5,270],[68,270,67.5],[68,267.5,67.5]]
  }[cam.id]
  const [x,depth]=ends[0]
  return path(cam.id,[[46,cam.y+4.4,125],[46,high,125],[46,high,z],
    [46,roof,z],[x,roof,z],[x,roof,depth],[x,ends[0][2],depth],...ends.slice(1)],1.35)
}
export function path(id,points,radius){
  const turns=[]
  for(let i=1;i<points.length-1;i++){
    const b=points[i]
    const direction=(a,d)=>d.map((v,j)=>Math.sign(v-a[j]))
    const u=direction(points[i-1],b),v=direction(b,points[i+1])
    if(Math.hypot(...u)!==1||Math.hypot(...v)!==1||u.some((d,j)=>d*v[j]))
      throw Error('Invalid sheave plane '+id)
    const r=id==='lock'&&i>=points.length-2?.72:radius
    const entry=b.map((x,j)=>x-u[j]*r),exit=b.map((x,j)=>x+v[j]*r)
    const centre=entry.map((x,j)=>x+v[j]*r)
    turns.push({entry,exit,centre,u,v,r,id:id+'.'+(i-1)})
  }
  const runs=Array.from({length:turns.length+1},(_,i)=>{
    const start=turns[i-1]?.exit??points[0],end=turns[i]?.entry??points.at(-1)
    const dir=turns[i]?.u??turns.at(-1).v
    const length=end.reduce((sum,x,j)=>sum+(x-start[j])*dir[j],0)
    if(length<=0)throw Error('Overlapping sheaves '+id+' '+i)
    return {start,end,dir,length}
  })
  return {id,turns,runs,length:runs.reduce((s,r)=>s+r.length,0)+turns.reduce((s,t)=>s+t.r*Math.PI/2,0)}
}

// What a missing part leaves of the stroke of a line. The follower pays the
// line out and the take-up draws it on. So a line which has lost its hold on
// the follower runs out to the end of its stroke and stays there. Without its
// take-up, or without the arm at the far end, it moves nothing.
export function delivered(route,lift,most,remove){
  const {id}=route,lost=ids=>ids.some(part=>remove.includes(part))
  if(lost(['tensioner.'+id,'control.link.'+id]))return 0
  if(lost(['control.follower.'+id,'spring.'+id,'cable.'+id,'adjuster.'+id,...route.turns.map(t=>'pulley.'+t.id)]))return most
  return lost(['control.cam.'+id])?0:lift
}

export function lineState(route,phi,lift,trim=0){
  const id=route.id
  const follower=spring.follower.installed-lift
  const takeup=spring.takeup.installed+lift-trim
  const check=(s,length,part)=>{
    if(length<=s.turns*s.gauge)
      throw new MechanicalFault(phi,part+'.'+id,'coil','Spring bound','collision')
    return (s.free-length)*s.rate
  }
  const tension=check(spring.takeup,takeup,'tensioner')
  const reaction=check(spring.follower,follower,'spring')-tension
  if(tension<=0||reaction<=0||route.runs[0].length<=lift)
    throw new MechanicalFault(phi,'cable.'+id,'knife','Lost preload or exhausted travel','interlock')
  // No slip. Resolve the rotation of the first sheave and recover the
  // transmitted stroke from the last one. The turns use pitch radii.
  const freeSpan=route.runs[0].length-lift
  let travel=route.runs[0].length-freeSpan
  for(const turn of route.turns){
    const rotation=travel/turn.r
    travel=rotation*turn.r
  }
  if(Math.abs(travel-lift)>eps)throw new MechanicalFault(phi,'cable.'+id,'sheave','Lost motion','interlock')
  // Seat exact dwell positions after subtracting millimetre-scale spans.
  return {follower,takeup,tension,reaction,travel:Math.round(travel*1e12)/1e12}
}
