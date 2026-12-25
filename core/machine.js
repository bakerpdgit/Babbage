// [CONCEIVED] Ideal mechanical linkages. Only pitch and sector events below
// change a digit. All programme arithmetic is built out of these strokes.
import {driveStops} from './barrel-drive.js'
import {home,barrelTurn,proveBarrel,barrelStop,barrelFrame} from './barrel.js'
import {prepareNumber,numberDeck,numberStop,numberFrame,readNumber,loadStops,closeDeck,last} from './number.js'
import {operators,keyTravel,prepareOperation,operationStop,readOperation,outputs} from './operation.js'
import {prepareVariable,punchVariable,variableStop,cardStops,readerFrame,face} from './variable.js'
import {engaged,hooked,gear,prepareJudge,judgeStop,judgeFrame,landingFrame,prepareLanding,landingStop,thrown,restBacking,start,direction} from './backing.js'
import {engaged as seated,follow,single,latched,start as home0,decide,flats,supervisorFrame} from './supervisor.js'
import {pressed,command,settled,fresh,latches} from './command.js'
import {parked,plates,prepareAddress,prepareClearing,prepareSetting,addressStop,restFrame,selected,pressBar} from './address.js'
import {counted,countFrame,rest} from './countdown.js'
import {free,packs} from './keys.js'
import {inserted,remaining} from './spacers.js'
import {captureOrder,checkTrain} from './routing.js'
import {readPhases,readStop,checkSelection,stampStroke,stampFrame} from './finish.js'
import {resetPlan,resetFrame} from './reset.js'
import {blankSheet,preparePrint,printStop,printStops} from './printer.js'
import {checkCatch,rearm} from './limits.js'
import {compareStops,senseStop} from './comparator.js'
import {testStops,testCounter,verifyReading,verifyCount} from './counter.js'
import {SteamDrive} from './steam.js'
import {MechanicalFault} from './fault.js'
import {settle,cardStroke} from './card-drive.js'
import {joined} from './transfer-drive.js'
import {columns, noteG, validate, expression, controls, controlWord} from './program.js'
import {timing, interlock, stops, readStops, pose} from './kinematics.js'
import { Bench } from './bench.js'
import {checkNames} from './parts.js'
import {inspectTransmission,selectTransfer,signRow,transferFrame,settingRoute,settingFrame} from './transmission.js'
import {millStroke,millFrame,millStops} from './mill.js'
import {shiftFrame,shiftStops,station} from './decade.js'
import {pitch} from './contact.js'

const F=13, N=16
const settingStops=loadStops(),printing=printStops()
// For the caption only: will this sheet stop the prism?
const lands=(holes,run)=>holes[6*controlWord+controls.indexOf(run>0?'landF':'landB')]
const zeros=n=>Array(n).fill(0)
const blank=n=>({digits:zeros(n), sign:1})
const empty=x=>!x.digits.some(Boolean)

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

