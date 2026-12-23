// [CONCEIVED] Ideal mechanical linkages. Only pitch and sector events below
// change a digit. All programme arithmetic is built out of these strokes.
import {driveStops} from './barrel-drive.js'
import {home,barrelTurn,proveBarrel,barrelStop,barrelFrame} from './barrel.js'
import {prepareNumber,numberDeck,numberStop,readNumber} from './number.js'
import {operators,keyTravel,prepareOperation,operationStop,readOperation} from './operation.js'
import {prepareVariable,variableStop,cardStops,readVariable} from './variable.js'
import {captureOrder,scanComplete,operandPath,checkTrain} from './routing.js'
import {reading,readPhases,readStop,selectSign,checkSelection,stampStroke,stampFrame} from './finish.js'
import {resetPlan,resetFrame} from './reset.js'
import {checkCatch,rearm} from './limits.js'
import {comparison,compareStops,senseStop} from './comparator.js'
import {detectorPlan,testStops,testCounter,verifyReading,verifyCount} from './counter.js'
import {SteamDrive} from './steam.js'
import {columns, noteG, resolveCard, validate, expression} from './program.js'
import {timing, interlock, stops, readStops, pose} from './kinematics.js'
import { Bench } from './bench.js'
import {inspectTransmission,selectTransfer,signRow,transferFrame,settingRoute,settingFrame} from './transmission.js'
import {millStroke,millFrame,millStops} from './mill.js'
import {shiftFrame,shiftStops,station} from './decade.js'
import {pitch} from './contact.js'

const F=13, N=16
const zeros=n=>Array(n).fill(0)
const blank=n=>({digits:zeros(n), sign:1})
const empty=x=>!x.digits.some(Boolean)
function align(d,n,shift=0) {
  if(d.some((v,i)=>v && i+shift>=n)) throw Error('Wheel overflow')
  return Array.from({length:n},(_,i)=>d[i-shift]??0)
}

export function readout(axis, places=F) {
  const str=axis.digits.toReversed().join('').padStart(places+1,'0')
  const p=str.length-places
  return (axis.sign<0 && !empty(axis)?'-':'')+
    (places?str.slice(0,p).replace(/^0+(?=\d)/,'')+'.'+str.slice(p):str)
}
export function display10(axis){
  const d=axis.digits.toReversed()
  const rounded=d.splice(13)[0]>=5
  // Display only. Rounding within the machine uses a separate carry stroke.
  if(rounded) for(let i=d.length-1;i>=0;i--){
    if(++d[i]<10) break
    d[i]=0
    if(!i) d.unshift(1)
  }
  return readout({digits:d.reverse(),sign:axis.sign},10)
}

function turn(wheel,i,direction){
  const next=wheel.digits[i]+direction
  wheel.digits[i]=next===10?0:next===-1?9:next
  return next===10 || next===-1
}

function stroke(kind,axis,counts,options={}){
  return {kind,axis,counts,direction:kind==='subtract'||kind==='clear'?-1:1,...options}
}

function* clear(m,id){
  yield stroke('clear',id,null,{reset:resetPlan(id,m.axes[id],m.config.remove)})
}
function* transfer(m,from,to,restore=false){
  const src=m.axes[from]
  if(!empty(m.axes[to])) throw Error('Destination '+to+' must be cleared before transfer')
  const route=selectTransfer(from,to,restore,m.config.remove)
  yield stroke('read',to,null,{from,restore,sign:src.sign,route})
}

