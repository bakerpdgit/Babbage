// [CONCEIVED] Master-shaft timing in degrees. Nine separate rack pitches, then
// a sensing interval, withdrawal, and one common stroke of the carry sectors.
import {numberFrame} from './number.js'
import {operationFrame} from './operation.js'
import {readerFrame} from './variable.js'
import {addressFrame} from './address.js'
import {disc} from './card-drive.js'
import {resetFrame} from './reset.js'
import {readFrame,stampFrame} from './finish.js'
import {counterFrame} from './counter.js'
import {balance} from './comparator.js'
import {judgeFrame,landingFrame} from './backing.js'
import {printFrame} from './printer.js'
import {pitch} from './contact.js'
import {transferFrame,settingFrame} from './transmission.js'
import {millFrame} from './mill.js'
import {shiftFrame,selector} from './decade.js'
export {pitch,tooth} from './contact.js'
export const phases = [
  [0,'Select axes'], [30,'Engage clutches'], [60,'Drive racks'],
  [180,'Lock wheels'], [210,'Lift sensing wires'], [255,'Withdraw wires'],
  [270,'Apply carriage'], [315,'Relock and reset']
]
export const stops = [0,30,60,...Array.from({length:9},(_,i)=>60+(i+1)*120/9),
  210,225,240,255,262.5,270,285,300,315,337.5,360]
export const readStops=[...new Set([...stops,345,...Array.from({length:8},(_,i)=>255+(i+1)*60/9)])].sort((a,b)=>a-b)
export function ramp(phi,a,b) {
  const x=Math.max(0,Math.min(1,(phi-a)/(b-a)))
  return x*x*(3-2*x)
}
const lift = (phi,a,b,c,d) => ramp(phi,a,b)*(1-ramp(phi,c,d))
export function timing(phi, kind) {
  const arithmetic=kind==='add'||kind==='subtract'
  const transfer=kind==='read'
  const indexing=kind==='index'
  const slot=Math.max(0,Math.min(9,(phi-60)*9/120))
  const travel=Math.floor(slot)+ramp(slot%1,0,1)
  const back=Math.max(0,Math.min(9,(phi-255)*9/60))
  return {
    phi, label:indexing?'Index prism':phases.findLast(([begin])=>phi>=begin)[1],
    travel, engaged:!indexing && phi>=60 && phi<180,
    clutch:indexing?0:lift(phi,30,60,180,210),
    wires:arithmetic?lift(phi,210,250,255,270):0,
    sectors:arithmetic?lift(phi,240,255,315,330):0,
    carry:arithmetic?ramp(phi,270,315):0,
    return:transfer?ramp(phi,255,315):ramp(phi,210,315),
    restored:Math.floor(back)+ramp(back%1,0,1),
    returnClutch:transfer?lift(phi,210,255,315,345):0,
    reset:ramp(phi,330,360),
    index:indexing?disc.follow('index',Math.min(phi,180)):0,
    comb:indexing?1-lift(phi,0,30,210,255):1
  }
}

// [HISTORICAL] Warnings are tripped on wrap. Only a 9 (0 for borrow)
// interposes its movable wire. Warned and linked cages lift the NEXT sector.
export function sense(digits, warnings, direction) {
  const sectors=digits.map(()=>false)
  let raised=false
  for(let i=0;i<digits.length;i++){
    sectors[i]=raised
    raised=warnings[i] || (raised && digits[i]===(direction===1?9:0))
  }
  return {sectors,runUp:raised}
}
export function interlock(t) {
  if(t.wires>0 && t.carry>0) throw Error('Sensing wire fouls the moving carriage')
  if(t.clutch>0 && (t.returnClutch>0 || t.sectors>0)) throw Error('Conflicting clutches')
  if(t.engaged && t.clutch!==1) throw Error('Drive without a latched clutch')
  if(t.index>0 && t.index<1 && t.comb>0) throw Error('Comb in the path of a moving stud')
  if(t.carry>0 && t.carry<1 && t.sectors!==1) throw Error('Unlatched carry sector')
}

