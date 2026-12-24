// [CONCEIVED] A differential slide and a three-position comparator dog
// pilot the interposers on the reader shaft. Lengths in installed mm.
import {MechanicalFault} from './fault.js'
import {carried,dropped} from './spacers.js'
import {comb,verdict} from './comparator.js'
import {rise} from './control-train.js'
import {forkThrow,shuttleThrow} from './pack.js'
import {differential} from './outputs.js'

function jam(phi,id,why){
  throw new MechanicalFault(phi,'route.'+id,'Mill clutch train',why,'interlock')
}
const lost=(p,...ids)=>!!p.remove?.length&&ids.some(id=>p.remove.includes('route.'+id))
const detent=x=>x<-.2?-1:x>.2?1:0

// Measure the pointer *relative to its translating scale*. The index is
// at a fixed radius, so use the arc ordinate rather than the tangent.
// The clamp holds the beam from 180 to 275 degrees. The dog follows the pointer
// in that time, before the rail which ends a scan may go in.
export const dogTravel=phi=>rise(phi,210,235)
export function captureOrder(p){
  // Without the pilot nothing moves the dog. Without the datum it also moves
  // with the scale, which goes forward with the left feeler.
  const travel=lost(p,'index','dog')?0:comb.arm*Math.sin(p.latch)+(lost(p,'datum')?p.scale:0)
  const notch=detent(travel)
  if(!Number.isFinite(travel)||!p.remove?.length&&notch!==verdict(p.latch))jam(210,'order latch','Magnitude dog missed pointer')
  return {travel,notch,last:p.last,place:p.place,offset:p.offset,bank:p.a.bank}
}
// A neutral dog with places still to scan is a continue signal, never
// permission to subtract. Check it again before the next index motion.
export function scanComplete(p){
  const dog=p.order
  if(!dog||!Number.isFinite(dog.travel)||dog.notch!==detent(dog.travel)||
      dog.notch!==p.exit||dog.last!==p.last||dog.place!==p.place||dog.offset!==p.offset||dog.bank!==p.a.bank||
      !p.remove?.length&&Math.abs(dog.travel-comb.arm*Math.sin(p.latch))>1e-8)
    jam(360,'order latch','Lost comparator setting')
  return dog.notch!==0||dog.last
}
export function orderOf(order,phi=360){
  if(!order||!Number.isFinite(order.travel)||detent(order.travel)!==order.notch||
     (!order.notch&&!order.last))jam(phi,'order latch','Unseated magnitude dog')
  return order.notch
}
export function opposition(choice,phi=360){
  const d=differential(choice.held,Number(choice.op==='-'),1)
  // The two fixed takeoffs are 46 mm apart, inside the beam studs. If one is
  // lost, the dog also follows the rise of the whole beam.
  const half=23*Math.tan(d.tilt),stroke=lost(choice,'sign')?0:(lost(choice,'right')?0:d.centre+half)-(lost(choice,'left')?0:d.centre-half)
  const opposed=Math.abs(stroke)>.375
  if(!Number.isFinite(stroke)||!choice.remove?.length&&opposed!==choice.opposed)jam(phi,'sign latch','Sign pilot disagrees with beam')
  return opposed
}
export function operandPath(choice,second=false){
  const reverse=opposition(choice)
  const swap=reverse&&orderOf(choice.order)<0
  const driver=second!==swap?'J':'I'
  return {driver,swap,direction:second&&reverse?-1:1}
}

// Each follower feeds one receiver. Draw and return share an output
// through opposed one-way stops. No change of face is allowed under load.
export const trains=[
  ['I','source'],['J','source'],['J','draw'],['A','draw'],
  ['A','return'],['P','draw'],['P','return'],['Q','return']
].map(([axis,face])=>({axis,face,id:axis+'.'+face}))
export function coupleTrain(route){
  const source=route.direct?route.input.id:null
  const receiver=route.output.id,face=route.mill===-1?'draw':'return'
  const id=receiver+'.'+face
  if(!trains.some(t=>t.id===id)||![1,-1].includes(route.mill))jam(0,'clutches','Invalid clutch selection')
  return {source,receiver,id,face}
}
export function checkTrain(s,phi){
  const {route}=s.mill,{train}=route
  const c=s.choice
  let driver=s.driver,direction=s.direction
  if(c&&s.axis==='A'&&(c.op==='+'||c.op==='-')){
    const pick=operandPath(c,s.kind!=='write')
    driver=pick.driver;direction=pick.direction
  }else if(c&&s.axis==='P'){
    const subtract=c.op==='/'&&s.kind!=='write'
    if(subtract&&(orderOf(s.counter?.order,phi)<0||s.counter.order.offset!==s.offset))
      jam(phi,'order latch','Divisor exceeds remainder or wrong decade')
    direction=subtract?-1:1
    driver=subtract?'J':'I'
    if(s.kind!=='write'&&s.counter?.axis!==(subtract?'Q':'J'))jam(phi,'counter','Wrong pitch stop')
  }else if(s.kind==='count'){
    direction=s.counter.axis==='J'?-1:1
    if(s.axis!==s.counter.axis)jam(phi,'counter','Lost count selection')
  }else if(c){
    direction=1
    driver=s.rounding?undefined:c.op==='*'?'P':'Q'
  }
  if(!train||s.driver!==driver||s.direction!==direction||route.mill!==direction||
     train.receiver!==s.axis||route.output.id!==s.axis||
     route.direct!==(s.axis==='A'&&(driver==='I'||driver==='J'))||
     train.id!==s.axis+(direction===-1?'.draw':'.return')||
     train.face!==(direction===-1?'draw':'return')||
     train.source!==(route.direct?driver:null)||route.input.id!==(driver??'round')||
     (s.mill.plan&&s.port===undefined&&s.mill.plan.port!==(s.kind==='count'?null:driver)))
    jam(phi,'clutches','Conflicting clutch selection')
}

// Each face has a disc, a finger and a plunger on the reader shaft.
export function drivenSeat(route,id,phi){
  return lost(route,'line.'+id[0])?0:carried(route,id,phi)
}

// A plunger without its spring keeps its clutch closed for every stroke.
export function strayClutch(route,phi){
  if(!route.remove.length)return
  const {id,source}=route.train
  return trains.find(t=>t.id!==id&&t.id!==source+'.source'&&dropped(route,t.id))?.id
}

// So does the plunger of a stop bolt, which then blocks the crossbars.
export const strayStop=remove=>remove.length?['round','minus'].find(id=>dropped({remove},id)):undefined

// The pack fork and shuttle go through neutral with the plungers which move
// them. The face and the port are read back from their displacements.
export function pilot(shift,port,travel){
  const fork=(shift?-1:1)*forkThrow*travel
  const slide=(shuttleThrow[port]??0)*travel
  return {fork,slide}
}