function transmit(m,s,t){
  // Solve every linkage before committing any detent on this shaft stop.
  const {rows}=transferFrame(s,t)
  const src=m.axes[s.from],dst=m.axes[s.axis]
  for(const [i,row] of rows.entries()){
    if(i===signRow){
      // A sign has just two detents, half a revolution apart.
      if(row.forward===5){dst.sign=-1;src.sign=row.restored===5?-1:1}
      continue
    }
    while(s.transferred[i]<Math.floor(row.forward)){
      if(turn(src,i,-1)||turn(dst,i,1))throw Error('Transfer beyond detent')
      s.transferred[i]++
    }
    while(s.restored[i]<Math.floor(row.restored)){
      if(turn(src,i,1))throw Error('Restore beyond detent')
      s.restored[i]++
    }
  }
}
// [CONCEIVED] One retained comb word releases exactly one shaft stroke.
// The local latches remember readings between strokes. Only a newly seated
// comb can choose the next stroke, including repetitions and the home exit.
function* calculate(m){
  const {I,J}=m.axes,remove=m.config.remove
  let choice,guard,result,order,counter,place,prior=null
  let swap=false,divisorRow=N-1,divisorShift=N
  while(m.barrel.command){
    const id=m.barrel.command,shift=station(m.lift)
    let s
    switch(id){
      case 1:case 2:case 3:case 4:
        choice=reading(m.axes,'signs',remove,operators[id-1])
        s=stroke('signs','I',zeros(N),{reading:choice})
        break
      case 5:case 12:case 19:case 28:{
        const bank=id===5?'I':'P',width=id===12
        const size=m.axes[bank].digits.length
        if(bank==='P'&&!width&&shift!==divisorShift+1)throw Error('Comparator decade out of register')
        const probe=comparison(m.axes,bank,place??size-1,bank==='P'?shift:0,prior,remove)
        if(width)probe.last=probe.place===F+N
        s=stroke(width?'width':'compare',bank,zeros(size),{probe,width})
        break
      }
      case 6:case 7:{
        const path=operandPath(choice,id===7)
        swap=path.swap
        const {driver,direction}=path
        s=stroke(id===6?'write':direction<0?'subtract':'add','A',[...m.axes[driver].digits],{driver,direction})
        break
      }
      case 8:case 15:case 20:{
        const axis=id===20?'Q':'J',row=id===15?divisorRow:shift
        const digits=m.axes[axis].digits
        counter=detectorPlan(axis,row,digits[row],id===15,remove)
        counter.trial=id===20
        if(counter.trial)counter.order=order
        s=stroke('sense',axis,zeros(digits.length),{counter})
        break
      }
      case 9:s=stroke('add','P',align(I.digits,32,shift),{driver:'I',shift,counter});break
      case 10:s=stroke('count','J',null,{direction:-1,counter});break
      case 11:s=stroke('shift','P',zeros(32),{shift:(shift+1)%N});break
      case 13:case 23:{
        const driver=id===13?'P':'Q',offset=driver==='P'?-F:-1
        s=stroke('write','A',align(m.axes[driver].digits,N,offset),{driver,shift:offset})
        break
      }
      case 14:case 24:{
        const axis=id===14?'P':'Q'
        guard=reading(m.axes,axis,remove)
        s=stroke('guard',axis,zeros(m.axes[axis].digits.length),{reading:guard})
        break
      }
      case 16:s=stroke('shift','P',zeros(32),{shift:F+1});break
      case 17:s=stroke('write','P',align(I.digits,32,F+1),{driver:'I',shift:F+1});break
      case 18:s=stroke('shift','P',zeros(32),{shift:divisorShift--});break
      case 21:s=stroke('subtract','P',align(J.digits,32,shift),{driver:'J',shift,counter});break
      case 22:s=stroke('count','Q',null,{counter});break
      case 25:s=stroke('add','A',null,{rounding:guard});break
      case 26:
        result=reading(m.axes,'zero',remove)
        s=stroke('zero','A',zeros(N),{reading:result,swap,signRequest:selectSign(choice,swap)})
        break
      case 27:s=stroke('stamp','A',zeros(N),{result,swap});break
      default:throw Error('Unassigned arithmetic track')
    }
    if(id>4)s.choice=choice
    s.barrel=barrelTurn(m.barrel,m.operation?.keys??m.serviceKeys,false,remove)
    yield s
    if(s.probe){
      const probe=s.probe
      if(s.width?probe.last:scanComplete(probe)){
        if(id===5)choice.order=probe.order
        else if(!s.width)order=probe.order
        place=prior=null
      }else{
        place=probe.place-1
        prior=probe.target
      }
    }
    if(id===15&&counter.blocked&&divisorRow--===0)throw Error('Division by zero')
    if(id===20&&!counter.ready)throw Error('Unreleased quotient catch')
  }
  if(!result?.ready)throw Error('Premature barrel return')
  return result.empty
}

