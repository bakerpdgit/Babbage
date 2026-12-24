// [CONCEIVED] A destructive rack read with the receiving clutch open.
// P has two simultaneous banks. Q uses its offset counter pins.
import {pitch,tooth} from './contact.js'
import {controls,drive,slide,zeroPin,joined} from './transfer-drive.js'
import {combStands} from './control-train.js'
import {stations,pinionAngle} from './transmission.js'
import {MechanicalFault} from './fault.js'

const eps=1e-8
const upper={x:-140,bank:{x:-140,side:-1}}
export const qFace=drive.orbit*Math.sin(tooth)-drive.pinRadius
export const pRadius=.5
function fault(phi,part,reason){
  throw new MechanicalFault(phi,'reset.'+part,'zero comb',reason,'interlock')
}
export function resetPlan(axis,wheel,remove=[]){
  const input=stations.find(p=>p.id===axis)
  if(!input||axis==='A')fault(0,axis,'Invalid reset selection')
  const signed=axis!=='P'&&axis!=='Q'
  const origin=wheel.digits.slice()
  if(signed)origin.push(wheel.sign<0?5:0)
  if(origin.some(v=>!Number.isInteger(v)||v<0||v>9))fault(0,axis,'Wheel between detents')
  // A radial edge limits the declining turn. The leading face on Q
  // meets its eccentric one tooth ahead of the ordinary zero position.
  const q=axis==='Q',side=input.bank.side
  const radius=axis==='P'?pRadius:drive.pinRadius
  const face=q?qFace:-radius
  const tangent=Math.asin((face+radius)/drive.orbit)
  const limits=origin.map(d=>{
    const pin=zeroPin(d+Number(q),side)
    let angle=Math.atan2(-side*pin.x,-side*pin.z)-tangent
    if(angle< -eps)angle+=2*Math.PI
    return Math.max(0,angle)*drive.pitchRadius
  })
  return {input,output:input,from:axis,restore:false,clearing:true,origin,limits,signed,remove}
}
export function resetFrame(s,t){
  const p=s.reset,drive=controls(p,t),phi=t.phi
  const rows=p.origin.map((initial,i)=>{
    const r=slide(p,drive,i,initial,combStands(s.axis,i,p.remove)?p.limits[i]:9*pitch)
    const port=i>=16&&s.axis==='P'?upper:p.input
    const rotation=joined(p.remove,s.axis,i)?(pinionAngle(port,0)-pinionAngle(port,r.outward))/tooth:0
    const moved=Math.abs(rotation-Math.round(rotation))<eps?Math.round(rotation):rotation
    const value=initial-moved
    if(!p.remove.length&&(value<0||phi>=180&&value!==0||phi>=315&&Math.abs(r.dx)>eps))
      fault(phi,s.axis+'.'+i,'Reset detent missed')
    return {...r,moved,value,digit:(initial-Math.floor(moved)+10)%10}
  })
  const active=rows.filter(r=>drive.forward&&!r.stopped||drive.back&&!r.home).length
  return {...t,rows,drive,resetting:true,offset:s.offset,active,load:active,
    label:phi<30?'Insert zero comb':phi<60?'Seat reset clutch':phi<180?'Wind to zero':
      phi<210?'Release clutch':phi<255?'Withdraw comb':phi<315?'Return racks':'Lock at zero',
    clutch:drive.source.seat,targetPlate:drive.source.seat,sourcePlate:0,
    signSteps:p.signed?rows[16].value:0,
    rack:rows.map(r=>Math.abs(r.dx)),dest:rows.slice(0,s.start.length).map(r=>r.value)}
}