// Fractional motion since the last detent. No final arithmetic result is used.
export function pose(s,phi) {
  const t=timing(phi,s.kind)
  interlock(t)
  if(s.numberPress){
    t.number=numberFrame(s.numberPress,s.kind==='load',phi)
    t.label=t.number.label
    if(s.address)t.address=addressFrame(s.address,phi,t.number.slides)
    if(s.setting)return settingFrame(s,t)
    if(s.kind==='number')return {...t,travel:0,clutch:0,engaged:false,dest:s.start,rack:s.counts,
      offset:s.offset,active:t.number.drive?t.number.tips.length:2,load:t.number.drive?2:0}
  }
  if(s.address){
    const backing=s.judge?judgeFrame(s.judge,phi):undefined
    const address=addressFrame(s.address,phi,undefined,backing?.released)
    if(backing)return {...t,address,backing,label:backing.label,engaged:false,clutch:0,travel:0,dest:s.start,rack:s.counts,
      offset:s.offset,active:backing.bar?4:2,load:address.bail+(backing.bar?1:0)}
    return {...t,address,label:address.label,engaged:false,clutch:0,travel:0,dest:s.start,rack:s.counts,
      offset:s.offset,active:address.feel?7:address.step?1:2,load:address.bail?2:1}
  }
  if(s.reader){
    const reader=readerFrame(s.reader,phi)
    const operation=operationFrame(s.operation,phi)
    const backing=landingFrame(s.landing,phi,reader.tips)
    return {...t,reader,operation,backing,label:reader.label,travel:0,dest:s.start,rack:s.counts,offset:s.offset,
      active:reader.drive?reader.tips.length+operation.tips.length:reader.locked?0:4,load:reader.drive?2:0}
  }
  if(s.reset)return resetFrame(s,t)
  if(s.print)return printFrame(s.print,t)
  if(s.reading){
    const test=readFrame(s.reading,phi)
    return {...t,test,label:test.label,engaged:false,clutch:0,travel:0,
      dest:s.start,rack:s.counts,offset:s.offset,active:test.tips.length,load:test.travel?test.tips.length:0}
  }
  if(s.stamp)return stampFrame(s,t)
  if(s.counter)t.counter=counterFrame(s.counter,phi,s.kind)
  if(s.kind==='sense')return {...t,label:t.counter.label,engaged:false,clutch:0,travel:0,
    dest:s.start,rack:s.counts,offset:s.offset,active:4,load:2}
  if(s.probe){
    const beam=balance(s.probe,phi)
    return {...t,beam,label:beam.label,engaged:false,clutch:0,travel:0,offset:s.offset,
      dest:s.start,rack:s.counts,active:beam.press?6:2,load:beam.press?4:1}
  }
  if(s.route)return transferFrame(s,t)
  if(s.mill)return millFrame(s,t)
  const rack=s.counts.map(d=>Math.min(d,t.travel))
  if(s.kind==='load'){
    t.signSteps=s.sign<0?Math.min(5,t.travel):0
    rack[16]=t.signSteps
  }
  const sector=s.sectors.map(x=>x?t.carry:0)
  const dest=s.start.map((d,i)=>d+s.direction*(rack[i]+sector[i]))
  const index=s.kind==='shift'?shiftFrame(s,phi):null
  const offset=index?index.lift/selector.spacing:s.offset
  const lifting=s.sectors.filter(Boolean).length*Number(t.sectors>0)
  const driven=rack.filter((d,i)=>d<s.counts[i] && t.engaged).length
  const shifting=Number(!!index && phi>60 && phi<270)
  // Dimensionless estimate of work on the shaft, not a measured torque.
  const active=driven+lifting+shifting
  const load=active+2*lifting+3*shifting
  return {...t,...(index?{selector:index,label:index.label,clutch:0,engaged:false}:{}),
    dest, offset,active,load,rack:rack.map(d=>pitch*d*(1-t.return))}
}
