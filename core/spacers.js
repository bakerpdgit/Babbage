// [CONCEIVED] Fingers between the discs of the reader shaft or of the rear
// shaft and the plungers below them. A finger slides 2 mm along its rod to stand under its disc.
// Fingers which work together share a rail. A spring pushes the rail in, and
// a bail driven from the same shaft holds every rail out while the next
// command is being set. Angles in degrees, lengths in installed mm.
import {discs} from './cam-cut.js'
import {throwAt,lifts,turning} from './heads.js'
import {answered} from './keys.js'
import {MechanicalFault} from './fault.js'

export const travel=2
// A raised bail holds its rails out. The early bail lets go once the fence of
// the command has dropped. The late one waits until the slides of the counter
// and the magnitude beam are clamped. At the rear one bail serves the probes.
// The other lets the armed stop bolt in and fetches it back a turn later.
export const bails=discs({
  early:[[-22,-7,5,22],[338,353,365,382]],
  late:[[-17,-5,240,255],[343,355,600,601]],
  probes:[[-22,-7,5,22],[338,353,365,382]],
  bolts:[[210,222,273,285]]
},{base:12,lift:1})
// `kind` tells the movements of the Mill apart. Two rails of one kind may
// stand in together unless they fill the same `place`. Rails of another
// `bank` work other mechanisms.
const rail=(bail,kind,place,laws,bank='reader')=>({bail,kind,place,laws,bank})
const four=(id,...tracks)=>Object.fromEntries(tracks.map(k=>[id+'.'+k,k]))
const probe=['approach','capture','unclamp','erase']
export const rails={
  compare:rail('early','scan','read',{'index.0':'index','index.1':'index','index.2':'index','index.3':'index',
    'read.left':'read','read.right':'read',beamLock:'beamLock',withdraw:'withdraw',centre:'centre'}),
  finished:rail('late','scan','home',{'home.0':'scanHome','home.1':'scanHome','home.2':'scanHome','home.3':'scanHome'}),
  testJ:rail('early','J','test',{'J.index':'index','J.touch.0':'touch','J.touch.1':'touch','J.trip':'trip'}),
  releaseJ:rail('late','J','release',{'J.park':'park','J.unlock':'unlock','J.retract':'retract'}),
  countJ:rail('early','count','count',{'J.countUnlock':'countUnlock','J.countRetract':'countRetract','J.countPark':'countPark','J.draw':'milldraw'}),
  testQ:rail('early','Q','test',{'Q.index':'index','Q.touch.0':'touch','Q.touch.1':'touch','Q.trip':'trip'}),
  countQ:rail('early','count','count',{'Q.countUnlock':'countUnlock','Q.countRetract':'countRetract','Q.countPark':'countPark','Q.return':'millreturn'}),
  Isource:rail('early','A','source',{'I.source':'millsource'}),
  Jsource:rail('early','A','source',{'J.source':'millsource'}),
  Adraw:rail('early','A','face',{'A.draw':'milldraw'}),
  Areturn:rail('early','A','face',{'A.return':'millreturn'}),
  Pdraw:rail('early','P','face',{'P.draw':'milldraw'}),
  Preturn:rail('early','P','face',{'P.return':'millreturn'}),
  signs:rail('probes','probe','probe',{...four('I','approach','capture'),...four('J','approach','capture')},'probes'),
  zero:rail('probes','probe','probe',{...four('A',...probe),...four('I','unclamp','erase'),...four('J','unclamp','erase')},'probes'),
  guardP:rail('probes','probe','probe',four('P',...probe),'probes'),
  guardQ:rail('probes','probe','probe',four('Q',...probe),'probes'),
  round:rail('bolts','bolt','bolt',{round:'bolt'},'bolts'),
  minus:rail('bolts','bolt','bolt',{minus:'bolt'},'bolts')
}
export const fingers=Object.fromEntries(Object.entries(rails).flatMap(([id,{laws}])=>Object.entries(laws).map(([f,law])=>[f,{law,rail:id}])))

