// [CONCEIVED] A retained follower for each Mill pilot. The fork reads
// three 3 mm detents. Each detent aligns one pushrod under the bail.
import {MechanicalFault} from './fault.js'
import {scanComplete,opposition} from './routing.js'
import {checkDecision,socketFor} from './outputs.js'
import {detector} from './counter.js'
import {station,shiftFrame} from './decade.js'
import {scanDrive} from './heads.js'
import {comb} from './comparator.js'
import {keyTravel} from './operation.js'
import {pulse,sequencing} from './actuator.js'

export const pilots=['sign','order','counter','decade','width','guard','minus','entry','advance']
function fault(phi,id,why){
  throw new MechanicalFault(phi,'barrel.'+id,'decision linkage',why,'interlock')
}
const lost=(p,...ids)=>!!p?.remove.length&&ids.some(id=>p.remove.includes('barrel.'+id))
export function millPilot(s,p){
  const id=p.word.drops[0],r=s.reading,b=s.probe
  const pilot=(source,travel)=>({source,travel,stroke:.75+travel/4})
  switch(id){
    case 1:case 2:
      return pilot('sign',opposition(r,270)?6:3)
    case 5:case 12:case 19:case 28:{
      const y=scanDrive(b,270,comb.home).drums[b.a.bank].y
      if(id===12){
        const last=b.a.bank===3&&y===229.5
        if(last!==b.last)fault(270,'width','Missed width limit')
        return pilot('width',last?3:0)
      }
      if(!b.order)fault(270,'order','No comparison under the pilot')
      const complete=b.order.notch!==0||y===21.5&&b.a.bank!==3
      if(scanComplete(b)!==complete)fault(270,'order','Scan end disagreement')
      return pilot('order',!complete?0:id!==5&&b.order.travel<-.2?6:3)
    }
    case 8:case 15:{
      const c=s.counter,u=c.held?.[0],blocked=u<detector.overrun/2
      if(c.axis!=='J'||!Number.isFinite(u)||blocked!==c.blocked)
        fault(270,'counter','Missed counter slide')
      return pilot('counter',blocked?(id===15?0:6):3)
    }
    case 11:case 18:case 22:{
      const y=id===22?s.lift:shiftFrame(s,270).lift
      if(!p.remove.length&&station(y,270)!==(id===22?s.offset:s.shift))fault(270,'decade','Decade stop disagreement')
      return pilot('decade',y===0?6:3)
    }
    case 14:case 24:case 26:{
      checkDecision(r,270)
      const socket=socketFor(r,s.choice,s.swap,270)
      if(socket!==r.socket)fault(270,'trip','Lost output latch')
      return pilot(id===26?'minus':'guard',socket?6:3)
    }
    default:fault(270,'branch latch','Unknown branch lever')
  }
}

// Resting pins clear the fourth gauge by 2 mm. A single lowered pin
// projects into its path. A partly inserted key cannot set the stop.
export function keyFace(keys,phi,faulty=false){
  let face=faulty?-Infinity:0
  if(keys?.length!==4)fault(phi,'entry key','Missing entry pins')
  for(let k=0;k<4;k++){
    if(keys[k]===0)continue
    if(keys[k]!==keyTravel||face&&!faulty)fault(phi,'entry key','Unseated key pickup')
    face=201.25+k*1.25
  }
  if(!face)fault(phi,'entry key','No entry pickup')
  return face
}
export function port(travel,phi){
  const j=Math.round(travel/3)
  if(!(j>=0&&j<4&&Math.abs(3*j-travel)<1e-8))fault(phi,'pilot bar','Selector between outlets')
  return j
}
export function distributor(p,phi,late,power){
  const ready=p&&(!late||phi>=270)
  const input=ready?p.pilot:null
  if(ready&&phi>270&&!input)fault(phi,'pilot bar','No branch stop at retained decision')
  const source=input?pilots.indexOf(input.source):-1
  const field=input?port(input.travel,phi):-1
  if(input&&(source<0||p.gate!==field))fault(phi,'pilot bar','Slipped successor stop')
  // The pilot moves a roller along a slotted arm during the dwell.
  // Zero radius parks an unused roller at the fulcrum. One millimetre
  // below it a common rod tips the whole row of levers.
  const seat=input?pulse(phi,sequencing[Number(late)].signal):0
  // The caught pilot passes a detent at 0.75 mm intervals. The
  // small end of each 8:1 amplifier is connected to that cable.
  if(input&&!Number.isFinite(input.stroke))fault(phi,'pilot bar','Missing pilot stroke')
  const cut=input&&lost(p,...['pilot','socket','rocker','slider'].map(k=>k+'.'+input.source))
  const signal=input&&!cut?input.stroke*seat:0
  const arm=-Math.atan2(signal,3)
  const out=-24*Math.tan(arm)
  const radius=Math.abs(out-Math.round(out))<1e-10?Math.round(out):out
  if(power.press&&seat!==1)fault(phi,'pilot bar','Changing pilot under load')
  const reach=power.press===.5?radius/2:-radius*Math.tan(power.rock)
  const plungers=pilots.map((_,i)=>i===source?reach:0)
  const travel=Math.max(...plungers)-3
  const engage=power.lift/2
  // An outlet without its spring stays down in the path of its gauge.
  const dogs=[0,1,2,3].map(j=>lost(p,'signal.'+j,'gate')?0:lost(p,'outletReturn.'+j)?2:
    Math.abs(3*j-travel)<.8&&!lost(p,'distributor')?power.lift:0)
  if(!p?.remove.length&&engage&&port(travel,phi)!==field)fault(phi,'pilot bar','Bail before selection')
  return {field,source,engage,travel,dogs,plungers,radius,signal,arm,power}
}
