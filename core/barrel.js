// [HISTORICAL] A studded barrel and a comb distribute instructions.
// [CONCEIVED] 32 flats, four entry lugs and a sixteen-finger reading head.
// Positive positions are reached only by running up to a selected lug.
// All arithmetic flats lie on the return side of the home position.
import {MechanicalFault} from './fault.js'
import {operators,keyTravel} from './operation.js'
import {opposition,scanComplete,orderOf} from './routing.js'
import {rise} from './control-train.js'

export const pitchAngle=Math.PI/16
export const position=id=>id<=4?id:4-id
export const rowY=i=>34+6*i
export const lugY=i=>138+6*i
export const instructions=[
  ['Home',0],['Add signs',6,5],['Subtract signs',6,5],['Multiply signs',8],['Divide signs',15],
  ['Compare I',6],['First operand',7],['Second operand',26],
  ['Test multiplier',9,11],['Accumulate',10],['Count down',8],['Shift product',8,12],
  ['Check width',13],['Copy product',14],['Product guard',26,25],
  ['Test divisor',16],['Align dividend',17],['Load remainder',18],['Shift divisor',19,28],
  ['Compare remainder',20,18],['Test quotient',21],['Subtract divisor',22],['Count up',19,28],
  ['Copy quotient',24],['Quotient guard',26,25],['Round',26],['Test zero',0,27],
  ['Stamp minus',0],['Final comparison',20,23]
].map(Object.freeze)
Object.freeze(instructions)
function parity(n){
  let odd=0
  for(;n;n&=n-1)odd^=1
  return odd
}
// Each track carries a five-bit command, two five-bit successor addresses
// and odd parity. Even the neutral home track needs a present stud.
export const studs=Object.freeze(instructions.map(([,a,b=a],id)=>{
  const bits=id|(a<<5)|(b<<10)
  return bits|((1-parity(bits))<<15)
}))
function jam(phi,id,reason){
  throw new MechanicalFault(phi,'barrel.'+id,'programme barrel',reason,'interlock')
}
function need(p,phi,id){
  if(p.remove.includes('barrel.'+id))jam(phi,id,'Disconnected barrel linkage')
}
export function readComb(address,bits,phi=360){
  const command=bits&31,next=(bits>>5)&31,alternate=(bits>>10)&31
  if(!parity(bits)||!instructions[command]||command!==address||!instructions[next]||!instructions[alternate])
    jam(phi,'comb','Invalid stud reading')
  return Object.freeze({address,command,next,alternate,bits})
}
export const home=()=>readComb(0,studs[0])
export function keyStops(keys,phi=0){
  if(keys?.length!==4)jam(phi,'key','Missing key bank')
  // A key edge crosses the 35 mm lug circle only at full seat.
  let entry=0
  for(let i=0;i<4;i++){
    if(keys[i]!==0&&keys[i]!==keyTravel)jam(phi,'key','Unseated entry stop')
    if(36.5-keys[i]<35){
      if(entry)jam(phi,'key','Opposing entry stops')
      entry=i+1
    }
  }
  if(!entry)jam(phi,'key','No inserted entry stop')
  return entry
}
export function barrelTurn(word,keys,entry,remove=[]){
  const lane=keyStops(keys)
  if(entry&&word.command!==0||!entry&&!word.command)jam(0,'home','Barrel out of register')
  const late=!entry&&(word.next!==word.alternate||[5,12,15].includes(word.command))
  return {word,keys,entry,remove,lane,late,to:entry?lane:late?null:word.next}
}

