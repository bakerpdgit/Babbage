// [CONCEIVED] The printer has no figures of its own. Each Store rack carries
// ten types, and a read from the accumulator brings the type of every place
// to the platen at once. While the racks stand at their stops the carriage
// presses the paper on them. A pawl on the frame holds the edge of the
// platen's ratchet as the carriage draws back, and so winds the paper on by
// one line. All dimensions in mm.
import {controls,slide,joined} from './transfer-drive.js'
import {delivered} from './card-drive.js'
import {pitch} from './contact.js'
import {stations} from './transmission.js'
import {stops} from './kinematics.js'
import {MechanicalFault} from './fault.js'

// `edge` is the distance of the pawl's edge from the axis of the ratchet.
export const press={travel:8,line:8,teeth:8,edge:7.5}
export const platenRadius=press.line*press.teeth/(2*Math.PI)
const half=Math.PI/press.teeth
// The pawl drops behind a tooth and takes it back again. What is left of the
// travel lets the types go before the paper starts to move.
export const slack=press.travel-2*press.edge*Math.tan(half)
export const strike=220 // the middle of the dwell
export const printStops=()=>[...new Set([...stops,184,214,strike,226,254])].sort((a,b)=>a-b)
// Rows from the top: the sign, three places, the fixed point, thirteen more.
const signRow=16
export const order=[signRow,15,14,13,'point',...Array.from({length:13},(_,i)=>12-i)]
export const types=row=>row===signRow?{0:' ',5:'-'}:Object.fromEntries(Array.from({length:10},(_,d)=>[d,String(d)]))

const lost=(p,id)=>p.remove.includes('print.'+id)
const jam=(phi,id,reason)=>{throw new MechanicalFault(phi,'print.'+id,'Printer',reason,'interlock')}
export const blankSheet=()=>({lines:[],at:0,turns:0,worn:false})
// `at` is the line under the platen, and `turns` counts the teeth which the
// ratchet has moved, for the paper may slip. `worn` marks a patch of the inked cloth
// which has already given its impression.
export function preparePrint(state,axis,remove=[]){
  const input=stations.find(p=>p.id==='A')
  return {state,remove,origin:[...axis.digits.slice(0,signRow),axis.sign<0?5:0],
    route:{input,output:input,from:'A',restore:true,printing:true,remove}}
}
// How far the carriage has gone towards the types.
export function carriage(p,phi){
  if(['line','carriage'].some(k=>lost(p,k)))return 0
  const h=q=>press.travel*delivered('prPress','print',q,p.remove)
  // On one spring it would bind on its ways and stay at the types.
  return phi>214&&['spring.0','spring.1'].some(k=>lost(p,k))?h(214):h(phi)
}
// Turn of the platen, in lines, when the carriage has drawn back by `back`.
export function wound(back){
  // A straight edge on a radial tooth.
  const z=Math.max(0,back-slack)-press.edge*Math.tan(half)
  return (Math.atan(z/press.edge)+half)/(2*half)
}
// Paper and cloth hang between a roll and a spool. Each runs only while a
// cord from the platen turns its spool and draws it tight.
const hung=(p,id)=>!['roll','spool'].some(k=>lost(p,k+'.'+id))&&!lost(p,id)
const drawn=(p,id)=>hung(p,id)&&!lost(p,'cord.'+id)
export function feeds(p){
  const turns=!['platen','ratchet','pawl','pawlSpring','detent','detentSpring'].some(k=>lost(p,k))
  return {platen:turns,paper:turns&&drawn(p,'paper'),cloth:turns&&drawn(p,'cloth')}
}
export function printFrame(p,t){
  const {phi}=t,c=controls(p.route,t),near=carriage(p,phi)
  const rows=p.origin.map((initial,i)=>{
    const r=slide(p.route,c,i,initial),moved=Math.abs(r.dx)/pitch,n=Math.abs(moved-Math.round(moved))<1e-9?Math.round(moved):moved
    // The rack carries the type. Its wheel goes with it only when coupled.
    const turned=joined(p.remove,'A',i)?n:0
    return {...r,moved:n,value:initial-turned,digit:(initial-(phi<255?Math.floor(turned):Math.ceil(turned))+10)%10}
  })
  const back=phi<=226||near===0&&carriage(p,220)===0?0:wound(press.travel-near)
  const run=feeds(p)
  return {...t,rows,drive:c,printing:true,offset:0,sourcePlate:c.source.seat,targetPlate:0,
    label:phi<60?'Seat the accumulator':phi<180?'Set the types':phi<214?'Paper to the types':phi<=226?'Impression':
      phi<255?'Wind the paper on':phi<315?'Restore the accumulator':'Relock',
    active:rows.filter(r=>c.forward&&!r.stopped||c.back&&!r.home).length,load:near>0?3:1,
    signSteps:rows[signRow].value,rack:rows.map(r=>Math.abs(r.dx)),dest:rows.slice(0,signRow).map(r=>r.value),
    printer:{near,wound:run.platen?back:0,paper:run.paper?back:0,cloth:run.cloth?back:0,state:p.state,struck:phi>=strike?p.struck??'':''}}
}
// Two impressions on one place leave neither of them legible.
export const over=(a,b)=>!a?b:Array.from(b,(c,i)=>c===' '?a[i]:a[i]===' '||a[i]===c?c:'#').join('')
export function printStop(p,t){
  const f=printFrame(p,t),{phi}=t
  if(phi===strike){
    const pressed=f.printer.near===press.travel&&!['platen','anvil'].some(k=>lost(p,k))
    const inked=pressed&&hung(p,'paper')&&hung(p,'cloth')&&!p.state.worn
    p.struck=order.map(i=>{
      if(i==='point')return inked&&!lost(p,'point')?'.':' '
      const c=types(i)[f.rows[i].moved]??(i===signRow?' ':undefined) // only two types on the sign rack
      if(c===undefined)jam(phi,'type.'+i,'No type stands at the platen')
      return inked&&!lost(p,'type.'+i)?c:' '
    }).join('')
    p.pressed=pressed
  }
  if(phi===255&&f.printer.near>0)jam(phi,'spring','The racks drag the types across the paper')
  if(phi===360){
    const {lines,at,worn}=p.state,next=lines.slice()
    if(p.struck.trim())next[at]=over(lines[at],p.struck)
    p.result={lines:Array.from(next,x=>x??''),at:at+f.printer.paper,turns:p.state.turns+f.printer.wound,worn:(worn||p.pressed)&&f.printer.cloth<1}
  }
  return f
}