// Isolated limit demonstrations use the same number-setting and arithmetic
// strokes. No card or saved programme is rewritten.
export const limitTrials={
  carry:{I:'999.9999999999999',op:'+',J:'0.0000000000001',label:'999.9999999999999 + 10⁻¹³'},
  product:{I:'999',op:'*',J:'2',label:'999 × 2'},
  quotient:{I:'1',op:'/',J:'0.001',label:'1 ÷ 0.001'}
}
function* programme(m,resume){
  const {bootstrap,cards}=m.config
  inspectTransmission(m.config.preload)
  const n0=bootstrap?1:4
  const trial=limitTrials[m.config.limitTrial]
  m.numbers=m.config.numberCards??numberDeck(bootstrap)
  if(!resume&&!trial)for(const [i,holes] of m.numbers.entries()){
    const numberPress=prepareNumber(holes,i+1,m.config.remove)
    yield stroke('number','A',zeros(N),{numberPress})
    const {axis,counts,sign}=readNumber(numberPress)
    if(!empty(m.axes[axis]))throw Error('Number destination '+axis+' must be empty')
    yield stroke('load',axis,counts,{sign,numberPress,setting:settingRoute(axis,m.config.remove)})
  }
  if(trial){
    m.serviceKeys=Array.from(operators,op=>op===trial.op?keyTravel:0)
    // Service trials set I and J directly, off the programme deck.
    for(const axis of ['I','J']){
      const [a,b='']=trial[axis].split('.')
      yield stroke('load',axis,(a.padStart(3,'0')+b.padEnd(F,'0')).split('').reverse().map(Number),{sign:1})
    }
    yield* calculate(m)
    throw Error('Expected end catch did not trip')
  }
  let {pc,n,repeat}=resume??{pc:1,n:n0,repeat:0}
  while(true){
    if(m.trace.length>=150) throw Error('Card loop limit')
    const card=resolveCard(cards[pc-1],n,repeat)
    // A card boundary is a complete restart point, before either operand moves.
    m.checkpoints.set(m.cycle,{pc,n,repeat,cycle:m.cycle,runUp:m.runUp,
      axes:structuredClone(m.axes),trace:m.trace.slice(),variable:m.variable,operation:m.operation})
    m.card=card
    const reader=prepareVariable(card,m.trace.at(-1)?.number??0,m.config.remove)
    const operation=prepareOperation(card,reader.prior,m.operation,m.config.remove)
    yield stroke('index','A',zeros(N),{card:pc,reader,operation})
    card.op=readOperation(operation)
    m.operation=operation
    // Only the latched pin pattern supplies addresses to the transfers.
    Object.assign(card,readVariable(reader))
    m.variable=reader
    yield* transfer(m,'V'+card.a.id,'I',card.a.restore)
    yield* transfer(m,'V'+card.b.id,'J',card.b.restore)
    const left=readout(m.axes.I),right=readout(m.axes.J)
    const op=operators[m.barrel.command-1]
    if(op!==readOperation(operation))throw Error('Wrong barrel entry')
    const zero=yield* calculate(m)
    const result=readout(m.axes.A)
    for(const [i,id] of card.dest.entries()) yield* transfer(m,'A','V'+id,i<card.dest.length-1)
    // Sweep the banks used by this card, including all-zero results.
    for(const id of ['I','J'])yield* clear(m,id)
    if(op==='*'||op==='/')yield* clear(m,'P')
    if(op==='/')yield* clear(m,'Q')
    if(pc===25) for(const id of [6,7,11]) yield* clear(m,'V'+id)
    m.trace.push({n,number:pc,expression:expression(card),left,right,result,cycle:m.cycle})
    // [HISTORICAL] Run-up tests for the three loop exits, and backing 13–23.
    m.runUp=zero
    if([7,12,23].includes(pc) && zero) pc=24
    else if(pc===23){pc=13;repeat++}
    else if(pc===25){
      if(n===4) break
      n=m.axes.V3.digits[F]
      if(n!==m.trace.at(-1).n+1) throw Error('Unexpected index on V3')
      repeat=0;pc=1
    }else pc++
  }
}

