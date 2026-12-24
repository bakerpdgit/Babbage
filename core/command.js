// [CONCEIVED] The fence of the command which is in force has dropped by
// 2 mm. Its lugs press the rails which run under all 29 fences, and each
// rail works one gate of the Mill. A command is nothing but its lugs.
import {MechanicalFault} from './fault.js'
import {comparison} from './comparator.js'
import {detectorPlan} from './counter.js'
import {operandPath,opposition,scanComplete} from './routing.js'
import {reading,selectSign} from './finish.js'
import {station} from './decade.js'
import {operators,keyTravel} from './operation.js'
import {asked,combReading,ended,half,held,reading as cord,stroke as step} from './countdown.js'
import {rails} from './spacers.js'
import {coupled} from './keys.js'

export const lugs=[
  [],                                   // 0 home
  ['signs'],['signs'],['signs'],['signs'],// 1–4 one entry for each operation
  ['compare','I'],                      // 5 which operand is larger
  ['write','operand'],                  // 6
  ['write','operand','second'],         // 7
  ['test','J'],                         // 8 multiplier digit
  ['write','I','pick'],                 // 9
  ['count','J','pick'],                 // 10
  ['shift','up'],                       // 11
  ['compare','width'],                  // 12
  ['write','P'],                        // 13 product to A
  ['guardP'],                           // 14
  ['test','J','divisor'],               // 15
  ['shift','top'],                      // 16
  ['write','I','pick'],                 // 17 dividend
  ['shift','down'],                     // 18
  ['compare'],                          // 19
  ['test','Q'],                         // 20
  ['subtract','pick'],                  // 21
  ['count','Q','pick'],                 // 22
  ['write','Q'],                        // 23 quotient to A
  ['guardQ'],                           // 24
  ['write'],                            // 25 round, against the armed stop
  ['zero'],                             // 26
  ['write'],                            // 27 minus sign, against the other stop
  ['compare']                           // 28
].map(Object.freeze)
// In the order in which they lie on the tray.
export const commandRails=['signs','compare','I','write','operand','pick','second','test','J','P','count','shift','up',
  'width','guardP','divisor','top','down','Q','subtract','guardQ','zero']
const stops=['up','top','down']
const F=13,N=16,top=F+1
const lost=(remove,id)=>remove.includes('command.'+id)
const jam=reason=>{throw new MechanicalFault(0,'command','Mill gates',reason,'interlock')}
// The rails which the seated fence holds down.
// Without its spring a rail lies down for good, and so does the plunger at
// the far end of its line.
export const pressed=(command,remove=[])=>Object.fromEntries(commandRails
  .filter(k=>lugs[command].includes(k)&&!lost(remove,'lug.'+command+'.'+k)||lost(remove,'spring.'+k)||lost(remove,'return.'+k))
  .filter(k=>!lost(remove,'rail.'+k)&&!lost(remove,'line.'+k)).map(k=>[k,true]))
// What the latches of the Mill hold between strokes. The three countdowns
// stand on ratchet wheels of their own, see core/countdown.js.
export const fresh=()=>({choice:null,guard:null,result:null,order:null,counter:null,prior:null,swap:false})

