// [CONCEIVED] One continuous camshaft works all three card readers. Each
// cut disc drives a spring-loaded tappet. A spacer couples that tappet to
// its lever during the strokes which need it; otherwise the lever rests.
// Nothing here knows which card is wanted. All dimensions in mm.
import {discs,lobes} from './cam-cut.js'
import {coupling} from './supervisor.js'
import {MechanicalFault} from './fault.js'

export const disc=discs({
  index:[60,180,215,330],
  detent:[30,55,180,210],
  press:[210,255,285,330],
  release:[6,30,255,270],
  reset:[30,45,45,60],
  railDown:[255,330,335,350],
  railUp:[120,180,210,255],
  pressTrip:[255,270,330,345],
  railTrip:[180,200,330,345],
  // The variable pins stay down between cards, so they are the memory of
  // the machine. One disc takes their weight, lowers them and presses again.
  hold:[[6,24,27,45],[210,255,285,330]],
  holdTrip:[6,27,60,90],
  lateDetent:[45,60,180,210],
  bail:[6,45,225,255],
  step:[60,120,285,330],
  feel:[150,180,285,330],
  lateBail:[6,45,330,350],
  seat:[30,60,180,210],
  long:[30,60,315,345],
  stops:[6,45,180,210],
  judge:[90,150,300,350],
  land:[315,330,335,350],
  print:[184,214,226,254]
},{base:32,lift:3}) // large enough to keep every flank under 30 degrees
// Travel at the far end of each lever.
export const travel={index:12.5,detent:12.5,press:11.3,release:2.2,reset:2.8,rail:19.5,trip:3,
  bail:3.5,step:2.4,feel:12.5,seat:3,stops:8.5,judge:8,land:6,print:8}
