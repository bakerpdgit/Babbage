// [CONCEIVED] Three ratchet wheels over the reader shaft count down while the
// Mill divides and compares: the decade of the divisor, its row under test,
// and the place under the comparator. Each wheel makes less than one turn. The
// spare teeth of the place wheel keep its pins off the feelers at rest. A
// tappet rises once in every turn of the shaft. One of two spacers couples it
// to the pawl, which moves the wheel by a tooth, or to the click, which lets
// a spring turn the wheel back to its first tooth. Lengths in mm.
import {discs} from './cam-cut.js'
import {verdict} from './comparator.js'

// `start` is the tooth where the wheel rests, `teeth` divide a whole turn and
// `cord` is what one tooth winds on the drum.
export const wheels={
  decade:{start:17,teeth:18,r:8,cord:1},
  row:{start:15,teeth:16,r:8,cord:1},
  place:{start:31,teeth:36,r:9,cord:.5}
}
export const counting=Object.keys(wheels)
// Every wheel has a cam of its own, because each answer comes at its own time.
// The comb is indexed from 60 degrees. The slide which has felt a digit stands
// from 150 to 285, and the magnitude dog has been thrown by 272.
export const disc=discs({decade:[6,46,200,240],row:[250,290,300,340],place:[274,313,315,354]},{base:12,lift:3.6})
// Tappet heights between which a raised click lets the wheel go home.
export const release=[2.75,3.5]
export const pitch=id=>2*wheels[id].r*Math.sin(Math.PI/wheels[id].teeth)
// Pins on the face of the place wheel end a scan: at the last tooth, at the
// lowest place of I, whose rows are read from the upper half of the wheel, and
// below the three integer places which the width test looks at.
export const half=16
export const pins={end:0,I:half,width:29}
export const cords=['decade','row','place.0','place.1','place.2','place.3','comb.J','comb.Q','comb.scan']
export const wires=['down','top','signs','divisor','digit','compare','order','I','width']

const lost=(remove,id)=>remove.includes('count.'+id)
export const rest=()=>Object.fromEntries(counting.map(id=>[id,wheels[id].start]))
// What a cord shows at its far end. A cord can only pull, so a spring draws the
// pin down as the drum feeds out. Without the cord the pin goes home. Without
// the spring it hangs where the wheel at rest has drawn it.
export const reading=(teeth,id,remove=[])=>{
  const own=id.split('.')[0]
  return lost(remove,'cord.'+id)||lost(remove,'wheel.'+own)?0:lost(remove,'stopSpring.'+id)?wheels[own].start:teeth[own]
}
// A large and a small drum reduce the lift of the decade comb. Their spring
// winds, and the comb holds it back by a cord. Without that cord the pins go
// up as far as they can.
export const highest=15
export const combReading=(shift,id,remove=[])=>['cord.comb.'+id,'comb.drum','comb.spring'].some(k=>lost(remove,k))?0:
  lost(remove,'comb.cord')||lost(remove,'stopSpring.comb.'+id)?highest:shift
// A key spring draws a wire back which nothing else returns.
export const held=(id,on,remove=[])=>!lost(remove,'wire.'+id)&&(!!on||lost(remove,'wireSpring.'+id))
// The feeler of the scan in force finds its pin, or runs on past the place.
// Without its spring a feeler stays where a pin has pushed it.
export const ended=(teeth,kind,remove=[])=>Object.keys(pins).some(k=>!lost(remove,'feeler.'+k)&&(lost(remove,'feelerSpring.'+k)||
  (k==='end'||held(k,kind===k,remove))&&!lost(remove,'pin.'+k)&&!lost(remove,'wheel.place')&&teeth.place===pins[k]))
