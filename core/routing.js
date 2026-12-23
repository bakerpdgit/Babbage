// [CONCEIVED] A differential slide and a three-position comparator dog
// pilot the interposers on the reader shaft. Lengths in installed mm.
import {MechanicalFault} from './fault.js'
import {needDrive,throwAt} from './heads.js'
import {rise} from './control-train.js'
import {comb} from './comparator.js'
import {differential} from './outputs.js'

function jam(phi,id,why){
  throw new MechanicalFault(phi,'route.'+id,'Mill clutch train',why,'interlock')
}
function need(p,phi,...ids){
  if(!p.remove?.length)return
  for(const id of ids)if(p.remove.includes('route.'+id))jam(phi,id,'Clutch linkage disconnected')
}
const detent=x=>x<-.2?-1:x>.2?1:0

// Measure the pointer *relative to its translating scale*. The index is
// at a fixed radius, so use the arc ordinate rather than the tangent.
export function captureOrder(p){
  need(p,270,'index','datum','balance','dog')
  const travel=comb.arm*Math.sin(p.latch)
  const notch=detent(travel)
  if(!Number.isFinite(travel)||notch!==p.exit)jam(270,'dog','Magnitude dog missed pointer')
  return {travel,notch,place:p.place,offset:p.offset,bank:p.a.bank}
}
// A neutral dog with places still to scan is a continue signal, never
// permission to subtract. Check it again before the next index motion.
export function scanComplete(p){
  const dog=p.order
  if(!dog||!Number.isFinite(dog.travel)||dog.notch!==detent(dog.travel)||
      dog.notch!==p.exit||dog.place!==p.place||dog.offset!==p.offset||dog.bank!==p.a.bank||
      Math.abs(dog.travel-comb.arm*Math.sin(p.latch))>1e-8)
    jam(360,'dog','Lost comparator setting')
  return dog.notch!==0||dog.place===0
}
export function orderOf(order,phi=360){
  if(!order||!Number.isFinite(order.travel)||detent(order.travel)!==order.notch||
     (!order.notch&&order.place!==0))jam(phi,'dog','Unseated magnitude dog')
  return order.notch
}
export function opposition(choice,phi=360){
  need(choice,phi,'left','right','sign','reverser')
  const d=differential(choice.held,Number(choice.op==='-'),1)
  // The two fixed takeoffs are 46 mm apart, inside the beam studs.
  const stroke=46*Math.tan(d.tilt)
  const opposed=Math.abs(stroke)>.375
  if(!Number.isFinite(stroke)||opposed!==choice.opposed)jam(phi,'sign','Sign pilot disagrees with beam')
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
].map(([axis,face],i)=>({axis,face,id:axis+'.'+face,x:-280+i*8}))
export const camKey=face=>'mill'+face
export function coupleTrain(route){
  const source=route.direct?route.input.id:null
  const receiver=route.output.id,face=route.mill===-1?'draw':'return'
  const id=receiver+'.'+face
  if(!trains.some(t=>t.id===id)||![1,-1].includes(route.mill))jam(0,'bank','Invalid clutch selection')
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
      jam(phi,'dog','Divisor exceeds remainder or wrong decade')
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
     (s.mill.plan&&s.mill.plan.port!==(s.kind==='count'?null:driver)))
    jam(phi,'bank','Conflicting clutch selection')
}

export function dogTravel(active,phi){
  return active?rise(phi,0,24)*(1-rise(phi,216,240)):0
}
export function follower(face,phi){
  const h=throwAt(camKey(face),phi)
  return h<1e-9?0:h>1.5-1e-9?1.5:h
}
export function drivenSeat(route,id,phi){
  const face=id.split('.')[1]
  const lift=follower(face,phi)
  if(lift&&dogTravel(true,phi)!==1)jam(phi,id,'Clutch dog moved under pressure')
  if(route.remove.length){
    needDrive(route,phi)
    need(route,phi,'bank','gate.'+id,'cam.'+id,'spring.'+id,'line.'+id[0])
    if(id[0]==='P')need(route,phi,'line.upper')
  }
  return lift/1.5
}

// The pack fork and shuttle return through neutral during the spindle
// dwell. The face and pickup port are read back from their displacements.
export function pilot(shift,port,travel,remove,phi){
  if(remove?.length)need({remove},phi,'pack','fork',...(port?['shuttle','port.'+port]:[]))
  const fork=(shift?-1:1)*1.4*travel
  const slide=(port==='I'?-3:port==='J'?3:0)*travel
  return {fork,slide}
}