export const pinionRadius=travel.index*2/Math.PI // one face of a square prism
// Each train is one disc, tappet, spacer, lever, rod and return spring.
export const trains={
  index:{cam:'index',gate:['card'],bank:'cards'},
  opDetent:{cam:'detent',gate:['card'],bank:'operation'},
  opPress:{cam:'press',gate:['card'],bank:'operation'},
  opRelease:{cam:'release',gate:['card'],bank:'operation'},
  opReset:{cam:'reset',gate:['card'],bank:'operation'},
  varDetent:{cam:'lateDetent',gate:['card'],bank:'variable'},
  varPress:{cam:'hold',gate:['card'],bank:'variable'},
  varTrip:{cam:'holdTrip',gate:['card'],bank:'variable'},
  numIndex:{cam:'index',gate:['number'],bank:'number'},
  numDetent:{cam:'detent',gate:['number'],bank:'number'},
  numPress:{cam:'press',gate:['number','load'],bank:'number'},
  railDown:{cam:'railDown',gate:['number'],bank:'number'},
  railUp:{cam:'railUp',gate:['load'],bank:'number'},
  pressTrip:{cam:'pressTrip',gate:['load'],bank:'number'},
  railTrip:{cam:'railTrip',gate:['load'],bank:'number'},
  // The Store selector, see core/address.js.
  adBail:{cam:'bail',gate:['address','judge'],bank:'address'},
  adStep:{cam:'step',gate:['address'],bank:'address'},
  adFeel:{cam:'feel',gate:['address'],bank:'address'},
  nmBail:{cam:'lateBail',gate:['number'],bank:'address'},
  nmStops:{cam:'stops',gate:['load'],bank:'address'},
  stPress:{cam:'seat',gate:['read','write','load'],bank:'address'},
  stHold:{cam:'long',gate:['read'],bar:'read',bank:'address'},
  // The backing gear, see core/backing.js.
  bkJudge:{cam:'judge',gate:['judge'],bank:'backing'},
  bkLand:{cam:'land',gate:['card'],bar:'land',bank:'backing'},
  // The carriage of the printer, see core/printer.js.
  prPress:{cam:'print',gate:['print'],bar:'printer',bank:'printer'}
}
// The sliding bar which carries a train's spacer in a given stroke.
export const barOf=(id,stroke)=>trains[id].bar??(stroke==='read'||stroke==='write'?'transfer':stroke)
const links=['cam','tappet','spacer','lever','rod']
const lost=(remove,id)=>remove.includes('cards.'+id)
// Lift delivered by one train. A lost link delivers nothing. A lost spring
// leaves the lever where the cam last pushed it.
// A rail of the supervising barrel pushes the bar of spacers home.
export const spacer=coupling
export function delivered(id,stroke,phi,remove=[]){
  const {cam,gate}=trains[id]
  if(!gate.includes(stroke))return 0
  if(!remove.length)return seated(id,phi,disc.follow(cam,phi))
  if(lost(remove,'gate.'+barOf(id,stroke))||(bar=>bar&&remove.includes('supervisor.line.'+bar))(trains[id].bar)||links.some(k=>lost(remove,k+'.'+id)))return 0
  const turning=!['takeoff','shaft','journals'].some(k=>lost(remove,k))
  const h=disc.follow(cam,turning?phi:0)
  return seated(id,phi,turning&&lost(remove,'spring.'+id)&&phi>=lobes(disc.laws[cam])[0][1]?1:h)
}
// A spacer slides only while its tappet is home. A lever that fails to
// return would trap it and leave the pawl short of the next tooth.
function seated(id,phi,h){
  if(h>0&&spacer(phi)<1)
    throw new MechanicalFault(phi,'cards.tappet.'+id,'spacer','Lever failed to return','interlock')
  return h
}
// Which discs a stroke of the engine may use.
export const cardStroke=s=>s.kind==='index'?'card':s.numberPress||s.address||s.print?s.kind:s.route?.store?.kind
// At the end of a turn every spacer goes home, so every lever must be up.
export function settle(stroke,remove=[]){
  if(stroke&&remove.length)for(const id of Object.keys(trains))delivered(id,stroke,360,remove)
}
// The rack returns under its pawl. A ratchet wheel keeps what it was given,
// and only the raised pawl of the selected direction can turn the prism.
function prism(train,h,phi,stroke,remove,step){
  const pawl=train==='numIndex'?'number':step<0?'back':'forward'
  const bank=train==='numIndex'?'number':'card'
  if(remove.length&&(['rack.'+pawl,'pawl.'+pawl,'ratchet.'+bank,'chain.'+bank].some(k=>lost(remove,k))||
    bank==='card'&&lost(remove,'reverse')&&step<0))return 0
  const [,top]=disc.laws.index
  return phi<top?h:delivered(train,stroke,top,remove)
}
// A catch takes the number press, and later the stop rail, at full stroke
// and holds it into the next turn. There the cam takes the load again
// before the trip opens the catch, so the return stays under control.
function caught(p,phi,stroke,[id,push,trip,lift]){
  const {remove=[]}=p,at=(k,t)=>delivered(k,stroke,t,remove),law=k=>disc.laws[trains[k].cam][1]
  const fitted=!lost(remove,'catch.'+id)
  if(stroke==='number'){
    const cam=at(push,phi),top=law(push)
    return fitted&&phi>=top&&at(push,top)===1?1:cam
  }
  const cam=at(lift,phi),open=law(trip)
  at(trip,phi) // the trip lever must also come home
  const freed=phi>=open&&at(trip,open)===1&&at(lift,open)===1
  return Math.max(cam,Number(fitted&&!freed))
}
// The pins of the last card stay down until this turn. The disc takes their
// weight, the trip opens the catch, and the same disc lets them out. After
// the next card they stay down again.
function retained(p,phi){
  const {remove=[]}=p,at=(k,t)=>delivered(k,'card',t,remove),fitted=!lost(remove,'catch.pins')
  const cam=at('varPress',phi)
  if(phi<120){
    const freed=phi>=27&&at('varTrip',27)===1&&at('varPress',27)===1
    return Math.max(cam,Number(!!p.latched&&!freed))
  }
  at('varTrip',phi)
  if(p.latched&&!(at('varTrip',27)===1&&at('varPress',27)===1))return 1
  return fitted&&phi>=255&&at('varPress',255)===1?1:cam
}
// Travel of the prism, detent and pin press of one reader.
export function pressDrive(p,phi,stroke='card'){
  const {remove=[],step=1}=p,at=id=>delivered(id,stroke,phi,remove)
  if(p.bank==='number'){
    const press=caught(p,phi,stroke,['press','numPress','pressTrip','numPress'])
    if(stroke==='load')return {rack:0,index:1,detent:0,press}
    const rack=at('numIndex')
    return {rack,index:prism('numIndex',rack,phi,stroke,remove,1),detent:at('numDetent'),press}
  }
  const name=p.bank==='operation'?'op':'var',rack=at('index')
  return {rack,index:prism('index',rack,phi,stroke,remove,step),detent:at(name+'Detent'),
    press:name==='var'?retained(p,phi):at('opPress')}
}
// The rail lowers the number stops in one turn and lifts them in the next.
export const railDrive=(p,phi,stroke)=>caught(p,phi,stroke,['rail','railDown','railTrip','railUp'])
export const keyDrive=(p,phi)=>({lift:delivered('opRelease','card',phi,p.remove),
  reset:travel.reset*delivered('opReset','card',phi,p.remove)})