// A sign has just two detents, half a revolution apart. A wheel which was
// turned too far falls into the nearer one.
const signAt=steps=>Math.abs((steps%10+10)%10-5)<2.5?-1:1
function transmit(m,s,t){
  // Solve every linkage before committing any detent on this shaft stop.
  const {rows}=transferFrame(s,t),faulty=s.route.remove.length>0
  const src=m.axes[s.from],dst=m.axes[s.axis]
  const follow=(wheel,i,steps,done,way)=>{
    while(done[i]<Math.floor(steps)){
      if(turn(wheel,i,way)&&!faulty)throw Error('Transfer beyond detent')
      done[i]++
    }
  }
  for(const [i,row] of rows.entries()){
    if(i===signRow){
      if(!faulty){if(row.forward===5){dst.sign=-1;src.sign=row.restored===5?-1:1}}
      else if(t.phi===180||t.phi>=315){dst.sign=signAt(s.wasNegative*5+row.forward);src.sign=signAt(row.source)}
      continue
    }
    follow(src,i,row.spent,s.spent,-1)
    follow(dst,i,row.forward,s.transferred,1)
    follow(src,i,row.restored,s.restored,1)
  }
}
// Isolated limit demonstrations use the same number-setting and arithmetic
// strokes. No card or saved programme is rewritten.
export const limitTrials={
  carry:{I:'999.9999999999999',op:'+',J:'0.0000000000001',label:'999.9999999999999 + 10⁻¹³'},
  product:{I:'999',op:'*',J:'2',label:'999 × 2'},
  quotient:{I:'1',op:'/',J:'0.001',label:'1 ÷ 0.001'}
}
// One stroke for each rail of the supervising barrel which couples a drive.
// Every function takes its orders from rails, latches and holes. None of
// them knows which card or which flat is in force.
const works={
  // The rack turns the prisms by one face. The chain runs over the cards
  // between, forwards or backwards, and past its own seam, for as long as
  // the run rocker holds the supervising barrel on this flat.
  card(m){
    const {cards,remove}=m.config,at=m.variable?.number??0
    if(m.passed++>2*cards.length)throw Error('No landing card')
    const step=direction(m.backing,remove),next=face(at+step,cards.length)
    m.card=cards[next-1]
    const reader=prepareVariable(m.card,at,remove,step,cards.length,
      m.variable??{holes:punchVariable(cards[face(at,cards.length)-1])})
    const operation=prepareOperation(m.card,at,m.operation,remove,step,cards.length)
    return [stroke('index','A',zeros(N),{card:next,reader,operation,landing:prepareLanding(m.backing,remove),
      passing:!!m.backing.run&&!lands(reader.holes,m.backing.run)}),()=>{
      m.card={...m.card,op:readOperation(operation)}
      m.operation=operation
      m.variable=reader
      if(!m.backing.run)m.note.n=m.axes.V3.digits[F]
    }]
  },
  // The sensing pins drop into a number card and the stops follow them.
  number(m){
    const at=m.press?.number??0,holes=m.numbers[at]
    if(!holes)throw Error('No number card at the prism')
    const numberPress=prepareNumber(holes,at+1,m.config.remove)
    return [stroke('number','A',zeros(N),{numberPress,address:prepareSetting(m.store,m.axes.V3.digits[F],m.config.remove)}),
      ()=>{m.press=numberPress}]
  },
  load(m){
    if(!m.press)throw Error('No number is held for the Store')
    const {counts,sign}=readNumber(m.press),axis='V'+selected(m.store).id
    if(!empty(m.axes[axis]))throw Error('Number destination '+axis+' must be empty')
    return [stroke('load',axis,counts,{sign,numberPress:m.press,setting:settingRoute(axis,m.config.remove,m.store)})]
  },
  // The feelers move on to the next word of the card and leave one plate in
  // the Store selector.
  address(m){
    if(!m.variable)throw Error('No variable card under the pins')
    const tips=readerFrame(m.variable,360).tips
    return [stroke('address','A',zeros(N),{address:prepareAddress(m.store,tips,m.axes.V3.digits[F],m.config.remove)})]
  },
  // The plate chooses the column. A bank rail chooses the other end.
  transfer(m,r){
    const {id,restore}=selected(m.store),[bank,other]=['I','J','A'].filter(k=>r[k])
    if(!bank||other)throw Error(bank?'Digit racks between two registers':'Digit racks without a register')
    const [from,to]=bank==='A'?['A','V'+id]:['V'+id,bank]
    if(!empty(m.axes[to]))throw Error('Destination '+to+' must be cleared before transfer')
    const route=selectTransfer(from,to,restore,m.config.remove,m.store)
    const s=stroke('read',to,null,{from,restore,sign:m.axes[from].sign,route})
    if(r.entry)s.barrel=barrelTurn(m.barrel,outputs(m.operation),true,m.config.remove,m.config.slack)
    if(bank==='A')m.note.dest.push(id)
    else m.note[bank==='I'?'a':'b']={id,restore}
    return [s]
  },
  // Each seated word of the programme barrel makes one stroke of the Mill.
  mill(m){
    if(!m.barrel.command)throw Error('Premature barrel return')
    if(!m.note.op){
      const op=operators[m.barrel.command-1]
      if(m.operation&&!m.config.remove?.length&&op!==readOperation(m.operation))throw Error('Wrong barrel entry')
      Object.assign(m.note,{op,left:readout(m.axes.I),right:readout(m.axes.J)})
    }
    // The keys of the plungers let some rails go in, and these make the stroke.
    const {remove=[]}=m.config,r=pressed(m.barrel.command,remove),set=inserted(free(r,latches(m.work),remove),m.spacers,remove)
    const s=command(m,r,set,packs(r,remove),stroke),entry=s.kind==='signs'
    s.plungers=r
    s.rails=set
    for(const p of [s.probe,s.counter,s.reading])if(p)p.rails=s.rails
    if(!entry)s.choice=m.work.choice
    s.barrel=barrelTurn(m.barrel,outputs(m.operation)??m.serviceKeys,false,m.config.remove,m.config.slack)
    return [s,()=>{
      settled(m,s,r)
      m.spacers=remaining(s.rails,s.probe??s.counter??s.reading,m.config.remove)
      if(s.kind==='zero')m.backing=thrown(m.backing,m.work.result.empty,m.config.remove)
      if(!m.barrel.command){
        if(!m.work.result?.ready)throw Error('Premature barrel return')
        m.note.result=readout(m.axes.A)
      }
    }]
  },
  clear(m,r){
    const id=Object.keys(r).find(k=>k.startsWith('clear')).slice(5)
    return [stroke('clear',id,null,{reset:resetPlan(id,m.axes[id],m.config.remove)})]
  },
  // The racks carry the types. The accumulator lends each rack its figure
  // for one stroke, and the paper keeps the line.
  printer(m,r){
    if(!r.A||r.I||r.J)throw Error('No figure for the types')
    const print=preparePrint(m.printer,m.axes.A,m.config.remove)
    return [stroke('print','A',zeros(N),{print}),()=>{m.printer=print.result}]
  },
  // The control holes of the card decide. No row is named here.
  judge(m){
    if(!m.variable)throw Error('No variable card under the pins')
    const {n,a,b,op,left,right,result,dest}=m.note,{remove}=m.config,index=m.axes.V3.digits[F]
    m.trace.push({n,number:m.variable.number,expression:a&&b&&op?expression({a,b,op,dest}):'',left,right,result,cycle:m.cycle})
    m.note={dest:[]};m.passed=0
    return [stroke('judge','A',zeros(N),{address:prepareClearing(m.store,index,remove),
      judge:prepareJudge(m.backing,readerFrame(m.variable,360).tips,index,remove)})]
  }
}
// What the feelers of the supervising barrel find late in a stroke. The run
// rocker and the drum of the programme barrel have then come to rest.
export function conditions(m){
  const {remove}=m.config,keys=outputs(m.operation)??[],tips=m.variable&&readerFrame(m.variable,360).tips,s=m.stroke
  // The rocker as it stands, not as it will be recorded at the turn's end.
  const {run}=s.judge?judgeFrame(s.judge,decide):s.landing?landingFrame(s.landing,decide,readerFrame(s.reader,decide).tips):m.backing
  return {run:Math.abs(run)>.5,mill:(s.barrel?barrelFrame(s.barrel,decide,m.barrel):m.barrel).address!==0,more:m.store.restore===1,
    number:!m.supervisor.end,sweep:!!tips&&engaged(tips,'sweep',remove),print:!!tips&&hooked(tips,'print')===gear.wire,
    long:!!(keys[2]||keys[3]),divide:!!keys[3]}
}
// The same feelers for the drawing, as fractions of their travel.
function supervised(m,f){
  const s=m.stroke,{remove}=m.config,p=s.supervisor??{flat:m.supervisor.flat,remove,rails:{}}
  const keys=(f.barrel.keys??[]).map(x=>x/keyTravel),tips=(f.reader??f.held)?.tips,part=x=>Math.min(1,Math.abs(x??0))
  const feel={run:part(f.backing?.run),mill:part(f.barrel.position),more:Number(m.store.restore===1),number:Number(!m.supervisor.end),
    long:Math.max(keys[2]??0,keys[3]??0),divide:keys[3]??0,sweep:Number(!!tips&&engaged(tips,'sweep',remove)),print:tips?hooked(tips,'print')/gear.wire:0}
  const back=p.rails.backMore&&feel.more>.5||p.rails.backNumber&&feel.number>.5
  const frame=supervisorFrame(p,m.phi),{ring}=flats[p.flat]??{}
  // A finger in its notch holds its bolt out until the bail has lifted it.
  if(ring in feel&&m.phi<decide)feel[ring]=Math.max(feel[ring],Math.min(1,20*(1-frame.finger)))
  return {...frame,rails:p.rails,soon:p.next&&seated(p.next.flat,remove),feel,back:!!back}
}
function* programme(m,resume){
  inspectTransmission(m.config.preload)
  const trial=limitTrials[m.config.limitTrial]
  if(trial){yield* service(m,trial);return}
  let idle=0
  while(true){
    if(m.trace.length>=(m.config.cardLimit??150))throw Error('Card loop limit')
    const {remove}=m.config,{flat,stuck}=m.supervisor=latched(m.supervisor,false,m.config.remove),rails=seated(flat,remove,stuck)
    // A card boundary is a complete restart point, before either operand moves.
    if(rails.card&&!m.passed)m.checkpoints.set(m.cycle,m.point={pc:m.checkpoints.get(m.cycle)?.pc,cycle:m.cycle,backing:m.backing,store:m.store,counts:m.counts,spacers:m.spacers,supervisor:m.supervisor,
      axes:structuredClone(m.axes),trace:m.trace.slice(),variable:m.variable,operation:m.operation,press:m.press,printer:m.printer})
    const id=single(rails)?.replace(/^clear.+/,'clear'),[s,after]=id&&works[id](m,rails)||[stroke('idle','A',zeros(N))]
    if(id)idle=0
    else if(idle++>40)throw Error('The shaft turns, but no stroke is coupled')
    s.supervisor={flat,remove,rails}
    // The held press still has its pins down, and the load rail lets the
    // end pin trip its latch.
    if(rails.load)m.supervisor=latched(m.supervisor,last(m.press),remove)
    yield s
    after?.()
    if(rails.card&&!m.backing.run&&m.point)m.point.pc=m.variable.number
    m.supervisor={...m.supervisor,flat:s.supervisor.next.flat,stuck:s.supervisor.next.stuck}
    if(m.steam.tripped)return
  }
}
// The service bench sets I and J by hand and presses one operation key.
function* service(m,trial){
  m.serviceKeys=Array.from(operators,op=>op===trial.op?keyTravel:0)
  for(const axis of ['I','J']){
    const [a,b='']=trial[axis].split('.')
    const s=stroke('load',axis,(a.padStart(3,'0')+b.padEnd(F,'0')).split('').reverse().map(Number),{sign:1})
    if(axis==='I')s.barrel=barrelTurn(m.barrel,m.serviceKeys,true,m.config.remove,m.config.slack)
    yield s
  }
  while(m.barrel.command){
    const [s,after]=works.mill(m)
    yield s
    after()
  }
  throw Error('Expected end catch did not trip')
}

