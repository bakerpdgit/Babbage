// [CONCEIVED] Common press for the operation and variable prisms. Positive Z
// points out of the card towards the springs. All dimensions in mm.
import {columns,addresses,controls,controlWord} from './program.js'
import {MechanicalFault} from './fault.js'
import {pressDrive,travel} from './card-drive.js'

export const paper={front:17.63,thickness:.30,radius:.76,pin:.36,park:25.5,drop:11.3,
  pilot:.65,eye:1.05,guide:.48,stroke:travel.detent}
export const pilots=[-22.8,22.8].map(x=>({x,y:11}))
export const grid=Array.from({length:(columns.length+3)*6},(_,i)=>({
  x:(Math.floor(i/6)-9.5)*2.4,y:4.5-3.45*(i%6)
}))
export const cardStops=[0,15,30,45,55,60,90,120,150,180,195,210,225,240,255,270,285,300,315,330,345,360]
function jam(phi,part,message,bank='variable'){
  throw new MechanicalFault(phi,bank+'.'+part,bank+' prism',message,'interlock')
}
const links=Array.from({length:8},(_,i)=>'link.'+i)
function need(p,phi,...parts){
  if(!p.remove.length)return
  for(const id of parts)if(p.remove.includes((p.bank??'variable')+'.'+id))jam(phi,id,'Card linkage disconnected',p.bank)
}

// Low bit first. The high bit restores a source or holds the result for
// another destination. Empty trailing fields contain no perforations.
export function punchVariable(card){
  const code=v=>v.id+32*Number(v.restore)
  const words=[card.number,code(card.a),code(card.b),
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
const cardNumber=bits=>bits.slice(0,6).reduce((n,b,i)=>n+(b?1<<i:0),0)
// What the card says, for the checks. The engine itself reads the pins with
// the feelers of core/address.js.
export function decodeVariable(bits,number,phi=270){
  if(bits?.length!==grid.length||bits.some(b=>typeof b!=='boolean'))jam(phi,'latch','Incomplete pin reading')
  const words=Array(columns.length+3).fill(0)
  bits.forEach((b,i)=>{if(b)words[Math.floor(i/6)]|=1<<(i%6)})
  if(words[0]!==number)jam(phi,'number','Wrong card at reading face')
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
export function readerFrame(p,phi,points=grid,moved=pressDrive(p,phi)){
  const bank=p.bank??'variable'
  const {index}=moved
  const moving=index>0&&index<1
  const detent=1-moved.detent
  const drive=paper.drop*moved.press
  const limit=paper.park-paper.front
  // The inscribed radius is conservative for the faceted bores.
  const radial=Math.cos(Math.PI/12)
  const fit=Math.abs(p.offset)<=Math.min(paper.eye*radial-paper.pilot,paper.radius*radial-paper.pin)
  const pilot=fit||phi<180?paper.stroke*detent:Math.min(limit,paper.stroke*detent)
  const locked=pilot===paper.stroke&&!moving
  const holes=phi<120&&p.before||p.holes
  const tips=points.map((_,i)=>{
    const blocked=p.remove.length&&p.remove.includes(bank+'.block.'+i)
    const depth=holes[i]&&!blocked?paper.drop:limit
    if((p.bank?phi>285:p.latched&&phi>27&&phi<120)&&p.remove.length&&p.remove.includes(bank+'.stuck.'+i))return depth
    return Math.min(drive,depth)
  })
  return {bank,index,moved,keeperGap:pilot-drive,rack:moved.rack,position:p.prior+p.step*index,drive,tips,pilot,locked,
    label:!p.bank&&phi<45?'Withdraw pins':phi<30?'Pins clear':phi<60?'Lift detent':phi<180?'Index prism':
      phi<210?'Register card':phi<255?'Press pins':phi<270?'Set latches':
      phi<285?'Read latches':!p.bank?'Pins hold the card':phi<330?'Withdraw pins':'Pins clear'}
}
export function checkReader(f,phi){
  if(f.tips.some(tip=>tip>f.drive+1e-8))jam(phi,'withdrawal','Trapped pin obstructs extraction',f.bank)
  if(f.keeperGap<0)jam(phi,'keeper','Keeper blocks detent withdrawal',f.bank)
  if((f.drive||f.tips.some(v=>v>0))&&!f.locked)jam(phi,'detent','Pins down with detent open',f.bank)
  if(phi>=60&&phi<=180&&(f.pilot||f.drive||f.tips.some(Boolean)))
    jam(phi,'withdrawal','Reader obstructs indexing',f.bank)
}
export function pressStop(p,phi,points,f=readerFrame(p,phi,points)){
  need(p,phi,'drive','detent','withdrawal','guide','prism')
  // The chain hangs over both prisms. With any of its eight visible links
  // gone it runs off them at the first pull.
  if(phi>=60&&phi<=180&&p.step!==0)need(p,phi,...links)
  checkReader(f,phi)
  // The variable pins leave later, so their detent does too.
  if(phi===(p.bank?55:60)){
    if(f.drive||f.pilot||f.tips.some(Boolean))jam(phi,'withdrawal','Reader failed to withdraw',f.bank)
    p.clear=true
  }
  if(phi>=60&&phi<=180&&!p.clear)jam(phi,'withdrawal','Index without clearance',f.bank)
  if(phi===210){
    if(!f.locked||face(f.position,p.length)!==p.number||!Number.isFinite(p.offset))jam(phi,'detent','Card out of register',f.bank)
    p.registered=true
  }
  // Until the prism is free the pins stand in the sheet they last read.
  if(f.drive&&(!p.registered&&(p.bank||phi>45)||!f.locked))jam(phi,'detent','Unregistered card',f.bank)
  if(phi===270){
    need(p,phi,'latch','return')
    if(f.drive!==paper.drop)jam(phi,'drive','Incomplete sensing stroke',f.bank)
    const threshold=(paper.park-paper.front+paper.drop)/2
    p.held=f.tips.map((tip,i)=>{
      need(p,phi,'pin.'+i,'spring.'+i)
      return tip>threshold
    })
  }
  if(phi===330&&!p.bank){
    if(f.drive!==paper.drop)jam(phi,'latch','Pins not held on the card')
    p.withdrawn=true
  }else if(phi===330){
    need(p,phi,'withdraw')
    if(f.drive||f.tips.some(Boolean))jam(phi,'withdrawal','Sensing pin left in card',f.bank)
    p.withdrawn=true
  }
  return f
}
export function variableStop(p,phi){
  const f=pressStop(p,phi,grid)
  if(phi===270&&cardNumber(p.held)!==p.number)jam(phi,'number','Wrong card at reading face')
  if(phi===360){
    if(!p.withdrawn||!f.locked)jam(phi,'latch','Incomplete variable-card stroke')
    p.ready=true
  }
}
export function readVariable(p){
  if(!p.ready)jam(360,'latch','No retained variable selection')
  return decodeVariable(p.held,p.number,360)
}