const lost=(remove,id)=>!!remove?.length&&remove.includes('spacers.'+id)
const path=(bail,...ids)=>ids.map(k=>k+'.'+bail)
// The cam pushes a lever, and the lever pushes the plate against the rails.
// The spring under the lever brings all three back.
const pushes=(bail,remove)=>!path(bail,'cam','lever','plate').some(k=>lost(remove,k))
// A shaft at rest holds up every bail but the one of the stop bolts.
const shaftOf=bail=>bail==='probes'||bail==='bolts'?'rear':'reader'
const yields=(bail,remove)=>!lost(remove,'bailSpring.'+bail)&&(bail==='bolts'||turning(remove,shaftOf(bail)))

// The rails which stand in during one turn. `want` comes from the keys, and its
// `bolt` tells whether an armed stop may be used. `kept` could not be pushed out at
// the end of the turn before.
export function inserted(want,kept={},remove=[]){
  const set={}
  for(const [id,{bail}] of Object.entries(rails)){
    if(kept[id])set[id]=bail==='bolts'?'armed':'kept'
    else if(want[id]&&yields(bail,remove)&&!lost(remove,'rail.'+id)&&!lost(remove,'railSpring.'+id))set[id]=true
  }
  // A bolt rail which leans on its latch has not moved yet.
  const list=Object.keys(set).filter(id=>rails[id].bail!=='bolts'||set[id]==='armed')
  for(const a of list)for(const b of list)if(a<b&&rails[a].bank===rails[b].bank&&(rails[a].kind!==rails[b].kind||rails[a].place===rails[b].place))
    throw new MechanicalFault(5,'spacers.rail.'+b,'rail '+a,'Two movements of the Mill coupled at once','interlock')
  // A bolt which stays up stands in the way of every other stroke of the racks.
  const up=list.find(id=>set[id]==='armed'),racks=list.some(id=>['face','source','count'].includes(rails[id].place))
  if(up&&racks&&!want.bolt)throw new MechanicalFault(30,'finish.stop','crossbar','Stop bolt left up under the racks','interlock')
  return set
}
// The bail could not clear these before the next command dropped.
export function remaining(set={},p,remove=[]){
  const out={}
  for(const id of Object.keys(set))if(rails[id].bail==='bolts'){
    if(set[id]==='armed'?!pushes('bolts',remove):settled(id,p))out[id]=true
  }else if(!pushes(rails[id].bail,remove)&&(rails[id].bail!=='late'||set[id]==='kept'||settled(id,p)))out[id]=true
  return out
}
// The late rails wait for an answer. The latch of a stop bolt holds its own
// rail, and the blades of two keys hold the others.
const settled=(id,p)=>!p?false:rails[id].bail==='bolts'?p.socket===id:answered(id,p)
export function stands(p,id){
  const state=p.rails?p.rails[id]:true
  if(rails[id].bail==='bolts')return state==='armed'
  return state==='kept'||!!state&&(rails[id].bail!=='late'||settled(id,p))
}
// How far a stop bolt's rail stands in: armed at the end of one turn, used and
// fetched back in the next.
export function bolted(id,p,phi){
  const state=p.rails?.[id],out=bails.follow('bolts',phi)
  if(state==='armed')return phi<=240?pushes('bolts',p.remove)?1-out:1:pushes('bolts',p.remove)?0:1
  return state&&phi>=273&&settled(id,p)?1-out:0
}
// Without its spring a plunger stays down, as if its cam pressed for ever.
export const dropped=(p,f)=>lost(p.remove,'spring.'+f)
export const coupled=(p,f)=>stands(p,fingers[f].rail)&&!['cam.','finger.','plunger.'].some(k=>lost(p.remove,k+f))
// What reaches the end of a plunger, as a fraction of its full stroke.
export function carried(p,f,phi){
  if(dropped(p,f))return 1
  if(!coupled(p,f))return 0
  const {law,rail}=fingers[f]
  if(!turning(p.remove,shaftOf(rails[rail].bail)))return 0
  const u=throwAt(law,phi)/lifts(law)
  return u<1e-9?0:u>1-1e-9?1:u
}
