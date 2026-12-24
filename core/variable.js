// [CONCEIVED] Common press for the operation and variable prisms. Positive Z
// points out of the card towards the springs. All dimensions in mm.
import {columns,addresses,controls,controlWord,mostDestinations} from './program.js'
import {MechanicalFault} from './fault.js'
import {pressDrive,travel} from './card-drive.js'

export const paper={front:17.63,thickness:.30,radius:.76,pin:.36,park:25.5,drop:11.3,
  pilot:.65,eye:1.05,guide:.48,stroke:travel.detent}
export const pilots=[-22.8,22.8].map(x=>({x,y:11}))
// Twenty words of six places. A place which no card can ever use is spare:
// it has no hole, no pin and no bore. The feelers rest beside the first word.
const used=(word,bit)=>word===1||word===2||word>2&&word<3+mostDestinations&&!(word===2+mostDestinations&&bit===5)||
  word>=controlWord&&6*(word-controlWord)+bit<controls.length
export const grid=Array.from({length:(columns.length+3)*6},(_,i)=>({
  x:(Math.floor(i/6)-9.5)*2.4,y:4.5-3.45*(i%6),spare:!used(Math.floor(i/6),i%6)
}))
export const cardStops=[0,15,30,45,55,60,90,120,150,180,195,210,225,240,255,270,285,300,315,330,345,360]
function jam(phi,part,message,bank='variable'){
  throw new MechanicalFault(phi,bank+'.'+part,bank+' prism',message,'interlock')
}
const links=Array.from({length:8},(_,i)=>'link.'+i)

