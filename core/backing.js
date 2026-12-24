// [CONCEIVED] The backing gear decides which card comes next. The last two
// words of a variable card hold control holes. A pin which found one pulls
// a wire, and the wire slides a nose into the path of a common bar. Rows
// are not numbered here: a loop is where its landing hole is. All in mm.
import {delivered} from './card-drive.js'
import {indexSeen,size} from './address.js'
import {controls,controlWord} from './program.js'
import {MechanicalFault} from './fault.js'

export const gear={
  slack:8.8,wire:2.5,  // a pin stopped by paper travels only 7.87
  judge:8,land:6,      // travel of the two bars
  meet:5,push:3,       // the judge bar meets its work here and pushes it so far
  latch:1.25,          // side step of the run-up latch
  cocked:[2.31,4.81]   // landing bar while its wedge resets that latch
}
const lost=(remove,id)=>remove.includes('backing.'+id)
const clamp=x=>Math.max(0,Math.min(1,x))
const jam=(phi,id,reason)=>{throw new MechanicalFault(phi,'backing.'+id,'Backing gear',reason,'interlock')}
// How far a control pin draws its hook, from its depth in the card.
export const hooked=(tips,k)=>Math.max(0,Math.min(gear.wire,tips[6*controlWord+controls.indexOf(k)]-gear.slack))
// Pull of each control wire. The print hook works the supervising barrel.
export const wires=(tips,remove=[])=>Object.fromEntries(controls.filter(k=>k!=='print').map(k=>
  [k,tips&&!lost(remove,'line.'+k)?hooked(tips,k):0]))
const seated=(pull,k,remove)=>pull[k]===gear.wire&&!lost(remove,'nose.'+k)
export const engaged=(tips,k,remove=[])=>seated(wires(tips,remove),k,remove)
export const start=()=>({run:0,set:0})
// Which pawl the reversing bar has put on its ratchet. Without its line the
// bar stays forward and the chain goes the long way round.
export const direction=(state,remove=[])=>state.run<0&&!lost(remove,'reverseLine')?-1:1

// Once every card: the judge bar goes out and comes back. `set` is the side
// step of the run-up latch: 0 after a zero result, 1 after any other.
export const prepareJudge=(state,tips,index,remove=[])=>({run:state.run,set:state.set,tips,index,remove})
export function judgeFrame(p,phi){
  const {remove}=p,pull=wires(p.tips,remove),on=k=>seated(pull,k,remove)
  const at=q=>lost(remove,'judgeBar')?0:gear.judge*delivered('bkJudge','judge',q,remove)
  const bar=at(phi),top=at(Math.min(phi,150)),pushed=clamp((top-gear.meet)/gear.push)
  // The latch carries one pin for each way. Only one of them stands in line.
  const pin=(k,wanted)=>p.set===wanted&&!lost(remove,'pin.'+k)&&!lost(remove,'latch')
  const ahead=on('exit')&&pin('exit',0),back=on('back')&&pin('back',1)
  let run=p.run+(lost(remove,'rocker')?0:pushed*(ahead-back))
  if(lost(remove,'runClick'))run*=bar/gear.judge
  // V3 stands at 1 to 4 while its index feeler finds a step of the snail.
  // Beyond that the feeler stays at home and leaves its pin in line.
  const shift=lost(remove,'line.home')?0:indexSeen(p.index,1,remove)
  const home=shift<size.index/2&&!lost(remove,'pin.home')
  const halting=on('stop')||on('limit')&&home
  const trip=halting&&!lost(remove,'haltBar')&&!lost(remove,'line.trip')&&!lost(remove,'valve')?gear.push*pushed:0
  const pawls=on('sweep')&&!['sweepBar','line.pawls','lifter'].some(k=>lost(remove,k))?pushed:0
  return {kind:'judge',bar,land:0,pull,run,set:p.set,shift,halting,trip,pawls,released:pawls===1,
    label:phi<90?'Clear plates':phi<150?'Obey control holes':phi<300?'Order held':'Judge bar returns'}
}
export function judgeStop(p,phi){
  const f=judgeFrame(p,phi)
  if(phi===0&&p.run)jam(phi,'rocker','Run rocker off its centre')
  if(phi===360){
    if(f.run!==Math.round(f.run))jam(phi,'runClick','Run rocker between its notches')
    p.result={run:f.run,set:p.set}
  }
  return f
}

// In each card stroke the landing bar offers to bring the rocker home. It
// can do so only through the nose of a landing hole for that direction.
// Its wedge puts the run-up latch back, ready for the next result.
export const prepareLanding=(state,remove=[])=>({run:state.run,set:state.set,remove})
export function landingFrame(p,phi,tips){
  const {remove}=p,pull=wires(tips,remove)
  const at=q=>lost(remove,'landBar')?0:gear.land*delivered('bkLand','card',q,remove)
  const nose=p.run>0?'landF':'landB',top=at(Math.min(phi,330))
  const home=p.run&&seated(pull,nose,remove)&&!lost(remove,'rocker')?clamp((top-3)/3):0
  const [a,b]=gear.cocked,cock=lost(remove,'wedge')||lost(remove,'latch')?0:clamp((top-a)/(b-a))
  return {kind:'card',bar:0,land:at(phi),pull,run:p.run*(1-home),set:p.set*(1-cock),shift:0,trip:0,pawls:0}
}
export function landingStop(p,phi,tips){
  const f=landingFrame(p,phi,tips)
  if(phi===360){
    if(f.run!==Math.round(f.run))jam(phi,'landBar','Run rocker between its notches')
    p.result={run:f.run,set:f.set}
  }
  return f
}
// Any figure in the accumulator moves the zero bar, and its wire throws the
// latch over. After a zero the latch stays where the wedge put it.
export const thrown=(state,empty,remove=[])=>({...state,
  set:empty||['latch','latchLever','line.latch'].some(k=>lost(remove,k))?state.set:lost(remove,'latchClick')?0:1})
export const restBacking=(state,tips,remove=[])=>({kind:'rest',bar:0,land:0,pull:wires(tips,remove),run:state.run,
  set:state.set,shift:0,trip:0,pawls:0})