export class Machine {
  constructor(config={}) {
    this.config=structuredClone({mode:'note',left:'099999',right:'000001',op:'+',...config})
    this.config.cards??=noteG(config)
    validate(this.config.cards)
    if(this.config.mode!=='carry')checkNames(this.config.remove)
    this.reset()
  }
  reset(resume=null){
    if(!resume)this.checkpoints=new Map()
    const demo=this.config.mode==='carry'
    this.axes=Object.fromEntries(columns.map(id=>['V'+id,blank(N)]))
    Object.assign(this.axes,{I:blank(demo?6:N),J:blank(N),A:blank(demo?6:N),P:blank(32),Q:blank(N+1)})
    this.trace=[];this.cycle=0;this.phi=0;this.done=false;this.card=null
    this.backing=resume?.backing??start()
    this.variable=resume?.variable??null
    this.operation=resume?.operation??null
    this.store=resume?.store??parked()
    this.barrel=home()
    this.serviceKeys=null
    this.supervisor=resume?.supervisor??home0()
    this.counts=resume?.counts??rest()
    this.spacers=resume?.spacers??{}
    this.press=resume?.press??null
    this.printer=resume?.printer??blankSheet()
    this.numbers=demo?[]:closeDeck(this.config.numberCards??numberDeck(this.config.bootstrap))
    this.work=fresh();this.note={dest:[]};this.passed=0;this.point=null
    this.lift=0
    this.fault=null
    if(resume){
      this.axes=structuredClone(resume.axes);this.trace=resume.trace.slice()
      this.cycle=resume.cycle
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
    // The clicks keep what the pawls of the counting wheels have done.
    if(this.phi===360&&!this.bench){
      const s=this.stroke,c=s.counted=counted(this.counts,s,this.config.remove)
      this.counts=Object.fromEntries(Object.entries(c).map(([id,w])=>[id,w.to]))
    }
    const next=this.sequence.next()
    if(next.done){this.done=true;return}
    this.phi=0
    const s=this.stroke=next.value
    s.lift=this.lift
    s.offset=station(this.lift)
    if(s.kind==='shift')s.remove=this.config.remove
    s.start=[...this.axes[s.axis].digits]
    if(s.kind==='stamp'){
      s.stamp=stampStroke(s,this.config.remove)
      s.stamp.route.rails=s.rails
    }
    if(['write','add','subtract','count'].includes(s.kind)){
      s.mill=millStroke(s,this.axes,this.config.remove)
      s.mill.route.rails=s.rails
      if(s.mill.route.direct)s.from=s.driver
    }
    s.origin=s.from?[...this.axes[s.from].digits]:null
    s.warnings=s.start.map(()=>false)
    s.sectors=s.start.map(()=>false)
    s.transferred=zeros(s.start.length)
    s.restored=zeros(s.start.length)
    s.spent=zeros(s.start.length)
    s.wasNegative=Number(this.axes[s.axis].sign<0) // the receiver keeps a sign which was not cleared
  }
  get position(){return (this.done?this.cycle-1:this.cycle)*360+this.phi}
  get view(){
    if(this.bench)return this.frame
    const f=pose(this.stroke,this.phi)
    f.barrel=barrelFrame(this.stroke.barrel,this.phi,this.barrel)
    // Between card strokes the catch keeps the pins in the card.
    if(!f.reader&&this.variable)f.held=readerFrame(this.variable,360)
    f.backing??=restBacking(this.backing,f.held?.tips??f.reader?.tips,this.config.remove)
    f.address??=restFrame(this.store,this.stroke.reader?'card':'rest',this.phi,this.config.remove)
    f.address.press=[this.stroke.route,this.stroke.setting].map(r=>r?.store&&pressBar(r.store,this.phi,this.config.remove)||0).find(Boolean)??0
    const b=f.barrel
    b.keys??=f.operation?.keys??this.operation?.keys??this.serviceKeys
    f.supervisor=supervised(this,f)
    f.counts=countFrame(counted(this.counts,this.stroke,this.config.remove),this.phi)
    // Count the driving members and loaded springs in the same relative
    // units as the rack indicator. These values are not shaft torque.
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
    const stop=this.#stop
    return this.phi<decide&&stop>decide&&this.stroke.supervisor?decide:stop
  }
  get #stop(){
    const ordinary=(this.bench?.stops??(this.stroke.reader||this.stroke.address?cardStops:this.stroke.numberPress?settingStops:this.stroke.print?printing:this.stroke.reading?readPhases:this.stroke.stamp?millStops:this.stroke.kind==='sense'?testStops:this.stroke.probe?compareStops:this.stroke.kind==='shift'?shiftStops:this.stroke.mill?millStops:this.stroke.route||this.stroke.reset?readStops:stops)).find(p=>p>this.phi)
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
    if(phi===360)settle(cardStroke(s),this.config.remove)
    if(s.numberPress)numberStop(s,phi)
    if(s.address){
      const order=s.judge&&judgeStop(s.judge,phi)
      addressStop(s.address,phi,s.numberPress&&numberFrame(s.numberPress,false,phi).slides,order?.released)
      if(phi===360)this.store=s.address.result
      // The flywheel carries the engine on to the end of this turn.
      if(order&&phi===150)this.steam.trip(order.trip,210)
      if(order&&phi===360)this.backing=s.judge.result
    }
    if(s.setting){
      // A complete engine proves that each rack met its stop. Nothing does so
      // in a faulty one: the wrong figure goes into the Store.
      const {rows}=settingFrame(s,t),faulty=!!this.config.remove?.length
      for(const [i,row] of rows.entries()){
        if(!faulty&&phi===180&&row.forward!==(i===signRow?5*Number(s.sign<0):s.counts[i])&&!(i===signRow&&empty({digits:s.counts})))
          throw new MechanicalFault(phi,'rack.'+i,'number stop','Digit rack missed its stop')
        if(i===signRow){
          if(!faulty?row.forward===5:phi===180&&signAt(row.forward)<0)axis.sign=-1
          continue
        }
        if(axis.digits[i]!==s.transferred[i])throw Error('Setting wheel moved outside drive')
        while(s.transferred[i]<Math.floor(row.forward)){
          if(turn(axis,i,1)&&!faulty)throw Error('Setting wheel beyond stop')
          s.transferred[i]++
        }
      }
    }else if(s.reader){
      if(phi===360)this.store={...this.store,word:restFrame(this.store,'card',360,this.config.remove).carriage}
      variableStop(s.reader,phi)
      operationStop(s.operation,phi,s.reader)
      landingStop(s.landing,phi,readerFrame(s.reader,phi).tips)
      if(phi===360)this.backing=s.landing.result
    }
    else if(s.reset){
      const {rows}=resetFrame(s,t)
      if(axis.digits.some((d,i)=>d!==(s.start[i]-s.transferred[i]+10)%10))throw Error('Reset wheel moved outside drive')
      for(const [i,r] of rows.entries()){
        if(i<axis.digits.length)axis.digits[i]=r.digit
        else if(r.value===0)axis.sign=1
        else if(phi===180)axis.sign=signAt(r.value)
        s.transferred[i]=Math.floor(r.moved)
      }
    }else if(s.print){
      const {rows}=printStop(s.print,t)
      for(const [i,r] of rows.entries())if(i<axis.digits.length)axis.digits[i]=r.digit
    }else if(s.reading)readStop(s.reading,phi,this.axes,s.choice,s.swap)
    else if(s.stamp){
      const f=stampFrame(s,t,true)
      if(phi===145&&Math.round(f.signSteps)===5)axis.sign=-1
    }else if(s.kind==='sense'){
      if(!s.counter.divisor&&station(this.lift)!==s.counter.row)throw Error('Counter decade out of register')
      testCounter(s.counter,phi,axis.digits[s.counter.row])
      if(phi>=180)checkCatch(s,phi,this.view,this.config.remove,this.steam)
    }else if(s.probe){
      if(s.axis==='P'&&station(this.lift)!==s.probe.offset)throw Error('Comparator decade out of register')
      senseStop(s.probe,phi,this.axes)
      if(!s.width&&phi===210)s.probe.order=captureOrder(s.probe)
      if(phi>=180)checkCatch(s,phi,this.view,this.config.remove,this.steam)
    }
    else if(s.kind==='shift'){
      const frame=shiftFrame(s,phi)
      if(phi===315&&frame.locked||phi===360)this.lift=frame.lift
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
        this.axes[plan.port].digits=plan.digits.map((d,i)=>{
          if(!frame.probe.turns||!joined(this.config.remove,plan.port,i))return d
          const teeth=frame.probe.dx[i]/pitch
          return (d-(phi<21?Math.floor(teeth+1e-8):Math.ceil(teeth-1e-8))+20)%10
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
    if(phi===decide&&s.supervisor)s.supervisor.next=follow(this.supervisor,s.supervisor.rails,conditions(this),this.config.remove)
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
    if(this.steam.valve||this.steam.coast)this.advance(360*seconds*speed,false,opening)
    return this
  }
  advance(degrees,pulse=true,opening){
    if(this.fault) throw Error(this.fault)
    if(!Number.isFinite(degrees)||degrees<0) throw RangeError('Invalid phase increment')
    try{
      const travel=this.steam?this.steam.transmit(this.phi,degrees,pulse,opening):degrees
      let shut=!this.steam||this.steam.tripped
      let target=this.position+travel
      while(target>this.position && !this.done){
        const stop=this.nextStop
        if(this.bench){
          this.setBench(target<stop-1e-9?target:stop)
          continue
        }
        if(target<this.cycle*360+stop-1e-9){this.phi=target-this.cycle*360;break}
        this.phi=stop
        this.tick(stop)
        // Steam which is cut off here leaves the rest of the step to the flywheel.
        if(!shut&&this.steam.tripped&&!this.done){
          shut=true
          target=this.position+this.steam.carry(target-this.position)
        }
      }
    }catch(e){this.fault=e.message;this.failure=e;throw e}
    finally{if(this.done||this.fault)this.steam?.close()}
    return this
  }
  step(level='tooth'){
    if(this.done) return this
    if(level==='tooth') return this.advance(this.nextStop-this.phi)
    // The judge stroke is the last of every card.
    let judged
    do {
      judged=!!this.stroke?.judge
      this.advance(360-this.phi)
    }while(level==='card'&&!this.done&&!judged)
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
