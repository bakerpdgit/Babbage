// [HISTORICAL] A studded barrel and a comb distribute instructions.
// [CONCEIVED] 32 flats, four entry lugs and a sixteen-finger reading head.
// Positive positions are reached only by running up to a selected lug.
// All arithmetic flats lie on the return side of the home position.
import {latchGate} from './decoder-power.js'
import {decode,registerFrame,pitch,lanes,proveDecoder} from './decoder.js'
import {MechanicalFault} from './fault.js'
import {operators,keyTravel} from './operation.js'
import {millPilot,port} from './decision.js'
import {barrelDrive,flatAngle,checkLinks,cutsUnchanged,sampleCuts} from './barrel-drive.js'

export const pitchAngle=flatAngle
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
  return latch(address,Array.from({length:16},(_,i)=>bits&(1<<i)?pitch:0),phi)
}
const words=new Map()
function latch(address,slides,phi){
  const drops=decode(slides,phi)
  const [command,next,alternate]=drops
  const bits=slides.reduce((v,u,i)=>u===pitch?v|(1<<i):v,0)
  if(!parity(bits)||command!==address)jam(phi,'comb','Invalid stud reading')
  // A stud row always seats the same slides. Share one frozen reading.
  if(!words.has(bits))words.set(bits,Object.freeze({address,command,next,alternate,bits,drops,slides:Object.freeze(slides)}))
  return words.get(bits)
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
export function barrelTurn(word,keys,entry,remove=[],slack){
  const lane=keyStops(keys)
  if(entry&&word.command!==0||!entry&&!word.command)jam(0,'home','Barrel out of register')
  const late=!!lanes[word.drops[0]].bank
  const p={word,keys,entry,remove,lane,late,to:null,gate:null}
  if(slack)p.slack=slack
  if(!late)latchGate(p,entry?3:1,0,{source:entry?'entry':'advance',travel:entry?9:3,stroke:entry?3:1.5})
  return p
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
  const delta=position(dest)-position(from)
  const drive=barrelDrive(p,phi)
  const seat=1-drive.outputs.comb/5
  const bolt=1-drive.outputs.bolt/4
  const angle=position(from)+drive.steps
  const address=drive.steps===delta?dest:from
  const moving=drive.steps!==0&&drive.steps!==delta
  let bits=studs[address]
  if(p?.remove.length)for(let i=0;i<16;i++)
    if(bits&(1<<i)&&p.remove.includes('barrel.stud.'+address+'.'+i))bits&=~(1<<i)
  // The 5 mm approach closes the 2.5 mm stud gap before raising a pin.
  const travel=Math.max(0,5*seat-2.5)
  const register=registerFrame(p,phi,held??p?.word??home(),bits,seat,drive.gear)
  const frame={keys:p?.keys,drive,register,position:angle,seat,bolt,address,moving,bits,travel,lane:p?.lane??4,
    label:moving?'Index':seat===1?'Comb seated':seat?'Move comb':bolt?'Move detent':'Comb clear'}
  checkBarrel(frame,phi)
  return frame
}
// The programme returns to a few hundred identical shaft stops. Keep each
// solved stop with the cam vertices it was read from. A missing part, a
// recut cam, an altered pilot or any other reading is solved afresh.
const solved=new WeakMap()
function detentFrame(p,phi){
  if(p.remove.length||words.get(p.word.bits)!==p.word)return barrelFrame(p,phi)
  const {pilot,keys}=p
  const key=phi+'|'+p.entry+'|'+p.lane+'|'+p.late+'|'+p.to+'|'+p.gate+'|'+keys[0]+'|'+keys[1]+'|'+keys[2]+'|'+keys[3]+
    (pilot?'|'+pilot.source+'|'+pilot.travel+'|'+pilot.stroke:'')+(p.slack?'|'+p.slack:'')
  if(!solved.has(p.word))solved.set(p.word,new Map())
  const stops=solved.get(p.word),known=stops.get(key)
  if(known&&cutsUnchanged(known.cuts))return known.frame
  const frame=barrelFrame(p,phi)
  stops.set(key,{frame,cuts:sampleCuts(p.late,phi)})
  return frame
}
export const fingerLift=(frame,i)=>frame.bits&(1<<i)?frame.travel:0
export function barrelStop(m,s,phi){
  const p=s.barrel
  if(!p)return
  if(p.late&&phi>=270){
    if(p.to===null){
      if(phi!==270)jam(phi,'branch','Missed branch latch')
      const pilot=millPilot(s,p)
      latchGate(p,port(pilot.travel,phi),phi,pilot)
    }else if(phi===360){
      const pilot=millPilot(s,p)
      if(pilot.travel!==p.pilot.travel||pilot.source!==p.pilot.source)jam(phi,'branch','Slipped branch latch')
    }
  }
  const f=detentFrame(p,phi)
  if(phi!==360)return
  if(p.to==null||p.lane!==keyStops(p.keys,phi)||p.entry&&p.to!==p.lane)
    jam(phi,'selector','Lost entry selection')
  if(f.bolt!==1||f.seat!==1||f.position!==position(p.to))jam(phi,'comb','Incomplete index')
  const {slides,depth,back}=f.register
  if(depth!==2||back)jam(phi,'retainer','Unseated decoder')
  for(let i=0;i<16;i++){
    if(p.remove.length)need(p,phi,'finger.'+i)
    if(fingerLift(f,i)!==slides[i])jam(phi,'retainer','Lost tail contact')
  }
  m.barrel=latch(f.address,slides,phi)
}
export function proveBarrel(s,word,phi){
  const p=s.barrel
  if(!p){
    if(s.choice||s.kind==='signs'||s.axis==='I'&&(s.route||s.kind==='load'))
      jam(phi,'comb','Missing barrel drive')
    return
  }
  proveDecoder(p,phi)
  if(word!==p.word)jam(phi,'comb','Lost retained command')
  if(p.entry&&p.to!==p.lane)jam(phi,'selector','Wrong entry stop')
  if(p.late&&phi<=270&&p.to!==null)jam(phi,'branch','Premature branch selection')
  if(p.remove.length){
    for(const id of ['shaft','drive','comb','keeper','bolt','index','return','key.'+(p.lane-1),'lug.'+(p.lane-1)])
      need(p,phi,id)
    if(p.late)need(p,phi,'branch')
    checkLinks(p,phi)
  }
  if(p.word.command&&p.word.command<=4&&operators[p.word.command-1]!==operators[p.lane-1])
    jam(phi,'lug','Wrong arithmetic track')
  if(p.to!==null&&!p.entry&&!p.late&&p.to!==p.word.next)jam(phi,'index','Slipped successor')
  if(p.keys[p.lane-1]!==keyTravel)jam(phi,'key','Released entry slide')
  if(p.to!=null&&(!instructions[p.to]||position(p.to)>p.lane))jam(phi,'index','Invalid index request')
}
