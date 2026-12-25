// [CONCEIVED] From the pins of a card to one selector rod of the Store.
// Six feelers read one word at a time and pull notched bars along the top
// of the Store. Each column has sprung plates whose teeth pass the bars at
// its own address only. The plate which enters puts its lug between the
// press bar and that column's rod. Nothing here picks a column by number.
// All dimensions in mm.
import {columns} from './program.js'
import {MechanicalFault} from './fault.js'
import {delivered} from './card-drive.js'
import {ease} from './cam-cut.js'

export const size={
  code:2.5,digit:2,       // travel of a code bar, and of a digit bar per digit
  index:1.2,snail:.3,     // travel of the index bar per step of V3's snail
  notch:1.5,plate:1.2,    // width of a notch and of the plate which enters it
  entry:3.5,              // depth of a plate in its notches
  feel:12.5,near:8.5,slack:.5, // feeler stroke, gap to a proud tail, lost motion
  press:1,play:.7,        // press bar, and the gaps it closes before the rod moves
  word:2.4                // pitch of the words on a card
}
const proud=7.87          // a pin stopped by paper, see core/variable.js
const codes=['code.0','code.1','code.2','code.3','code.4']
export const bars=[...codes,'index','turns','tens','units']
const word=code=>Object.fromEntries(codes.map((k,i)=>[k,code&(1<<i)?size.code:0]))
// Codes 25 and 26 have no column of their own. Their plates also read a
// second bar, so the column moves with V3 or with a ratchet.
export const plates=[
  ...columns.map(id=>({column:id,teeth:word(id)})),
  ...[1,2,3,4].map(n=>({column:20+n,teeth:{...word(25),index:size.index*n}})),
  ...[0,1,2].map(k=>({column:22+k,counts:true,teeth:{...word(26),turns:size.digit*k}})),
  // The number slides stand 1 mm below home at figure 0.
  ...columns.map(id=>({column:id,teeth:{tens:1+2*Math.floor(id/10),units:1+2*(id%10)}}))
].map((p,id)=>({...p,id}))

// Flats on the snail of V3's units wheel. Each lets the feeler in one step
// further. The figures which no column answers to have the outermost flat.
export const snail=[0,1,2,3,4,0,0,0,0,0]
export const flat=n=>12.4-size.snail*snail[n]

// Shift of the index bar, for a figure on V3 and the lift of the bail.
export const indexSeen=(figure,h,remove=[])=>['snail','follower'].some(k=>lost(remove,k))?0:
  size.index*Math.max(0,Math.min(snail[figure],(3.3*h-.9)/size.snail))
const lost=(remove,id)=>remove.includes('address.'+id)
function jam(phi,id,why){
  throw new MechanicalFault(phi,'address.'+id,'Store selector',why,'interlock')
}
export const parked=()=>({word:0,plate:-1,restore:0,turns:0,bars:Object.fromEntries(bars.map(k=>[k,0]))})
const admits=(plate,shifts,remove)=>!lost(remove,'plate.'+plate.id)&&!lost(remove,'plateSpring.'+plate.id)&&
  Object.entries(plate.teeth).every(([k,at])=>Math.abs(shifts[k]-at)<=(size.notch-size.plate)/2)
export const admitted=(shifts,remove=[])=>plates.filter(p=>admits(p,shifts,remove))

// `state` is the hardware as the last stroke left it. `tips` holds the
// pins of the card, `index` the units wheel of V3.
export const prepareAddress=(state,tips,index,remove=[])=>({kind:'address',state,tips,index,remove})
export const prepareClearing=(state,index,remove=[])=>({kind:'judge',state,index,tips:null,remove})
export const prepareSetting=(state,index,remove=[])=>({kind:'number',state,index,remove})