// Low bit first. The high bit restores a source or holds the result for
// another destination. Empty trailing fields contain no perforations.
export function punchVariable(card){
  const code=v=>v.id+32*Number(v.restore)
  const words=[0,code(card.a),code(card.b),
    ...card.dest.map((id,i)=>id+32*Number(i+1<card.dest.length))]
  for(const k of card.control??[]){
    const i=controls.indexOf(k),w=controlWord+Math.floor(i/6)
    words[w]=(words[w]??0)|1<<i%6
  }
  return grid.map((_,i)=>!!(words[Math.floor(i/6)]&(1<<(i%6))))
}
// The chain moves one face in either direction. It has no ends, so the
// first card follows the last.
// `last` is the sheet still at the face. The catch holds the pins down on it
// once it has been read.
export function prepareVariable(card,prior,remove=[],step=1,length=25,last=null){
  const holes=punchVariable(card)
  return {number:card.number,prior,step,length,holes,before:last?.holes??holes,latched:!!last?.withdrawn,remove,offset:0}
}
export const face=(position,length)=>((position-1)%length+length)%length+1
// What the card says, for the checks. The engine itself reads the pins with
// the feelers of core/address.js.
export function decodeVariable(bits,phi=270){
  if(bits?.length!==grid.length||bits.some(b=>typeof b!=='boolean'))jam(phi,'pins','Incomplete pin reading')
  const words=Array(columns.length+3).fill(0)
  bits.forEach((b,i)=>{if(b)words[Math.floor(i/6)]|=1<<(i%6)})
  const operand=v=>{
    if(!addresses.includes(v&31))jam(phi,'address','No such Store column')
    return {id:v&31,restore:!!(v&32)}
  }
  const dest=[]
  let more=true
  for(const v of words.slice(3,controlWord)){
    if(!more&&v)jam(phi,'destination','Extra punch after last destination')
    if(!more)continue
    const {id,restore}=operand(v)
    if(dest.includes(id))jam(phi,'destination','Repeated destination')
    dest.push(id)
    more=restore
  }
  if(more)jam(phi,'destination','No last destination')
  return {a:operand(words[1]),b:operand(words[2]),dest}
}
// Nothing here stops the engine because a part is missing. The other parts
// go where they would go without it.
export function readerFrame(p,phi,points=grid,moved=pressDrive(p,phi)){
  const bank=p.bank??'variable',faulty=p.remove.length>0,lost=k=>faulty&&p.remove.includes(bank+'.'+k)
  const {index}=moved
  const moving=index>0&&index<1
  // Without the crosshead no pilot stands in the card. Without its slides
  // the spring bed stays where it is.
  const detent=lost('detent')?0:1-moved.detent
  const drive=lost('drive')?0:paper.drop*moved.press
  // There is no paper to stop a pin if the prism is gone. The chain hangs
  // over both prisms, and with a link missing it runs off at the first pull.
  const broken=faulty&&links.filter(lost).length>0
  const bare=lost('prism')||broken&&index>0
  // Without the front guide a pin sags and misses its hole. Without the
  // extraction plate the springs push every pin out as far as it will go.
  const astray=lost('guide'),sprung=lost('withdrawal')
  const limit=paper.park-paper.front
  // The inscribed radius is conservative for the faceted bores.
  const radial=Math.cos(Math.PI/12)
  const fit=Math.abs(p.offset)<=Math.min(paper.eye*radial-paper.pilot,paper.radius*radial-paper.pin)
  const pilot=fit||phi<180?paper.stroke*detent:Math.min(limit,paper.stroke*detent)
  const locked=pilot===paper.stroke&&!moving
  const holes=phi<120&&p.before||p.holes
  const tips=points.map(({spare},i)=>{
    // A pin without its spring stays where the extraction plate left it.
    if(spare||lost('pin.'+i)||lost('spring.'+i))return 0
    const depth=bare||holes[i]&&!astray&&!lost('block.'+i)?paper.drop:limit
    if(sprung||(p.bank?phi>285:p.latched&&phi>27&&phi<120)&&lost('stuck.'+i))return depth
    return Math.min(drive,depth)
  })
  return {bank,index,moved,rack:moved.rack,position:p.prior+p.step*index,drive,tips,pilot,locked,
    label:!p.bank&&phi<45?'Withdraw pins':phi<30?'Pins clear':phi<60?'Lift detent':phi<180?'Index prism':
      phi<210?'Register card':phi<255?'Press pins':phi<270?'Set latches':
      phi<285?'Read latches':!p.bank?'Pins hold the card':phi<330?'Withdraw pins':'Pins clear'}
}
export function checkReader(f,phi){
  if(f.tips.some(tip=>tip>f.drive+1e-8))jam(phi,'pins','Trapped pin obstructs extraction',f.bank)
  if((f.drive||f.tips.some(v=>v>0))&&!f.locked)jam(phi,'prism','Pins down with detent open',f.bank)
  if(phi>=60&&phi<=180&&(f.pilot||f.drive||f.tips.some(Boolean)))
    jam(phi,f.pilot?'pilots':'pins','Reader obstructs indexing',f.bank)
}
export function pressStop(p,phi,points,f=readerFrame(p,phi,points)){
  checkReader(f,phi)
  // The variable pins leave later, so their detent does too.
  if(phi===(p.bank?55:60)){
    if(f.drive||f.pilot||f.tips.some(Boolean))jam(phi,f.pilot?'pilots':'pins','Reader failed to withdraw',f.bank)
    p.clear=true
  }
  if(phi>=60&&phi<=180&&!p.clear)jam(phi,'pins','Index without clearance',f.bank)
  if(phi===210){
    if(!f.locked||face(f.position,p.length)!==p.number||!Number.isFinite(p.offset))jam(phi,'card','Card out of register',f.bank)
    p.registered=true
  }
  // Until the prism is free the pins stand in the sheet they last read.
  if(f.drive&&(!p.registered&&(p.bank||phi>45)||!f.locked))jam(phi,'card','Unregistered card',f.bank)
  if(phi===270){
    if(f.drive!==paper.drop)jam(phi,'bed','Incomplete sensing stroke',f.bank)
    const threshold=(paper.park-paper.front+paper.drop)/2
    p.held=f.tips.map(tip=>tip>threshold)
  }
  if(phi===330&&!p.bank){
    if(f.drive!==paper.drop)jam(phi,'bed','Pins not held on the card')
    p.withdrawn=true
  }else if(phi===330){
    if(f.drive||f.tips.some(Boolean)||p.remove.includes(f.bank+'.withdraw'))jam(phi,'pins','Sensing pin left in card',f.bank)
    p.withdrawn=true
  }
  return f
}
export function variableStop(p,phi){
  const f=pressStop(p,phi,grid)
  if(phi===360){
    if(!p.withdrawn||!f.locked)jam(phi,'pins','Incomplete variable-card stroke')
    p.ready=true
  }
}
export function readVariable(p){
  if(!p.ready)jam(360,'pins','No retained variable selection')
  return decodeVariable(p.held,360)
}
