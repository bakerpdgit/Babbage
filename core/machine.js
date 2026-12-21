// [CONCEIVED] Ideal mechanical linkages. Only pitch and sector events below
// change a digit. All programme arithmetic is built out of these strokes.
import {columns, noteG, resolveCard, validate, expression} from './program.js'
import {timing, interlock, stops, readStops, pose} from './kinematics.js'
import { Bench } from './bench.js'
import {inspectTransmission,selectTransfer,signRow,transferFrame} from './transmission.js'
import {millStroke,millFrame,millStops} from './mill.js'
import {shiftFrame,shiftStops,station} from './decade.js'
import {pitch} from './contact.js'

const F=13, N=16
const zeros=n=>Array(n).fill(0)
const blank=n=>({digits:zeros(n), sign:1})
const empty=x=>!x.digits.some(Boolean)
const compare=(a,b)=>{
  for(let i=a.length-1;i>=0;i--) if(a[i]!==b[i]) return a[i]>b[i]?1:-1
  return 0
}
const unit=(n,i)=>{const d=zeros(n);d[i]=1;return d}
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
  const axis=m.axes[id]
  if(!empty(axis)) yield stroke('clear',id,[...axis.digits])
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
function* roundToOutput(m,id,discard,sign){
  const src=m.axes[id].digits
  yield stroke('write','A',align(src,N,-discard),{sign,driver:id,shift:-discard})
  if(src[discard-1]>=5) yield stroke('add','A',unit(N,0),{sign,rounding:true})
}

function* calculate(m,op){
  const {I,J}=m.axes
  const sign=I.sign===J.sign?1:-1
  if(op==='+'||op==='-'){
    const other=op==='-'?-J.sign:J.sign
    const add=other===I.sign
    const swap=!add && compare(I.digits,J.digits)<0
    const first=swap?'J':'I', second=swap?'I':'J'
    const outSign=swap?other:I.sign
    yield stroke('write','A',[...m.axes[first].digits],{sign:outSign,driver:first})
    yield stroke(add?'add':'subtract','A',[...m.axes[second].digits],{sign:outSign,driver:second})
  }else if(op==='*'){
    // [HISTORICAL] Repeated addition at successive decade offsets.
    // J is a consumable multiplier. Each turn ratchets its active wheel back.
    for(let i=0;i<N;i++){
      if(i) yield stroke('shift','P',zeros(32),{shift:i})
      while(J.digits[i]){
        yield stroke('add','P',align(I.digits,32,i),{driver:'I',shift:i})
        yield stroke('count','J',unit(N,i),{direction:-1})
      }
    }
    yield stroke('shift','P',zeros(32),{shift:0})
    yield* roundToOutput(m,'P',F,sign)
  }else{
    if(empty(J)) throw Error('Division by zero')
    // [CONCEIVED] 32-wheel remainder, shifted divisor and one guard place.
    // Compare leading wheels before each trial; no native division of values.
    yield stroke('shift','P',zeros(32),{shift:F+1})
    yield stroke('write','P',align(I.digits,32,F+1),{driver:'I',shift:F+1})
    const divisor=align(J.digits,32)
    for(let i=N;i>=0;i--){
      yield stroke('shift','P',zeros(32),{shift:i})
      const trial=align(divisor,32,i)
      while(compare(m.axes.P.digits,trial)>=0){
        if(m.axes.Q.digits[i]===9) throw Error('Quotient overflow')
        yield stroke('subtract','P',trial,{driver:'J',shift:i})
        yield stroke('count','Q',unit(N+1,i))
      }
    }
    yield* roundToOutput(m,'Q',1,sign)
  }
}