// The spacers which the plungers, the digit slide and the magnitude dog put in.
// A spring draws each one out again. Without it the spacer stays in, unless a
// rocker pulls it.
// A digit in the divisor tips a rocker which draws the step spacer of the row
// wheel out. The dog, or a pin at the end of the scan, tips another, which
// draws out the step spacer of the place wheel and pushes the other in. The
// pin comes while the tappet is up and holds both spacers, so its finger tips
// first and a spring takes the rocker along later. A buffer yields in the
// plunger's wire when a rocker works against it.
// Either the dog or a pin under the finger tips the rocker of the place wheel.
export const thrown=(order,last,remove=[])=>(!!order&&!lost(remove,'wire.order')||!!last&&!lost(remove,'finger')&&!lost(remove,'fingerSpring'))&&!lost(remove,'rocker.place')
export function asked(r,{digit=false,order=false,last=false}={},remove=[]){
  const has=k=>!lost(remove,k),wire=(k,on)=>!!on&&has('wire.'+k)
  const scan=wire('compare',r.compare)&&has('buffer.compare'),home=thrown(order,last,remove),drawn=wire('digit',digit)&&has('rocker.row')
  const put={
    decade:{step:wire('down',r.down),clear:wire('top',r.top)},
    row:{step:wire('divisor',r.divisor)&&has('buffer.divisor')&&!drawn,clear:wire('signs',r.signs)},
    place:{step:scan&&!home,clear:home}
  }
  for(const id of counting)for(const k of ['step','clear'])if(lost(remove,'back.'+k+'.'+id))put[id][k]=k==='clear'||!(id==='row'?drawn:id==='place'&&home)
  return put
}
// The tappet rises only if its whole path from the shaft is there. Without
// its spring it stays up after the first turn, and no spacer can pass below.
const rises=(id,remove)=>!['cam.','tappet.','spring.'].some(k=>lost(remove,k+id))
// One stroke of a wheel. `at` is the tooth while the tappet is up, `to` the
// tooth which the click keeps, and `stopped` that the pawl met the end stop.
export function stroke(id,tooth,{step,clear},remove=[]){
  const up=rises(id,remove),has=k=>!lost(remove,k+'.'+id),{start}=wheels[id]
  const holds=has('click')&&has('clickSpring'),home=has('returnSpring')?start:tooth
  if(!has('wheel'))return {from:tooth,at:tooth,to:tooth,step:false,clear:false,stopped:false}
  const push=up&&!!step&&has('step')&&has('pawl')&&has('pawlSpring'),lift=up&&!!clear&&has('clear')&&has('riser')
  const stopped=push&&tooth===0,at=!push&&(lift||!holds)?home:push&&!stopped?tooth-1:tooth
  // While the click is up the wheel sinks back with the pawl.
  return {from:tooth,at,to:!holds?home:push&&lift?tooth:at,step:push,clear:lift,stopped}
}
// All three wheels in one turn. `r` are the plungers which are in, `s` the
// stroke whose digit slide and magnitude dog the wires feel. The dog keeps an
// earlier answer until the next comparison, when the wheel is at home.
export function counted(teeth,s,remove=[]){
  const p=s.probe,kept=(s.counter?.order??(s.kind==='signs'?s.reading:s.choice)?.order)?.notch,known={digit:s.counter?.axis==='J'&&s.counter.blocked===false,order:p?Number.isFinite(p.latch)&&verdict(p.latch)!==0:!!kept,last:!!p?.last}
  const put=asked(s.plungers??{},known,remove)
  return Object.fromEntries(counting.map(id=>[id,stroke(id,teeth[id],put[id],remove)]))
}

// Positions for the drawing. A stroke whose condition is not yet known shows
// its tappet rising alone.
export function countFrame(strokes,phi){
  return Object.fromEntries(counting.map(id=>{
    const s=strokes[id],lift=disc.follow(id,phi)*disc.lift,p=pitch(id),free=disc.lift-p
    const [,,down]=disc.laws[id],clamp=v=>Math.max(0,Math.min(1,v)),falling=phi>=down
    // The pawl moves the wheel over the last of its stroke. The click is out
    // of the teeth just before the tappet reaches its full height.
    const u=clamp((lift-free)/p),gone=clamp((lift-release[0])/(release[1]-release[0])),k=s.step?u:gone
    // Once the pawl has passed the click, the tooth stays as the tappet falls.
    const tooth=falling?s.to+(s.at-s.to)*u:s.from+(s.at-s.from)*k
    return [id,{lift,tooth,from:s.from,falling,step:s.step,clear:s.clear,stopped:s.stopped,engaged:s.step?falling?u:clamp(lift/free):0}]
  }))
}