const align=(d,n,shift=0)=>{
  if(d.some((v,i)=>v&&i+shift>=n))throw Error('Wheel overflow')
  return Array.from({length:n},(_,i)=>d[i-shift]??0)
}
const zeros=n=>Array(n).fill(0)
// What the dogs of the clutch case tell the keys. The magnitude dog keeps the
// answer of the last comparison until the signs of the next pair are read.
export const latches=q=>({opposed:q.choice?.held&&q.choice.remove.length?opposition(q.choice):!!q.choice?.opposed,less:(q.order??q.choice?.order)?.notch<0})
// One turn of the Mill. `set` are the spacer rails which have gone in, and
// `pack` is what the fork and the shuttle have coupled. The plungers `r` still
// speak for themselves where they work a stop or a register directly.
export function command(m,r,set,pack,stroke){
  const {remove=[]}=m.config,{axes,counts}=m,q=m.work,shift=station(m.lift)
  const size=id=>axes[id].digits.length,digits=id=>axes[id].digits
  const keys=m.operation?.keys??m.serviceKeys
  const moves=[...new Set(Object.keys(set).filter(id=>rails[id].bank!=='bolts').map(id=>rails[id].kind))]
  if(moves.length>1)jam('Two movements of the Mill at once')
  const [move]=moves,armed=['round','minus'].find(id=>set[id]==='armed')
  const ports=set.Preturn?'I':set.Pdraw?'J':null
  // What the fork and the shuttle fail to do goes with the stroke.
  const astray=coupled(pack,move==='P'||move==='count'?1:move?0:-1,ports)
  if(!move){
    if(stops.filter(k=>r[k]).length>1)jam('Decade comb between two stops')
    // The pawl has moved the wheel before the comb is free to follow it.
    const wheel=()=>cord({decade:step('decade',counts.decade,asked(r,{},remove).decade,remove).at},'decade',remove)
    const to=r.up?(shift+1)%N:r.top?top:r.down?wheel():jam('Decade comb without a stop')
    return stroke('shift','P',zeros(32),{shift:to,...astray})
  }
  if(set.signs){
    Object.assign(q,fresh())
    q.choice=reading(axes,'signs',remove,operators[keys.indexOf(keyTravel)])
    return stroke('signs','I',zeros(N),{reading:q.choice})
  }
  if(set.zero){
    q.result=reading(axes,'zero',remove)
    return stroke('zero','A',zeros(N),{reading:q.result,swap:q.swap,signRequest:selectSign(q.choice,q.swap)})
  }
  if(move==='probe'){
    const axis=set.guardP?'P':'Q'
    q.guard=reading(axes,axis,remove)
    return stroke('guard',axis,zeros(size(axis)),{reading:q.guard})
  }
  if(move==='scan'){
    const bank=r.I?'I':'P',width=!!r.width,n=size(bank)
    // The upper half of the place wheel sets the rows of I and of the upper
    // bank of P. The head of J hangs between the wheel and the comb.
    const at=k=>cord(counts,'place.'+k,remove),high=at(3),low=at(2)
    const place=bank==='I'?at(0)-half:high>=half?high:low<half?low:-1
    const row=at(1)-(held('I',r.I,remove)?half:combReading(shift,'scan',remove))
    const probe=comparison(axes,bank,place,place-row,q.prior,remove,ended(counts,width?'width':bank,remove))
    return stroke(width?'width':'compare',bank,zeros(n),{probe,width})
  }
  if(move==='J'||move==='Q'){
    const row=r.divisor?cord(counts,'row',remove):combReading(shift,move,remove)
    q.counter=detectorPlan(move,row,digits(move)[row],!!r.divisor,remove)
    q.counter.trial=move==='Q'
    if(q.counter.trial)q.counter.order=q.order
    return stroke('sense',move,zeros(size(move)),{counter:q.counter})
  }
  if(move==='count')return stroke('count',set.countJ?'J':'Q',null,{...(set.countJ?{direction:-1}:{}),counter:q.counter,...astray})
  if(move==='P'){
    // The dividend and every partial product go in the same way. Only the comb
    // stands at another place.
    const first=q.choice?.op==='/'&&!!set.Preturn
    return stroke(set.Pdraw?'subtract':first?'write':'add','P',align(digits(ports),32,shift),{driver:ports,shift,...(first?{}:{counter:q.counter}),...astray})
  }
  const driver=set.Isource?'I':set.Jsource?'J':null,direction=set.Adraw?-1:set.Areturn?1:jam('No receiver under the racks')
  if(driver){
    q.swap=operandPath(q.choice,!!r.second).swap
    return stroke(direction<0?'subtract':r.second?'add':'write','A',[...digits(driver)],{driver,direction})
  }
  if(direction<0)jam('Accumulator drawn without a source')
  if(armed==='round')return stroke('add','A',null,{rounding:q.guard})
  if(armed==='minus')return stroke('stamp','A',zeros(N),{result:q.result,swap:q.swap})
  // P and Q lend their figures to A.
  if(!r.P===!r.Q)jam(r.P?'Two registers sent to the accumulator':'No figure for the accumulator')
  const far=r.P?'P':'Q',offset=r.P?-F:-1
  return stroke('write','A',align(digits(far),N,offset),{driver:far,shift:offset})
}
// What the latches keep once the turn is complete.
export function settled(m,s,r){
  const q=m.work
  if(s.probe){
    const {probe}=s
    if(s.width?probe.last:scanComplete(probe)){
      if(s.axis==='I')q.choice.order=probe.order
      else if(!s.width)q.order=probe.order
      q.prior=null
    }else q.prior=probe.target
  }
  // The turn of the zero test sends the sign probes home. The bolt keeps the sign.
  if(s.kind==='zero')q.choice=null
  // The pawl of the row wheel has met the end stop: every row was zero.
  if(s.counted?.row.stopped)throw Error('Division by zero')
  if(q.counter?.trial&&s.kind==='sense'&&!q.counter.ready)throw Error('Unreleased quotient catch')
}
