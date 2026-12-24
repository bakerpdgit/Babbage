// [CONCEIVED] The supervising barrel orders the strokes of a whole card. It
// has nineteen working flats of twenty. The studs of a flat set the rails
// which couple one stroke. Rings beside the studs say whether a flat is
// wanted, and by whom. The drum runs on until a finger finds a notch.
import {discs,ease} from './cam-cut.js'
import {MechanicalFault} from './fault.js'

export const pitch=18                     // degrees from flat to flat
export const reach=6                      // flats which one stroke can cover
// `rails` are studs. `ring` is the finger whose notch stops the drum here.
export const flats=[
  {id:'card',rails:['card','repeatRun'],ring:'always'},
  {id:'left address',rails:['address'],ring:'always'},
  {id:'left operand',rails:['transfer','I','entry'],ring:'always'},
  {id:'right address',rails:['address'],ring:'always'},
  {id:'right operand',rails:['transfer','J'],ring:'always'},
  {id:'Mill',rails:['mill','repeatMill'],ring:'always'},
  {id:'print',rails:['printer','A'],ring:'print'},
  {id:'result address',rails:['address'],ring:'always'},
  {id:'result',rails:['transfer','A','backMore'],ring:'always'},
  {id:'clear I',rails:['clearI'],ring:'always'},
  {id:'clear J',rails:['clearJ'],ring:'always'},
  {id:'clear P',rails:['clearP'],ring:'long'},
  {id:'clear Q',rails:['clearQ'],ring:'divide'},
  {id:'clear V6',rails:['clearV6'],ring:'sweep'},
  {id:'clear V7',rails:['clearV7'],ring:'sweep'},
  {id:'clear V11',rails:['clearV11'],ring:'sweep'},
  {id:'judge',rails:['judge'],ring:'always'},
  {id:'number',rails:['number'],ring:'number'},
  {id:'load',rails:['load','backNumber'],ring:'number'}
]
export const count=20
export const rails=['card','number','load','address','transfer','judge','printer','mill','entry',
  'I','J','A','clearI','clearJ','clearP','clearQ','clearV6','clearV7','clearV11','repeatRun','repeatMill','backMore','backNumber']
export const rings=['always','print','long','divide','sweep','number']
// Each condition arrives by its own wire. The first five let a finger down,
// the others put a pin in the way of a nose.
export const wires=['print','long','divide','sweep','number','run','mill','more']

// The drum swings to the rails like the cylinder of a Jacquard loom and is
// away from them for most of the turn. The cut of its disc crosses the turn's
// end, so the disc carries it twice. The clamp holds the rails meanwhile.
export const disc=discs({
  cradle:[[-20,-19,-8,6],[9,23,352,366]],
  index:[[-60,-59,40,100],[333,348,420,460]]
},{base:32,lift:3})
export const small=discs({
  clamp:[[-20,-9,6,9],[350,353,366,369]],
  finger:[330,333,335,338]
},{base:32,lift:.5})
export const cams=['cradle','clamp','index','finger']
export const decide=333 // the fingers are up and the drum is about to turn
// How far the rails of the flat in force are pushed. The studs do it as the
// cradle comes in. Then the clamp keeps them until springs draw them back.
export const coupling=phi=>phi<9?Math.max(0,1-2*disc.follow('cradle',phi)):1-ease(phi,350,353)
// The next flat begins to push before the turn ends.
export const early=phi=>phi>=353?Math.max(0,1-2*disc.follow('cradle',phi)):0
const seat=7.5 // the cradle is home, the clamp is closing and nothing has moved yet
const lost=(remove,id)=>remove.includes('supervisor.'+id)
const jam=(phi,id,reason)=>{throw new MechanicalFault(phi,'supervisor.'+id,'Supervising barrel',reason,'interlock')}
const driven=(id,phi,remove)=>{
  if(['shaft','chain','cam.'+id,'lever.'+id].some(k=>lost(remove,k)))return 0
  // Without its spring a lever stays where the first turn left it.
  return lost(remove,'spring.'+id)?1:(id==='cradle'||id==='index'?disc:small).follow(id,phi)
}

// The deck stands with its first number card due. `stuck` names the springs
// which are missing from parts that have moved, for those stay where they are.
export const start=()=>({flat:flats.findIndex(f=>f.id==='number'),end:false,stuck:{}})

