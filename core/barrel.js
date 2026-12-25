// [HISTORICAL] A studded barrel and a comb distribute instructions.
// [CONCEIVED] 32 flats and a fourteen-finger reading head. The four signs of
// arithmetic have the flats on one side of home, their strokes the other.
import {latchGate} from './decoder-power.js'
import {decode,registerFrame,pitch,lanes,proveDecoder,instructions,rows,spare} from './decoder.js'
import {MechanicalFault} from './fault.js'
import {operators,keyTravel} from './operation.js'
import {millPilot,port} from './decision.js'
import {barrelDrive,flatAngle,cutsUnchanged,sampleCuts} from './barrel-drive.js'
export {instructions,rows,spare}

export const pitchAngle=flatAngle
export const position=id=>id<=4?id:4-id
export const rowY=i=>34+6*i
export const bridgeY=i=>138+6*i
// Each track carries a five-bit command, a five-bit successor and perhaps the
// upper four bits of another. The neutral home track has no stud at all.
export const studs=Object.freeze(instructions.map(([,a,b=0],id)=>(id|(a<<5)|(b<<10))&~(1<<spare)))
function jam(phi,id,reason){
  throw new MechanicalFault(phi,'barrel.'+id,'programme barrel',reason,'interlock')
}
const lost=(p,...ids)=>!!p?.remove.length&&ids.some(id=>p.remove.includes('barrel.'+id))
export function readComb(address,bits,phi=360){
  return latch(address,Array.from({length:rows},(_,i)=>bits&(1<<i)?pitch:0),phi)
}
const words=new Map()
function latch(address,slides,phi,remove){
  const drops=decode(slides,phi,remove)
  const [command,next,alternate]=drops
  const bits=slides.reduce((v,u,i)=>u===pitch?v|(1<<i):v,0)
  if(command!==address)jam(phi,'reading','Invalid stud reading')
  if(remove?.length)return Object.freeze({address,command,next,alternate,bits,drops,slides:Object.freeze(slides)})
  // A stud row always seats the same slides. Share one frozen reading.
  if(!words.has(bits))words.set(bits,Object.freeze({address,command,next,alternate,bits,drops,slides:Object.freeze(slides)}))
  return words.get(bits)
}
export const home=()=>readComb(0,studs[0])
// With a part missing two entry pins may stand in the path of the gauge, or
// none. The gauge meets the longest first. The last number stands for no track.
export function keyStops(keys,phi=0,remove=[]){
  if(remove.length)return keys.lastIndexOf(keyTravel)+1||-1
  if(keys?.length!==4)jam(phi,'entry key','Missing key bank')
  let entry=0
  for(let i=0;i<4;i++){
    if(keys[i]!==0&&keys[i]!==keyTravel)jam(phi,'entry key','Unseated entry stop')
    if(keys[i]){
      if(entry)jam(phi,'entry key','Opposing entry stops')
      entry=i+1
    }
  }
  if(!entry)jam(phi,'entry key','No inserted entry stop')
  return entry
}
export function barrelTurn(word,keys,entry,remove=[],slack){
  const lane=keyStops(keys,0,remove)
  if(entry&&word.command!==0||!entry&&!word.command)jam(0,'drum','Barrel out of register')
  const late=!!lanes[word.drops[0]].bank
  const p={word,keys,entry,remove,lane,late,to:null,gate:null}
  if(slack)p.slack=slack
  if(!late)latchGate(p,entry?3:1,0,{source:entry?'entry':'advance',travel:entry?9:3,stroke:entry?3:1.5})
  return p
}