function feelers(p,at,feel){
  const reach=size.feel*feel
  return Array.from({length:6},(_,i)=>{
    if(lost(p.remove,'feeler.'+i))return 0
    // The stop of its bar halts a feeler which found a hole.
    const tail=p.tips?.[6*at+i]??Infinity
    return Math.max(0,Math.min(reach,size.near+tail-proud,size.near+size.slack+size.code))
  })
}
const pull=(advance,most)=>Math.max(0,Math.min(most,advance-size.near-size.slack))

// `slides` are the figures of a number card, while the press lowers them.
// `released` tells that the backing gear has lifted both ratchet pawls.
export function addressFrame(p,phi,slides,released=false){
  const {state,remove,kind}=p,at=id=>delivered(id,kind,phi,remove)
  const number=kind==='number'
  const bail=lost(remove,'bail')?0:at(number?'nmBail':'adBail')
  const step=number?0:at('adStep'),feel=number?0:at('adFeel')
  // The old plate locks the bars until it has left them all.
  const freed=phi>=45&&delivered(number?'nmBail':'adBail',kind,45,remove)===1&&!lost(remove,'bail')
  const home=freed?ease(phi,45,60):0
  // Before it is freed, a bar stands where its plate holds it.
  const back=k=>lost(remove,'barSpring.'+k)?state.bars[k]:state.bars[k]*(1-home)
  const shifts=Object.fromEntries(bars.map(k=>[k,back(k)]))
  shifts.turns=state.turns*size.digit
  // The plate cocks a sprung pawl as it enters. The spring can pull the bar
  // on by one tooth only when the tooth of the plate has left its notch.
  const kicked=freed?1:Math.max(0,Math.min(1,(bail-.92)/.08))
  if(plates[state.plate]?.counts&&!['kick','pawl'].some(k=>lost(remove,k)))
    shifts.turns+=size.digit*kicked
  if(released&&!lost(remove,'barSpring.turns'))shifts.turns*=1-ease(phi,150,180)
  const turns=Math.round(shifts.turns/size.digit)
  const proven=codes.concat('tens','units').every(k=>shifts[k]===0)
  let carriage=state.word,probe=[0,0,0,0,0,0],restore=state.restore*(1-home)
  if(!number){
    // The home plate enters only when every bar is back. Until it does, its
    // tail blocks the rack of the carriage.
    const top=phi>=120?delivered('adStep',kind,120,remove):step
    if(proven||feel>0)carriage+=lost(remove,'pawl.word')||lost(remove,'rack.word')?0:top
    const held=phi>=180?delivered('adFeel',kind,180,remove):feel
    probe=feelers(p,Math.round(carriage),feel)
    const set=feelers(p,Math.round(carriage),held)
    set.slice(0,5).forEach((v,i)=>{
      if(!lost(remove,'line.'+i)&&held)shifts[codes[i]]=Math.max(shifts[codes[i]],pull(v,size.code))
    })
    if(held&&!lost(remove,'line.5'))restore=pull(set[5],size.code)/size.code
  // A slide pushes its bar but cannot pull it. The plate holds the bars when
  // the slides rise again.
  }else if(slides)for(const [i,k] of ['tens','units'].entries())
    if(!lost(remove,'line.'+k))shifts[k]=Math.max(shifts[k],slides[i])
  // The snail feeler is let in while the plates are out.
  const seen=h=>indexSeen(p.index,h,remove)
  const toothed=(id,k)=>k in (plates[id]?.teeth??{})
  const opening=number?phi>=330:phi>=225
  // Without its spring the bar stays as far out as a feeler ever drew it.
  const slack=lost(remove,'barSpring.index'),left=slack?state.bars.index:0
  if(freed||!toothed(state.plate,'index'))shifts.index=Math.max(left,freed?shifts.index:0,seen(opening?1:bail))
  for(const k of bars)if(lost(remove,'bar.'+k))shifts[k]=0
  // Every plate is pressed forward as the bail retires. Most stop at once
  // against solid bar.
  const entered=opening?admitted(shifts,remove):[]
  const depth=size.entry*(1-bail)
  const inside=opening?entered.map(e=>e.id):state.plate<0||freed?[]:[state.plate]
  // A plate with no tooth for the index bar lets it go home with its feeler.
  if(opening&&!slack&&!inside.some(i=>toothed(i,'index')))shifts.index=lost(remove,'bar.index')?0:seen(bail)
  const cocked=inside.some(i=>plates[i].counts)?Math.max(0,depth-.5):0
  const kick=lost(remove,'kick')?0:!opening&&!freed&&plates[state.plate]?.counts?Math.max(cocked,2.5*(1-kicked)):cocked
  return {kind,bail,step,feel,kick,carriage,probe,shifts,restore,turns,proven,inside,depth,
    label:number?(phi<45?'Clear plates':phi<330?'Read address':'Enter plate'):
      phi<45?'Clear plates':phi<60?'Free code bars':phi<120?'Next word':phi<150?'Word in place':
      phi<180?'Feel pins':phi<225?'Bars set':phi<255?'Enter plate':'Column held'}
}
export function addressStop(p,phi,slides,released){
  const f=addressFrame(p,phi,slides,released)
  if(phi===60&&f.inside.length)jam(phi,'plate','Plate still in the code bars')
  if(p.kind==='number'&&phi===240&&!f.proven)jam(phi,'home','Code bar failed to come home')
  if(p.kind==='address'){
    if(phi===120&&!f.proven)jam(phi,'home','Code bar failed to come home')
    if(phi===150&&f.carriage!==p.state.word+1)jam(phi,'carriage','Reading carriage between words')
    if(phi===330&&f.probe.some(Boolean))jam(phi,'feeler','Feelers still among the pins')
  }
  // After a judge stroke the bars are blank and no plate may enter.
  if(p.kind==='judge'){
    if(phi===360&&f.inside.length)jam(phi,'plate','Plate entered blank bars')
  }else if(phi===(p.kind==='number'?360:255)){
    if(f.inside.length!==1)jam(phi,'plate',f.inside.length?'Two plates entered':'No such Store column')
    if(f.depth!==size.entry)jam(phi,'plate','Plate short of its notches')
  }
  if(phi===360)p.result={word:f.carriage,plate:f.inside[0]??-1,restore:f.restore,turns:f.turns,
    bars:{...f.shifts}}
  return f
}
// What the hardware now points at.
export function selected(state,phi=0){
  const plate=plates[state?.plate]
  if(!plate)jam(phi,'plate','No column selected')
  return {id:plate.column,restore:state.restore===1}
}
// Drop of the press bar in mm. On a restoring read the restore lug lets a
// second disc hold the bar down for the return.
export function pressBar({state,kind},phi,remove=[]){
  if(['pressBar','pressBail'].some(k=>lost(remove,k)))return 0
  const short=delivered('stPress',kind,phi,remove)
  const long=state.restore===1&&!lost(remove,'restoreLug')?delivered('stHold',kind,phi,remove):0
  return size.press*Math.max(short,long)
}
// The bar reaches a selector rod only through the lug of the plate. It
// first takes up the gaps on both sides of that lug.
export function storePress(press,phi,remove=[]){
  if(!plates[press.state.plate])return 0
  return Math.max(0,Math.min(1,(pressBar(press,phi,remove)-size.play)/(size.press-size.play)))
}
// Between addresses the bars, the plate and the restore slide stay put. A
// card stroke trips the carriage home while the pins are lifting.
export function restFrame(state,kind,phi,remove=[]){
  const fitted=!['homeTrip','homeSpring'].some(k=>lost(remove,k))
  const back=kind==='card'&&fitted&&delivered('varTrip','card',27,remove)===1?ease(phi,27,45):0
  return {kind:'rest',bail:0,step:0,feel:0,carriage:state.word*(1-back),probe:[0,0,0,0,0,0],
    shifts:{...state.bars},restore:state.restore,turns:state.turns,proven:true,
    inside:state.plate<0?[]:[state.plate],depth:state.plate<0?0:size.entry,
    kick:plates[state.plate]?.counts&&!lost(remove,'kick')?size.entry-.5:0}
}