// Which rails the studs of a flat push home, as far as their lines reach.
export function engaged(flat,remove=[],stuck={}){
  const set={}
  if(lost(remove,'drum')||driven('cradle',seat,remove)>0||driven('cradle',180,remove)<1)return set
  // Without a clamp the rails follow the drum out again.
  if(driven('clamp',180,remove)!==0||driven('clamp',351,remove)===0)return set
  for(const k of rails){
    const pushed=flats[flat]?.rails.includes(k)&&!lost(remove,'stud.'+flat+'.'+k)||stuck['railSpring.'+k]||stuck['plateSpring.'+k]
    // The four rails of the beams need no line.
    if(pushed&&!lost(remove,'rail.'+k)&&(/^(repeat|back)/.test(k)||!lost(remove,'line.'+k)))set[k]=true
  }
  return set
}
// The one shaft can drive only one of these at a time.
export const strokes=rails.filter(k=>/^(card|number|load|address|transfer|judge|printer|mill|clear.+)$/.test(k))
export function single(set){
  const both=strokes.filter(k=>set[k])
  if(both.length>1)jam(9,'rail.'+both[1],'Two strokes coupled at once')
  return both[0]
}
// What the feelers draw into their wires. The nose of the run rocker and of
// the home disc holds a feeler out; without it the feeler finds a gap.
export function felt(now,remove=[]){
  const f={...now}
  for(const [k,nose] of [['run','sector'],['mill','homeDisc']])
    f[k]=(now[k]||lost(remove,nose))&&!lost(remove,'feeler.'+k)&&!lost(remove,'feelSpring.'+k)
  for(const k of ['long','divide','sweep'])f[k]=now[k]&&!lost(remove,'yoke.'+k)
  f.number=now.number&&!lost(remove,'deck')
  return f
}
// The deck latch. A pull on its click lets the slider go to its spring.
export function latched(state,pull,remove=[]){
  const open=pull&&!lost(remove,'endHook')&&!lost(remove,'line.end')||lost(remove,'deckClick')||lost(remove,'clickSpring')
  return open&&!lost(remove,'deckSpring')?{...state,end:true}:state
}
// `now` holds what the feelers report at the end of the stroke: run and mill
// are still at work, more destinations or numbers are to come, and whether
// the present card asks for the long registers, the sweep or the printer.
export function follow(state,set,now,remove=[]){
  const stuck={...state.stuck},f=felt(now,remove)
  const held=(spring,on)=>{if(on&&lost(remove,spring))stuck[spring]=true;return on||!!stuck[spring]}
  for(const k of rails)held('railSpring.'+k,!!set[k])
  // The plates under the two pilots of the Mill go home by their own springs.
  for(const k of ['mill','entry'])held('plateSpring.'+k,!!set[k])
  const wire=k=>!!f[k]&&!lost(remove,'wire.'+k)
  const whole=(...ids)=>!ids.some(k=>lost(remove,k))
  // A bolt lies under the tail of its finger until its wire draws it out.
  const free=Object.fromEntries(rings.map(k=>[k,k==='always'||!whole('bolt.'+k)||(k==='number'?wire(k):held('boltSpring.'+k,wire(k)))]))
  // A beam moves its bar only when the rail and the condition both push it.
  const beam=(rail,k)=>{const on=k==='number'?wire(k):held('keySpring.'+k,wire(k));return !!set[rail]&&on&&whole('beam.'+k)}
  const pull=(bar,on)=>held('barSpring.'+bar,on&&whole('bar.'+bar))&&whole('line.'+bar)
  const holds=[beam('repeatRun','run'),beam('repeatMill','mill')],backs=[beam('backMore','more'),beam('backNumber','number')]
  const hold=pull('hold',holds.some(Boolean)),back=held('reverseSpring',pull('reverse',backs.some(Boolean)))
  const stay={flat:state.flat,moved:0,stuck}
  const shoe=k=>whole('rack.'+k,'shoe.'+k,'reverse')&&driven('index',348,remove)===1&&driven('index',200,remove)===0
  if(hold||!whole('drum','bail','bailPin')||driven('finger',333,remove)!==1)return stay
  const step=back?-1:1
  if(!shoe(back?'back':'forward'))return stay
  if(driven('finger',345,remove))jam(345,'finger','The fingers stayed up')
  for(let k=1;k<=reach;k++){
    const flat=(state.flat+step*k+count)%count,ring=flats[flat]?.ring
    if(ring&&whole('finger.'+ring)&&free[ring])return {flat,moved:step*k,stuck}
  }
  return jam(348,'finger','No notch within reach of the rack')
}

// Positions for the drawing, in flats and as fractions of full travel.
export function supervisorFrame(p,phi){
  const {remove=[],flat,next}=p,h=Object.fromEntries(cams.map(id=>[id,driven(id,phi,remove)]))
  // The rack runs at one speed. The slipping shoes stop with the drum.
  const run=reach*h.index,moved=next?.moved??0
  const travel=phi>=decide?Math.sign(moved)*Math.min(Math.abs(moved),run):0
  return {...h,flat,rack:run,travel,position:flat+travel,moved,rail:coupling(phi),next:early(phi),to:next?.flat}
}