export function checkBarrel(f,phi){
  if(!Number.isFinite(f.position)||!(f.seat>=0&&f.seat<=1&&f.bolt>=0&&f.bolt<=1))
    jam(phi,'drum','Invalid barrel travel')
  if(f.moving&&(f.seat>0||f.bolt>0))jam(phi,'drum','Index against comb or detent')
  if(f.seat>0&&f.bolt!==1&&!f.loose)jam(phi,'detent','Comb advanced before detent')
  if(f.bolt>0&&Math.abs(f.position-Math.round(f.position))>1e-7)
    jam(phi,'detent','Detent outside notch')
  if(f.position>f.lane+1e-8||f.position< -24-1e-8)jam(phi,'drum','Index overrun')
}
export function barrelFrame(p,phi,held){
  const from=p?.word.address??held?.address??0
  const dest=p?.to??from
  const delta=position(dest)-position(from)
  const drive=barrelDrive(p,phi)
  const seat=1-drive.outputs.comb/5
  // Without its detent nothing stops the drum once the disc has let it go.
  const loose=lost(p,'bolt','index'),[on,off]=drive.arc
  if(loose&&phi>off&&drive.steps)drive.steps*=(phi-on)/(off-on)
  const bolt=loose?0:1-drive.outputs.bolt/4
  const angle=position(from)+drive.steps
  const address=drive.steps===delta?dest:from
  const moving=drive.steps!==0&&drive.steps!==delta
  let bits=studs[address]
  if(p?.remove.length){
    if(lost(p,'drive','comb'))bits=0
    for(let i=0;i<rows;i++)if(bits&(1<<i)&&lost(p,'stud.'+address+'.'+i,'finger.'+i))bits&=~(1<<i)
    // A finger without its spring stays where the last track has pushed it.
    if(lost(p,'return'))bits|=p.word.bits
  }
  // The 5 mm approach closes the 2.5 mm stud gap before raising a pin.
  const travel=Math.max(0,5*seat-2.5)
  const register=registerFrame(p,phi,held??p?.word??home(),bits,seat,drive.gear)
  const frame={keys:p?.keys,drive,register,position:angle,seat,bolt,...loose&&{loose},address,moving,bits,travel,lane:p?.lane>0?p.lane:4,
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
      if(phi!==270)jam(phi,'branch latch','Missed branch latch')
      const pilot=millPilot(s,p)
      latchGate(p,port(pilot.travel,phi),phi,pilot)
    }else if(phi===360){
      const pilot=millPilot(s,p)
      if(pilot.travel!==p.pilot.travel||pilot.source!==p.pilot.source)jam(phi,'branch latch','Slipped branch latch')
    }
  }
  const f=detentFrame(p,phi)
  if(phi!==360)return
  if(p.to==null||p.lane!==keyStops(p.keys,phi,p.remove)||p.entry&&p.to!==p.lane)
    jam(phi,'entry key','Lost entry selection')
  if(f.bolt!==1&&!f.loose||f.seat!==1||f.position!==position(p.to))jam(phi,'drum','Incomplete index')
  const {slides,depth,back}=f.register
  if(depth!==2||back)jam(phi,'fences','Unseated decoder')
  for(let i=0;i<rows;i++)
    if(fingerLift(f,i)!==slides[i]&&!lost(p,'slide.'+i))jam(phi,'reading','Lost tail contact')
  m.barrel=latch(f.address,slides,phi,p.remove)
}
export function proveBarrel(s,word,phi){
  const p=s.barrel
  if(!p){
    if(s.choice||s.kind==='signs'||s.axis==='I'&&(s.route||s.kind==='load'))
      jam(phi,'drum','Missing barrel drive')
    return
  }
  proveDecoder(p,phi)
  if(word!==p.word)jam(phi,'reading','Lost retained command')
  if(p.entry&&p.to!==p.lane)jam(phi,'entry key','Wrong entry stop')
  if(p.late&&phi<=270&&p.to!==null)jam(phi,'branch latch','Premature branch selection')
  if(p.word.command&&p.word.command<=4&&operators[p.word.command-1]!==operators[p.lane-1])
    jam(phi,'drum','Wrong arithmetic track')
  if(p.to!==null&&!p.entry&&!p.late&&p.to!==p.word.next)jam(phi,'branch latch','Slipped successor')
  if(p.lane>0&&p.keys[p.lane-1]!==keyTravel)jam(phi,'entry key','Released entry slide')
  // A gauge which meets no dog asks for no track. Its scale then runs out.
  if(p.to!=null&&(p.to>=0||!p.remove.length)&&(!instructions[p.to]||position(p.to)>p.lane))jam(phi,'branch latch','Invalid index request')
}
