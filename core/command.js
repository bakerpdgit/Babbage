// [CONCEIVED] The fence of the command which is in force has dropped by
// 2 mm. Its lugs press the rails which run under all 29 fences, and each
// rail works one gate of the Mill. A command is nothing but its lugs.
import {MechanicalFault} from './fault.js'
import {comparison} from './comparator.js'
import {detectorPlan} from './counter.js'
import {operandPath,scanComplete} from './routing.js'
import {reading,selectSign} from './finish.js'
import {station} from './decade.js'
import {operators,keyTravel} from './operation.js'

export const lugs=[
  [],                                   // 0 home
  ['signs'],['signs'],['signs'],['signs'],// 1–4 one entry for each operation
  ['compare','I'],                      // 5 which operand is larger
  ['write','operand'],                  // 6
  ['add','operand','second'],           // 7
  ['test','J'],                         // 8 multiplier digit
  ['add','I','P'],                      // 9
  ['count','J'],                        // 10
  ['shift','up'],                       // 11
  ['compare','P','width'],              // 12
  ['write','P'],                        // 13 product to A
  ['guard','P'],                        // 14
  ['test','J','divisor'],               // 15
  ['shift','top'],                      // 16
  ['write','I','P'],                    // 17 dividend
  ['shift','down'],                     // 18
  ['compare','P'],                      // 19
  ['test','Q'],                         // 20
  ['subtract','J','P'],                 // 21
  ['count','Q'],                        // 22
  ['write','Q'],                        // 23 quotient to A
  ['guard','Q'],                        // 24
  ['round'],                            // 25
  ['zero'],                             // 26
  ['stamp'],                            // 27
  ['compare','P']                       // 28
].map(Object.freeze)
export const commandRails=[...new Set(lugs.flat())]
// The Mill can make one of these movements in a turn.
const acts=['signs','compare','write','add','subtract','test','count','shift','guard','round','zero','stamp'],stops=['up','top','down']
const F=13,N=16,top=F+1
const lost=(remove,id)=>remove.includes('command.'+id)
const jam=reason=>{throw new MechanicalFault(0,'command','Mill gates',reason,'interlock')}
// The rails which the seated fence holds down.
// Without its spring a rail lies down for good, and so does the plunger at
// the far end of its line.
export const pressed=(command,remove=[])=>Object.fromEntries(commandRails
  .filter(k=>lugs[command].includes(k)&&!lost(remove,'lug.'+command+'.'+k)||lost(remove,'spring.'+k)||lost(remove,'return.'+k))
  .filter(k=>!lost(remove,'rail.'+k)&&!lost(remove,'line.'+k)).map(k=>[k,true]))
// What the latches of the Mill hold between strokes. Two ratchets count
// down: one the decade of the divisor, the other its row under test.
export const fresh=()=>({choice:null,guard:null,result:null,order:null,counter:null,place:null,prior:null,swap:false,row:N-1,descent:top})

const align=(d,n,shift=0)=>{
  if(d.some((v,i)=>v&&i+shift>=n))throw Error('Wheel overflow')
  return Array.from({length:n},(_,i)=>d[i-shift]??0)
}
const zeros=n=>Array(n).fill(0)
// One turn of the Mill, from the rails alone.
export function command(m,r,stroke){
  const {remove=[]}=m.config,{axes}=m,q=m.work,shift=station(m.lift)
  const size=id=>axes[id].digits.length,digits=id=>axes[id].digits
  const keys=m.operation?.keys??m.serviceKeys
  // P and Q receive from an operand, or send to A when no operand drives.
  if(acts.filter(k=>r[k]).length>1)jam('Two movements of the Mill at once')
  if(r.shift&&stops.filter(k=>r[k]).length>1)jam('Decade comb between two stops')
  const source=r.I?'I':r.J?'J':null,far=r.P?'P':r.Q?'Q':null
  if(r.signs){
    Object.assign(q,fresh())
    q.choice=reading(axes,'signs',remove,operators[keys.indexOf(keyTravel)])
    return stroke('signs','I',zeros(N),{reading:q.choice})
  }
  if(r.compare){
    const bank=r.P?'P':r.I?'I':jam('Comparator without a bank'),width=!!r.width,n=size(bank)
    if(bank==='P'&&!width&&shift!==q.descent)jam('Comparator decade out of register')
    const probe=comparison(axes,bank,q.place??n-1,bank==='P'?shift:0,q.prior,remove)
    if(width)probe.last=probe.place===F+N
    return stroke(width?'width':'compare',bank,zeros(n),{probe,width})
  }
  if(r.operand&&(r.write||r.add)){
    const path=operandPath(q.choice,!!r.second),{driver,direction}=path
    q.swap=path.swap
    return stroke(r.write?'write':direction<0?'subtract':'add','A',[...digits(driver)],{driver,direction})
  }
  if(r.test){
    const axis=r.Q?'Q':r.J?'J':jam('Digit feelers without a wheel'),row=r.divisor?q.row:shift
    q.counter=detectorPlan(axis,row,digits(axis)[row],!!r.divisor,remove)
    q.counter.trial=axis==='Q'
    if(q.counter.trial)q.counter.order=q.order
    return stroke('sense',axis,zeros(size(axis)),{counter:q.counter})
  }
  if(r.count){
    const axis=r.J?'J':r.Q?'Q':jam('Count without a wheel')
    return stroke('count',axis,null,{...(axis==='J'?{direction:-1}:{}),counter:q.counter})
  }
  if(r.shift){
    if(r.top)q.descent=top+3
    const to=r.up?(shift+1)%N:r.top?top:r.down?q.descent-=lost(remove,'pawl.decade')?NaN:1:jam('Decade comb without a stop')
    return stroke('shift','P',zeros(32),{shift:to})
  }
  if(source&&far==='P'){
    if(r.write)return stroke('write','P',align(digits(source),32,top),{driver:source,shift:top})
    if(r.add||r.subtract)return stroke(r.subtract?'subtract':'add','P',align(digits(source),32,shift),{driver:source,shift,counter:q.counter})
  }
  if(r.write&&far&&!source){
    const offset=far==='P'?-F:-1
    return stroke('write','A',align(digits(far),N,offset),{driver:far,shift:offset})
  }
  if(r.guard){
    const axis=far??jam('Guard probe without a wheel')
    q.guard=reading(axes,axis,remove)
    return stroke('guard',axis,zeros(size(axis)),{reading:q.guard})
  }
  if(r.round)return stroke('add','A',null,{rounding:q.guard})
  if(r.zero){
    q.result=reading(axes,'zero',remove)
    return stroke('zero','A',zeros(N),{reading:q.result,swap:q.swap,signRequest:selectSign(q.choice,q.swap)})
  }
  if(r.stamp)return stroke('stamp','A',zeros(N),{result:q.result,swap:q.swap})
  jam('No Mill gate is open')
}
// What the latches keep once the turn is complete.
export function settled(m,s,r){
  const q=m.work,{remove=[]}=m.config
  if(s.probe){
    const {probe}=s
    if(s.width?probe.last:scanComplete(probe)){
      if(s.axis==='I')q.choice.order=probe.order
      else if(!s.width)q.order=probe.order
      q.place=q.prior=null
    }else{
      q.place=probe.place-1
      q.prior=probe.target
    }
  }
  if(lost(remove,'pawl.row')&&r.divisor)q.row=NaN
  else if(r.divisor&&q.counter?.blocked&&q.row--===0)throw Error('Division by zero')
  if(q.counter?.trial&&s.kind==='sense'&&!q.counter.ready)throw Error('Unreleased quotient catch')
}
