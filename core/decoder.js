// [CONCEIVED] Three banks of five-tooth fences read the comb slides.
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

function jam(phi,id,reason){
  throw new MechanicalFault(phi,'barrel.'+id,'instruction decoder',reason,'interlock')
}
export function decode(slides,phi){
  if(slides.length!==16||slides.some(v=>v!==0&&v!==pitch))jam(phi,'retainer','Incomplete slide travel')
  const drops=[]
  for(let j=0;j<3;j++){
    let match=-1
    for(const lane of lanes){
      let clear=true
      for(let i=0;i<5;i++)if(slides[5*j+i]===lane.teeth[i]){clear=false;break}
      if(!clear)continue
      if(match!==-1)jam(phi,'comb','Invalid stud reading, two fences admitted')
      match=lane.id
    }
    if(match===-1)jam(phi,'comb','Invalid stud reading, no fence admitted')
    drops.push(match)
  }
  return Object.freeze(drops)
}

export function proveDecoder(p,phi){
  const w=p.word
  const [id,a,b]=w.drops
  if(w.command!==id||w.next!==a||w.alternate!==b||w.address!==id||
    lanes[id].bank!==Number(p.late))jam(phi,'fence','Displaced instruction fence')
  if(!Object.isFrozen(w)||!Object.isFrozen(w.slides)||!Object.isFrozen(w.drops)){
    if(decode(w.slides,phi).some((n,i)=>n!==w.drops[i]))jam(phi,'retainer','Lost slide retention')
  }
  if(!p.remove.length)return
  const need=n=>{if(p.remove.includes('barrel.'+n))jam(phi,n,'Broken instruction linkage')}
  for(const n of ['retainer','bail','bank.'+lanes[id].bank,'scale','datum','crossSlide',
    'trunnion','inputPin','pickup','beam','crosshead'])need(n)
  for(let i=0;i<16;i++)need('slide.'+i)
  w.drops.forEach((n,i)=>need('fence.'+i+'.'+n))
}

// The reading carriage follows the comb away from the drum before the
// old word is released. At changeover the spring-loaded slides first
// return to zero, then meet the already seated tails on the way in.
export function registerFrame(p,phi,held,bits,seat,select){
  const exchange=p&&phi>=356
  const back=p?5*rise(phi,0,5)*(1-rise(phi,357.5,359)):0
  const word=p?.word??held
  const depth=exchange?2*(1-rise(phi,356,357)+rise(phi,359.25,360)):2+2*select
  let slides=word.slides,drops=word.drops
  if(exchange&&phi>=357){
    if(seat!==1)jam(phi,'retainer','Attempted pickup before comb seating')
    slides=slides.map((v,i)=>Math.max(v*(1-rise(phi,357.125,357.5)),(bits&(1<<i)?pitch:0)-back))
    drops=phi>=359?decode(slides,phi):[-1,-1,-1]
  }
  const open=exchange?rise(phi,357,357.125)*(1-rise(phi,359,359.25)):0
  return {back,slides,drops,depth,open}
}

// The first carriage shifts the scale datum under the retained command.
// The second runs to a successor stop measured from that moving datum.
// During a scanning hold the same stop is used for both carriages.
export function settingFrame(p,phi,bank){
  if(!p)return {datum:0,pickup:0,setting:0,lock:0}
  const [id,a,b]=p.word.drops
  const target=p.entry?p.lane:p.to
  if(target!=null&&!p.entry&&target!==a&&target!==b&&target!==id)
    jam(phi,'scale','No selected successor stop')
  if(target==null&&phi>270)jam(phi,'scale','No branch stop')
  const [start,arrive,engage,release,clear,home]=bank
    ?[270,272.5,273,345,345.5,355]:[5,13,15,230,232,250]
  const factor=rise(phi,start,arrive)*(1-rise(phi,clear,home))
  const lock=rise(phi,arrive,engage)*(1-rise(phi,release,clear))
  const origin=lanes[id].stops[bank],end=lanes[target??id].stops[bank]
  const datum=-origin*factor
  const pickup=datum+end*factor
  if(lock&&(datum+origin!==0||pickup-datum!==end))jam(phi,'scale','Unregistered scale locks')
  return {datum,pickup,setting:end-origin,lock}
}

export function bankFrame(p,phi){
  const bank=p?lanes[p.word.drops[0]].bank:-1
  // A 2 mm proving drop brings the toe to its rail. A further 2 mm
  // operates the 2:1 pull. The other bank remains against its stop.
  const depth=p?2+2*rise(phi,0,5)*(1-rise(phi,355,356)):2
  const rails=[0,1].map(i=>i===bank?2*(depth-2):0)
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