export class Machine {
  constructor(config={}) {
    this.config=structuredClone({mode:'note',left:'099999',right:'000001',op:'+',...config})
    this.config.cards??=noteG(config)
    validate(this.config.cards)
    this.reset()
  }
  reset(resume=null){
    if(!resume)this.checkpoints=new Map()
    const demo=this.config.mode==='carry'
    this.axes=Object.fromEntries(columns.map(id=>['V'+id,blank(N)]))
    Object.assign(this.axes,{I:blank(demo?6:N),J:blank(N),A:blank(demo?6:N),P:blank(32),Q:blank(N+1)})
    this.trace=[];this.cycle=0;this.phi=0;this.done=false;this.card=null;this.runUp=false
    this.variable=resume?.variable??null
    this.operation=resume?.operation??null
    this.barrel=home()
    this.serviceKeys=null
    this.lift=0
    this.fault=null
    if(resume){
      this.axes=structuredClone(resume.axes);this.trace=resume.trace.slice()
      this.cycle=resume.cycle;this.runUp=resume.runUp
    }
    this.failure=null
    this.bench=demo?new Bench(this.config):null
    this.steam=demo?null:new SteamDrive(this.config.remove)
    if(demo){
      this.stroke={kind:this.bench.sign>0?'add':'subtract',axis:'A',from:'I',restore:this.bench.restore}
      this.setBench(0)
      return
    }
    this.sequence=programme(this,resume)
    this.next()
  }
  setBench(phi){
    // The mechanical fixture owns its state. Sample the detents for the
    // inspector only after the complete drive path passed its checks.
    const frame=this.bench.solve(phi)
    this.frame=frame
    this.phi=phi
    this.axes.A.digits=frame.rows.map(r=>r.outputDigit)
    this.axes.I.digits=frame.rows.map(r=>r.inputDigit)
    this.stroke.warnings=frame.rows.map(r=>r.warningSet)
    this.stroke.sectors=frame.rows.map(r=>r.latched)
    if(phi===360){
      const {left,right}=this.config
      this.cycle=1;this.done=true
      this.trace.push({number:1,left,right,result:readout(this.axes.A,0),cycle:1})
    }
  }
  next(){
    const next=this.sequence.next()
    if(next.done){this.done=true;return}
    this.phi=0
    const s=this.stroke=next.value
    if(s.axis==='I'&&(s.route||s.kind==='load'))
      s.barrel=barrelTurn(this.barrel,this.operation?.keys??this.serviceKeys,true,this.config.remove)
    s.lift=this.lift
    s.offset=station(this.lift)
    if(s.kind==='shift')s.remove=this.config.remove
    s.start=[...this.axes[s.axis].digits]
    if(s.kind==='stamp')s.stamp=stampStroke(s,this.config.remove)
    if(['write','add','subtract','count'].includes(s.kind)){
      s.mill=millStroke(s,this.axes,this.config.remove)
      if(s.mill.route.direct)s.from=s.driver
    }
    s.origin=s.from?[...this.axes[s.from].digits]:null
    s.warnings=s.start.map(()=>false)
    s.sectors=s.start.map(()=>false)
    s.transferred=zeros(s.start.length)
    s.restored=zeros(s.start.length)
  }
  get position(){return (this.done?this.cycle-1:this.cycle)*360+this.phi}
  get view(){
    if(this.bench)return this.frame
    const f=pose(this.stroke,this.phi)
    f.barrel=barrelFrame(this.stroke.barrel,this.phi,this.barrel)
    // Count the driving members and loaded springs in the same relative
    // units as the rack indicator. These values are not shaft torque.
    const b=f.barrel
    b.keys??=f.operation?.keys??this.operation?.keys??this.serviceKeys
    // Both sets of knives follow the shaft, even when the spacers
    // leave their crossheads parked.
    const lifted=b.drive.lifts.filter(h=>h>0).length+b.drive.gear.throws.filter(h=>h>0).length
    f.active+=lifted+Number(b.drive.pressed)
    f.load+=lifted+Number(b.drive.pressed)
    if(this.stroke.barrel){
      const springs=b.travel?b.bits.toString(2).replaceAll('0','').length:0
      const moving=Number(b.moving||b.seat>0&&b.seat<1||b.bolt>0&&b.bolt<1)
      const gauges=b.drive.drive>0?4:0
      const register=Number(b.register.back>0)+Number(b.register.open>0)+Number(b.drive.engage>0)
      f.active+=springs+moving+gauges+register
      f.load+=springs+moving*(b.moving?3:1)+gauges+register
    }
    return f
  }
  get nextStop(){
    const ordinary=(this.bench?.stops??(this.stroke.reader||this.stroke.kind==='number'?cardStops:this.stroke.reading?readPhases:this.stroke.stamp?millStops:this.stroke.kind==='sense'?testStops:this.stroke.probe?compareStops:this.stroke.kind==='shift'?shiftStops:this.stroke.mill?millStops:this.stroke.route||this.stroke.reset?readStops:stops)).find(p=>p>this.phi)
    const plan=this.stroke.barrel
    if(!plan||this.phi>=360)return ordinary
    return Math.min(ordinary,driveStops[Number(plan.late)].find(p=>p>this.phi))
  }
  tick(phi){
    const s=this.stroke,t=timing(phi,s.kind),axis=this.axes[s.axis]
    interlock(t)
    // A lost output must stop the current stroke before any wheel moves.
    if(this.card&&!s.reader&&readOperation(this.operation,phi)!==this.card.op)
      throw Error('Mill selection changed during the operation')
    proveBarrel(s,this.barrel,phi)
    if(s.choice||s.rounding||s.stamp)checkSelection(s,phi)
    if(s.numberPress)numberStop(s,phi)
    if(s.setting){
      const {rows}=settingFrame(s,t)
      for(const [i,row] of rows.entries()){
        if(i===signRow){
          if(row.forward===5)axis.sign=-1
          continue
        }
        if(axis.digits[i]!==s.transferred[i])throw Error('Setting wheel moved outside drive')
        while(s.transferred[i]<Math.floor(row.forward)){
          if(turn(axis,i,1))throw Error('Setting wheel beyond stop')
          s.transferred[i]++
        }
      }
    }else if(s.reader){
      variableStop(s.reader,phi)
      operationStop(s.operation,phi,s.reader)
    }
    else if(s.reset){
      const {rows}=resetFrame(s,t)
      if(axis.digits.some((d,i)=>d!==s.start[i]-s.transferred[i]))throw Error('Reset wheel moved outside drive')
      for(const [i,r] of rows.entries()){
        if(i<axis.digits.length)axis.digits[i]=r.digit
        else if(r.value===0)axis.sign=1
        s.transferred[i]=Math.floor(r.moved)
      }
    }else if(s.reading)readStop(s.reading,phi,this.axes,s.choice,s.swap)
    else if(s.stamp){
      const f=stampFrame(s,t,true)
      if(phi===145&&Math.round(f.signSteps)===5)axis.sign=-1
    }else if(s.kind==='sense'){
      if(!s.counter.divisor&&station(this.lift)!==s.counter.row)throw Error('Counter decade out of register')
      testCounter(s.counter,phi,axis.digits[s.counter.row])
      if(s.counter.trial&&phi>=180)checkCatch(s,phi,this.view,this.config.remove,this.steam)
    }else if(s.probe){
      if(s.axis==='P'&&station(this.lift)!==s.probe.offset)throw Error('Comparator decade out of register')
      senseStop(s.probe,phi,this.axes)
      if(!s.width&&phi===270)s.probe.order=captureOrder(s.probe)
      if(s.width&&phi>=180)checkCatch(s,phi,this.view,this.config.remove,this.steam)
    }
    else if(s.kind==='shift'){
      const frame=shiftFrame(s,phi)
      if(phi===315&&frame.locked)this.lift=frame.lift
    }
    else if(s.route) transmit(this,s,t)
    else if(s.mill){
      checkTrain(s,phi)
      // No partially committed cage if the last wire or key is missing.
      if(s.counter&&s.kind!=='count')verifyReading(s.counter,phi)
      const frame=millFrame(s,t,true)
      if(s.kind==='count')verifyCount(s,phi,frame.rows)
      if(frame.probe?.port&&phi<=36){
        const plan=s.mill.plan
        this.axes[plan.port].digits=plan.keys.map((x,i)=>{
          const teeth=frame.probe.dx[i]/pitch
          return Math.round(x/pitch)-(phi<21?Math.floor(teeth+1e-8):Math.ceil(teeth-1e-8))
        })
      }
      if(s.rounding&&phi===165)s.rounding.used=true
      for(const [i,r] of frame.rows.entries()){
        axis.digits[i]=r.digit
        if(s.from)this.axes[s.from].digits[i]=r.sourceDigit
        s.transferred[i]=Math.floor(r.moved)
        s.warnings[i]=!!r.warning
        s.sectors[i]=!!r.latched
      }
      checkCatch(s,phi,frame,this.config.remove,this.steam)
    }
    else if(s.kind==='load'&&t.travel&&phi<=180){
      if(s.sign&&t.travel>=5-1e-9)axis.sign=s.sign
      const moved=Math.floor(t.travel+1e-9)
      for(let i=0;i<s.counts.length;i++){
        if(s.counts[i]<moved || s.transferred[i]>=moved) continue
        if(!t.clutch) throw Error('Uncoupled rack')
        if(turn(axis,i,s.direction))throw Error('Unexpected rollover')
        s.transferred[i]++
      }
    }
    barrelStop(this,s,phi)
    if(phi===360){
      if(s.kind==='load'&&empty(axis))axis.sign=1
      if(s.from && empty(this.axes[s.from])) this.axes[s.from].sign=1
      this.cycle++;this.next()
    }
  }
  drive(seconds,speed,admit){
    if(!this.steam)throw Error('The bench has its own handwheel')
    if(!Number.isFinite(seconds)||seconds<0||!Number.isFinite(speed)||speed<0)
      throw RangeError('Invalid drive interval')
    const opening=this.steam.update(seconds,admit&&!this.done&&!this.fault)
    if(this.steam.valve)this.advance(360*seconds*speed,false,opening)
    return this
  }
  advance(degrees,pulse=true,opening){
    if(this.fault) throw Error(this.fault)
    if(!Number.isFinite(degrees)||degrees<0) throw RangeError('Invalid phase increment')
    try{
      const travel=this.steam?this.steam.transmit(this.phi,degrees,pulse,opening):degrees
      const target=this.position+travel
      while(target>this.position && !this.done){
        const stop=this.nextStop
        if(this.bench){
          this.setBench(target<stop-1e-9?target:stop)
          continue
        }
        if(target<this.cycle*360+stop-1e-9){this.phi=target-this.cycle*360;break}
        this.phi=stop
        this.tick(stop)
      }
    }catch(e){this.fault=e.message;this.failure=e;throw e}
    finally{if(this.done||this.fault)this.steam?.close()}
    return this
  }
  step(level='tooth'){
    if(this.done) return this
    if(level==='tooth') return this.advance(this.nextStop-this.phi)
    const before=this.trace.length
    do { this.advance(360-this.phi) }
    while(level==='card'&&!this.done&&this.trace.length===before)
    return this
  }
  run(){while(!this.done)this.step('cycle');return this}
  rearm(travel){return rearm(this,travel)}
  snapshot(){return structuredClone({config:this.config,position:this.position,steam:this.steam,recovery:this.stroke.recovery})}
  restore({config,position,steam,recovery}){
    this.config=structuredClone(config)
    this.reset()
    try{this.advance(position)}catch(e){
      if(e.kind!=='limit'||(!steam?.tripped&&!recovery))throw e
      if(recovery)this.rearm(recovery.position)
    }
    if(steam&&this.steam)Object.assign(this.steam,structuredClone(steam))
    return this
  }
  seek(position){
    const point=[...this.checkpoints.values()].findLast(c=>c.cycle*360<=position)
    if(this.fault||position<this.position||(point && point.cycle>this.cycle)){
      const saved=this.checkpoints
      this.reset(point)
      this.checkpoints=saved
    }
    return this.advance(position-this.position)
  }
}
