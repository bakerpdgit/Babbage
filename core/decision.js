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
import {rise} from './control-train.js'

export const pilots=['sign','order','counter','decade','width','guard','minus','entry','advance','service']
function fault(phi,id,why){
  throw new MechanicalFault(phi,'barrel.'+id,'decision linkage',why,'interlock')
}
export function millPilot(s,p){
  const id=p.word.drops[0],r=s.reading,b=s.probe
  const pilot=(source,travel)=>({source,travel})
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
      if(station(y,270)!==(id===22?s.offset:s.shift))fault(270,'decade','Decade stop disagreement')
      return pilot('decade',y===0?6:3)
    }
    case 14:case 24:case 26:{
      checkDecision(r,270)
      const socket=socketFor(r,s.choice,s.swap,270)
      if(socket!==r.socket)fault(270,'trip','Lost output latch')
      return pilot(id===26?'minus':'guard',socket?6:3)
    }
    default:fault(270,'branch','Unknown branch lever')
  }
}

// Resting pins clear the fourth gauge by 2 mm. A single lowered pin
// projects into its path. A partly inserted key cannot set the stop.
export function keyFace(keys,phi){
  let face=0
  if(keys?.length!==4)fault(phi,'keyGauge','Missing entry pins')
  for(let k=0;k<4;k++){
    if(keys[k]===0)continue
    if(keys[k]!==keyTravel||face)fault(phi,'keyGauge','Unseated key pickup')
    face=201.25+k*1.25
  }
  if(!face)fault(phi,'keyGauge','No entry pickup')
  return face
}
export function port(travel,phi){
  const j=Math.round(travel/3)
  if(!(j>=0&&j<4&&Math.abs(3*j-travel)<1e-8))fault(phi,'pilot','Selector between outlets')
  return j
}
export function distributor(p,phi,late){
  const start=late?270:5,seat=late?270.1875:5.125,release=late?354.5:250,end=late?354.875:250.75
  const ready=p&&(!late||phi>=start)
  const input=ready?p.pilot:null
  if(ready&&phi>start&&!input)fault(phi,'pilot','No branch stop at retained decision')
  const engage=input?rise(phi,seat,late?270.375:5.5)*(1-rise(phi,release,end)):0
  const stroke=input?rise(phi,late?270.0625:start,seat)*(1-rise(phi,end,late?355:251)):0
  // A spring returns the crossbar 3 mm beyond Hold. Only the
  // projecting pushrod can move it, even for the zero (Hold) route.
  const source=input?pilots.indexOf(input.source):-1
  const plungers=pilots.map((_,i)=>i===source?(3+input.travel)*stroke:0)
  const travel=Math.max(...plungers)-3
  const field=input?port(input.travel,phi):-1
  if(input&&(source<0||p.gate!==field))fault(phi,'pilot','Slipped successor stop')
  const dogs=[0,1,2,3].map(j=>Math.abs(3*j-travel)<.8?2*engage:0)
  if(engage&&port(travel,phi)!==field)fault(phi,'pilot','Bail before selection')
  return {field,source,engage,travel,dogs,plungers}
}
