// [CONCEIVED] Three banks of fences read the comb slides, with five teeth each
// in the first two and four in the third.
// Each tooth occupies the lane of the *wrong* setting. Only a fence
// which misses every slide can drop through the full testing stroke.
import {MechanicalFault} from './fault.js'
import {rise} from './control-train.js'

export const pitch=2.5
export const lanes=Object.freeze(Array.from({length:29},(_,id)=>Object.freeze({
  id,x:140+id,bank:[1,2,5,8,11,12,14,15,18,19,22,24,26,28].includes(id)?1:0,
  teeth:Object.freeze(Array.from({length:5},(_,i)=>id&(1<<i)?0:pitch)),
  // Two scales on the setting carriage, in mm from the home stop.
  stops:Object.freeze([.46875,1.25].map(step=>step*(id<=4?id:4-id)))
})))

// Each stroke with its ordinary successor and the other one, if it has two.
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
// The fences of the three banks. A successor has one only in the bank which
// some track calls it from.
export const fitted=Object.freeze([0,1,2].map(j=>Object.freeze(
  lanes.filter(({id})=>!j||instructions.some(t=>t[j]===id)).map(l=>l.id))))
const lost=(remove,...ids)=>!!remove?.length&&ids.some(id=>remove.includes('barrel.'+id))
function jam(phi,id,reason){
  throw new MechanicalFault(phi,'barrel.'+id,'instruction decoder',reason,'interlock')
}
export const rows=15
// Row 10 would tell odd from even in the third field. No two of its eight
// tracks differ by that alone, so nothing is fitted there.
export const spare=10
export function decode(slides,phi,remove){
  if(slides.length!==rows||slides.some(v=>v!==0&&v!==pitch))jam(phi,'reading','Incomplete slide travel')
  const drops=[]
  for(let j=0;j<3;j++){
    let match=-1
    for(const id of fitted[j]){
      if(lost(remove,'fence.'+j+'.'+id))continue
      const {teeth}=lanes[id]
      let clear=true
      for(let i=0;i<5;i++)if(5*j+i!==spare&&slides[5*j+i]===teeth[i]&&!lost(remove,'slide.'+(5*j+i))){clear=false;break}
      if(!clear)continue
      if(match!==-1)jam(phi,'reading','Invalid stud reading, two fences admitted')
      match=id
    }
    // The last bank stays up when the track has only one successor.
    if(match===-1&&(!j||!remove?.length&&(j===1||slides.slice(10).some(Boolean))))jam(phi,'reading','Invalid stud reading, no fence admitted')
    drops.push(match)
  }
  return Object.freeze(drops)
}

export function proveDecoder(p,phi){
  const w=p.word
  const [id,a,b]=w.drops
  if(w.command!==id||w.next!==a||w.alternate!==b||w.address!==id||
    lanes[id].bank!==Number(p.late))jam(phi,'reading','Displaced instruction fence')
  if(!Object.isFrozen(w)||!Object.isFrozen(w.slides)||!Object.isFrozen(w.drops)){
    if(decode(w.slides,phi,p.remove).some((n,i)=>n!==w.drops[i]))jam(phi,'reading','Lost slide retention')
  }
}

// The reading carriage follows the comb away from the drum before the
// old word is released. At changeover the spring-loaded slides first
// return to zero, then meet the already seated tails on the way in.
export function registerFrame(p,phi,held,bits,seat,gear){
  const exchange=p&&phi>=356
  const {back,open,depth}=gear
  if(p){
    if(seat<1&&back!==5)jam(phi,'tray','Comb withdrawal against tray')
    // The slides follow the tray on their springs. Without the cheek they
    // lean on the teeth of the fences which have still to drop.
    if(back&&depth>2&&lost(p.remove,'retainer')&&p.word.slides.some(Boolean))jam(phi,'fences','Fence pinched by its slides')
    if(phi>=357.125&&phi<=359&&(open!==1||depth!==0))
      jam(phi,'fences','Slide change against closed clamp or fence')
    if(phi>=359.375&&(back!==0||open!==0))jam(phi,'fences','Fence drop before registration')
  }
  const word=p?.word??held
  let slides=word.slides,drops=word.drops
  if(exchange&&phi>=357){
    if(seat!==1)jam(phi,'reading','Attempted pickup before comb seating')
    slides=slides.map((v,i)=>i===spare||lost(p.remove,'slide.'+i)?0:Math.max(v*(1-rise(phi,357.125,357.5)),(bits&(1<<i)?pitch:0)-back))
    drops=phi>=359?decode(slides,phi,p.remove):[-1,-1,-1]
  }
  return {back,slides,drops,depth,open}
}

export function bankFrame(p,depth){
  const bank=p?lanes[p.word.drops[0]].bank:-1
  // A 2 mm proving drop brings the toe to its rail. A further 2 mm
  // operates the 2:1 pull. The other bank remains against its stop.
  const rails=[0,1].map(i=>i===bank&&!lost(p.remove,'bank.'+i)?2*Math.max(0,depth-2):0)
  return {bank,rails,select:Math.max(...rails)/4}
}

// Pins bear on opposite faces of a slotted beam. Input is 2 mm
// left of the fixed trunnion. The output is also constrained by a
// vertical slot on the movable carriage and a horizontal lift slot.
export function forkPose(throwMm,pickup){
  const tilt=Math.atan2(throwMm,2)
  const reach=pickup/Math.cos(tilt)
  return {tilt,reach,radius:reach*Math.sin(tilt)}
}