// Only a completed mechanical reading can release a conditional index.
// Repeating the same track advances a scanning head, not the cards.
function destination(s,p){
  const {command:id,next,alternate}=p.word
  const hold=()=>id
  switch(id){
    case 1:case 2:return opposition(s.reading,270)?alternate:next
    case 5:return scanComplete(s.probe)?next:hold()
    case 8:return s.counter.blocked?alternate:next
    case 11:case 18:return s.shift===0?alternate:next
    case 12:return s.probe.last?next:hold()
    case 14:case 24:return s.reading.socket==='round'?alternate:next
    case 15:return s.counter.blocked?hold():next
    case 19:case 28:
      if(!scanComplete(s.probe))return hold()
      return orderOf(s.probe.order,270)<0?alternate:next
    case 22:return s.offset===0?alternate:next
    case 26:return s.reading.socket==='minus'?alternate:next
    default:jam(270,'branch','Unknown branch lever')
  }
}
export function checkBarrel(f,phi){
  if(!Number.isFinite(f.position)||!(f.seat>=0&&f.seat<=1&&f.bolt>=0&&f.bolt<=1))
    jam(phi,'drive','Invalid barrel travel')
  if(f.moving&&(f.seat>0||f.bolt>0))jam(phi,'index','Index against comb or detent')
  if(f.seat>0&&f.bolt!==1)jam(phi,'keeper','Comb advanced before detent')
  if(f.bolt>0&&Math.abs(f.position-Math.round(f.position))>1e-7)
    jam(phi,'bolt','Detent outside notch')
  if(f.position>f.lane+1e-8||f.position< -24-1e-8)jam(phi,'lug','Key stop overrun')
}
export function barrelFrame(p,phi,held){
  const from=p?.word.address??held?.address??0
  const dest=p?.to??from
  // Known successors use the long index. Tests must wait until 270°.
  const [a,b,c,d,e,g]=p?.late?[210,240,270,330,345,360]:[0,30,60,180,210,255]
  const seat=p?1-rise(phi,a,b)+rise(phi,e,g):1
  const bolt=p?1-rise(phi,b,c)+rise(phi,d,e):1
  const fraction=p?rise(phi,c,d):0
  const angle=position(from)+(position(dest)-position(from))*fraction
  const address=fraction===1?dest:from
  const moving=from!==dest&&fraction>0&&fraction<1
  let bits=studs[address]
  if(p?.remove.length)for(let i=0;i<16;i++)
    if(p.remove.includes('barrel.stud.'+address+'.'+i))bits&=~(1<<i)
  // The 5 mm approach closes the 2.5 mm stud gap before raising a pin.
  const travel=Math.max(0,5*seat-2.5)
  const frame={position:angle,seat,bolt,address,moving,bits,travel,lane:p?.lane??4,
    label:moving?'Index':seat===1?'Comb seated':seat?'Move comb':bolt?'Move detent':'Comb clear'}
  checkBarrel(frame,phi)
  return frame
}
export const fingerLift=(frame,i)=>frame.bits&(1<<i)?frame.travel:0
export function barrelStop(m,s,phi){
  const p=s.barrel
  if(!p)return
  if(p.late&&phi>=270){
    if(p.to===null){
      if(phi!==270)jam(phi,'branch','Missed branch latch')
      p.to=destination(s,p)
    }else if(phi===360&&p.to!==destination(s,p))jam(phi,'branch','Slipped branch latch')
  }
  const f=barrelFrame(p,phi)
  if(phi!==360)return
  if(p.to==null||p.lane!==keyStops(p.keys,phi)||p.entry&&p.to!==p.lane)
    jam(phi,'selector','Lost entry selection')
  if(f.bolt!==1||f.seat!==1||f.position!==position(p.to))jam(phi,'comb','Incomplete index')
  let reading=0
  for(let i=0;i<16;i++){
    if(p.remove.length)need(p,phi,'finger.'+i)
    if(fingerLift(f,i)>1.25)reading|=1<<i
  }
  m.barrel=readComb(f.address,reading)
}
export function proveBarrel(s,word,phi){
  const p=s.barrel
  if(!p){
    if(s.choice||s.kind==='signs'||s.axis==='I'&&(s.route||s.kind==='load'))
      jam(phi,'comb','Missing barrel drive')
    return
  }
  if(word!==p.word)jam(phi,'comb','Lost retained command')
  if(p.entry&&p.to!==p.lane)jam(phi,'selector','Wrong entry stop')
  if(p.late&&phi<=270&&p.to!==null)jam(phi,'branch','Premature branch selection')
  if(p.remove.length){
    for(const id of ['shaft','drive','comb','keeper','bolt','index','return','key.'+(p.lane-1),'lug.'+(p.lane-1)])
      need(p,phi,id)
    if(p.late)need(p,phi,'branch')
  }
  if(p.word.command&&p.word.command<=4&&operators[p.word.command-1]!==operators[p.lane-1])
    jam(phi,'lug','Wrong arithmetic track')
  if(p.to!==null&&!p.entry&&!p.late&&p.to!==p.word.next)jam(phi,'index','Slipped successor')
  if(p.keys[p.lane-1]!==keyTravel)jam(phi,'key','Released entry slide')
  if(p.to!=null&&(!instructions[p.to]||position(p.to)>p.lane))jam(phi,'index','Invalid index request')
}