function* programme(m,resume){
  const {bootstrap,cards}=m.config
  inspectTransmission(m.config.preload)
  const n0=bootstrap?1:4
  const constants={V1:'1',V2:'2',V3:String(n0)}
  if(!bootstrap) Object.assign(constants,{V21:'0.1666666666667',V22:'-0.0333333333333',V23:'0.0238095238095'})
  if(!resume) for(const [axis,value] of Object.entries(constants)){
    const [a,b='']=value.replace('-','').split('.')
    const counts=(a.padStart(3,'0')+b.padEnd(F,'0')).split('').reverse().map(Number)
    yield stroke('load',axis,counts,{sign:value.startsWith('-')?-1:1})
  }
  let {pc,n,repeat}=resume??{pc:1,n:n0,repeat:0}
  while(true){
    if(m.trace.length>=150) throw Error('Card loop limit')
    const card=resolveCard(cards[pc-1],n,repeat)
    // A card boundary is a complete restart point, before either operand moves.
    m.checkpoints.set(m.cycle,{pc,n,repeat,cycle:m.cycle,runUp:m.runUp,
      axes:structuredClone(m.axes),trace:m.trace.slice()})
    m.card=card
    yield stroke('index','A',zeros(N),{card:pc})
    yield* transfer(m,'V'+card.a.id,'I',card.a.restore)
    yield* transfer(m,'V'+card.b.id,'J',card.b.restore)
    const left=readout(m.axes.I),right=readout(m.axes.J)
    yield* calculate(m,card.op)
    const result=readout(m.axes.A), zero=empty(m.axes.A)
    for(const [i,id] of card.dest.entries()) yield* transfer(m,'A','V'+id,i<card.dest.length-1)
    for(const id of ['I','J','P','Q']) yield* clear(m,id)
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
    this.lift=0
    this.fault=null
    if(resume){
      this.axes=structuredClone(resume.axes);this.trace=resume.trace.slice()
      this.cycle=resume.cycle;this.runUp=resume.runUp
    }
    this.failure=null
    this.bench=demo?new Bench(this.config):null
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
    s.lift=this.lift
    s.offset=station(this.lift)
    if(s.kind==='shift')s.remove=this.config.remove
    s.start=[...this.axes[s.axis].digits]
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
  get view(){return this.bench?this.frame:pose(this.stroke,this.phi)}
  get nextStop(){return (this.bench?.stops??(this.stroke.kind==='shift'?shiftStops:this.stroke.mill?millStops:this.stroke.route?readStops:stops)).find(p=>p>this.phi)}
  tick(phi){
    const s=this.stroke,t=timing(phi,s.kind),axis=this.axes[s.axis]
    interlock(t)
    if(s.kind==='shift'){
      const frame=shiftFrame(s,phi)
      if(phi===315&&frame.locked)this.lift=frame.lift
    }
    else if(s.route) transmit(this,s,t)
    else if(s.mill){
      // No partially committed cage if the last wire or key is missing.
      const frame=millFrame(s,t,true)
      if(frame.probe?.port&&phi<=36){
        const plan=s.mill.plan
        this.axes[plan.port].digits=plan.keys.map((x,i)=>{
          const teeth=frame.probe.dx[i]/pitch
          return Math.round(x/pitch)-(phi<21?Math.floor(teeth+1e-8):Math.ceil(teeth-1e-8))
        })
      }
      if(s.sign&&phi>=30)axis.sign=s.sign
      for(const [i,r] of frame.rows.entries()){
        axis.digits[i]=r.digit
        if(s.from)this.axes[s.from].digits[i]=r.sourceDigit
        s.transferred[i]=Math.floor(r.moved)
        s.warnings[i]=!!r.warning
        s.sectors[i]=!!r.latched
      }
    }
    else if(t.travel && phi<=180){
      if(s.sign) axis.sign=s.sign
      const moved=Math.round(t.travel)
      for(let i=0;i<s.counts.length;i++){
        if(s.counts[i]<moved || s.transferred[i]>=moved) continue
        if(!t.clutch) throw Error('Uncoupled rack')
        if(turn(axis,i,s.direction))throw Error('Unexpected rollover')
        s.transferred[i]++
      }
    }
    if(phi===360){
      if(empty(axis)) axis.sign=1
      if(s.from && empty(this.axes[s.from])) this.axes[s.from].sign=1
      this.cycle++;this.next()
    }
  }
  advance(degrees){
    if(this.fault) throw Error(this.fault)
    if(!Number.isFinite(degrees)||degrees<0) throw RangeError('Invalid phase increment')
    try{
      const target=this.position+degrees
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
  snapshot(){return structuredClone({config:this.config,position:this.position})}
  restore({config,position}){this.config=structuredClone(config);this.reset();return this.advance(position)}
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
