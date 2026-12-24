// Installed clearance of the limit feelers, their bail and the keys under the
// limit strikers, and proof that what is drawn is what the solver reads: a
// feeler goes in only past its plate, a spacer comes down with its feeler, and
// a key stands under a striker only while its command or rail pushes it.
import {Box3,Raycaster,Vector3} from 'three'
import {fixture} from './transmission.js'
import {collect,clashes,loose} from './install.js'
import {Machine} from '../core/machine.js'
import {follower,released,spanOf,open,keyed,banks} from '../core/control-train.js'
import {receivers,strikers,plates,pin} from '../geometry/limits.js'
import {lean} from '../geometry/spacers.js'
import {work} from './decks.js'

// Wires hang in sheaths, which hold them without touching in the model.
const mounted=/^(fixed|limitLine)/
export const joint=(a,b)=>{
  const pair=(x,y)=>/^Limit line /.test(x.name)&&/^Limit (pin|wire) /.test(y.name)
  return pair(a,b)||pair(b,a)
}
const near=(a,b,id,tolerance=.02)=>{if(!(Math.abs(a-b)<=tolerance))throw Error(id+' stands '+(a-b).toFixed(3)+' mm out of place')}
const sight=new Raycaster(),v=new Vector3(),down=new Vector3(0,-1,0),up=new Vector3(0,1,0)
const box=o=>new Box3().setFromObject(o,true)
const way=(from,dir,solid)=>{
  sight.set(v.fromArray(from).addScaledVector(dir,-1),dir)
  const [hit]=sight.intersectObject(solid,false)
  return hit?hit.distance-1:Infinity
}
export function inspectLimits(engine,m,stats={}){
  const {limits}=engine.train,s=m.stroke,phi=m.phi,note=k=>{stats[k]=(stats[k]??0)+1}
  const get=(set,n)=>{const o=set.parts.get(n);if(!o)throw Error('No solid '+n);return o}
  const at=n=>get(limits,'Limit '+n),seen=n=>box(get(engine.train,n))
  // The push rides on the yoke of the bail disc and holds the round foot of the
  // bail between two lips. The spring of a feeler drives its arm down onto the
  // bar of the bail, or its nose onto the plate.
  const push=box(at('push')),foot=new Vector3(0,-5.917,0).applyMatrix4(at('bail').matrixWorld)
  near(push.max.x,seen('Yoke feel').min.x,'Push of the bail',.001)
  near(foot.x,push.min.x+.675,'Foot of the bail between its lips',.06);note('bail')
  for(const id of Object.values(banks)){
    const lever=at('feeler '+id),spacer=seen('Spacer '+id),slot=box(at('slot '+id)),rod=box(at('rod '+id)),head=seen('Reader head sense'+receivers[id].line)
    near(slot.min.y,spacer.max.y,'Slot of the '+id+' spacer',.001)
    near(slot.min.x-spacer.min.x,2.05,'Slot of the '+id+' spacer',.001)
    near(rod.min.y,spacer.max.y,'Rod of the '+id+' spacer',.001);note('spacers')
    const plate=box(at('plate '+id));near(id==='width'?plate.max.y:plate.min.y,id==='width'?head.max.y:head.min.y,'Plate of '+id,.001)
    const drop=-49.6-slot.min.y,free=2*released(phi),clear=open(id,spanOf(id,s,m.view))
    if(drop>free+.001)throw Error('Feeler '+id+' runs through its bail')
    // The feeler turns on the drawn pin, and its arm holds the rod between two collars.
    const axle=box(at('pin')),hub=lever.position
    near(hub.x,(axle.min.x+axle.max.x)/2,'Feeler '+id+' on its pin',.001);near(hub.y,(axle.min.y+axle.max.y)/2,'Feeler '+id+' on its pin',.001)
    near(hub.y+6*Math.sin(lever.rotation.z),rod.min.y+3.6,'Arm of the '+id+' feeler',.001)
    const a=lever.rotation.z,tip=box(lever),x=pin.x-Math.sin(a)*(id==='width'?12.23:7.75)
    // The nose is past the near face of the plate only if it may pass.
    if(!clear&&x>plates[id].x+.03&&!(phi>=180&&s.picks?.[id]))throw Error('Feeler '+id+' has gone through its plate at '+phi+'°')
    if(!clear&&free>.6&&!(phi>=180&&s.picks?.[id])){near(x,plates[id].x,'Nose of '+id,.03);note('stopped')}
    if(clear&&drop>1.9){
      const gap=id==='width'?way([plates[id].x+.25,plate.max.y+3,receivers[id].z+.36],down,lever):way([plates[id].x+.25,plate.min.y-3,receivers[id].z+.36],up,lever)
      if(!(gap<Infinity))throw Error('Feeler '+id+' is not over its plate');note('passed')
    }
    if(tip.min.y<-50)throw Error('Feeler '+id+' has left its stand')
    // While its disc lifts, a spacer is right in or right out, or rests on a button.
    const h=follower(id,phi)
    if(h>.001&&drop>1.25&&drop<1.95)throw Error('Spacer '+id+' is half in at '+phi+'°')

    // The key.
    const {x:kx,z:kz,dir}=strikers[id],key=at('key '+id),K=box(key),pushed=dir*(kz-key.position.z),stands=keyed(id,s)
    const core=seen('Core '+id),lift=key.position.y-269.65
    // The rail of the Q feelers leans on its blade while a key holds it back.
    if(phi>=180&&phi<=300){if(stands?pushed<1.7:pushed>(id==='quotient'?lean:0)+.05)throw Error('Key '+id+' stands '+pushed.toFixed(2)+' mm in at '+phi+'°');note('keys')}
    if(lift>.001&&pushed<1.7)throw Error('Key '+id+' is lifted beside its striker')
    if(pushed>1.7)near(K.min.y,core.max.y,'Key '+id+' on its line',.06)
    near(kx,(core.min.x+core.max.x)/2,'Line under the '+id+' striker',.05)
    const source=id==='width'?box(get(engine.supervisor,'Mill key width')).min.z:box(get(engine.heads.spacers,'Rail testQ')).max.x
    const own=box(at('pin '+id)),end=id==='width'?own.max.z+.7:own.min.x
    if(id==='width'){if(source-end>.12||source-end<-.001)throw Error('The width pin stands '+(source-end).toFixed(2)+' mm off its command key')}
    else near(end,source,'Pin of '+id,.001)
    note('wires')
  }
  return stats
}
// Both trips, the same tests without one, and strokes in which nothing goes in.
const last=limitTrial=>()=>{
  const m=new Machine({limitTrial})
  try{while(!m.done)m.step('cycle')}catch(e){if(e.kind==='limit')return [m,m.cycle];throw e}
  throw Error('No trip in '+limitTrial)
}
const first=(make,want)=>()=>{const m=make();while(!m.done){if(want(m.stroke))return [m,m.cycle];m.step('cycle')}throw Error('No such stroke')}
export const cases={
  'width trips':last('product'),
  'width is free':first(()=>new Machine({limitTrial:'product'}),s=>!!s.width),
  'quotient trips':last('quotient'),
  'quotient is free':first(work,s=>s.kind==='sense'&&!!s.counter?.trial),
  'Mill adds':first(work,s=>!!s.mill&&s.kind!=='count'),
  'magnitudes are compared':first(work,s=>!!s.probe&&!s.width&&s.axis==='P'),
  'J is tested':first(work,s=>s.kind==='sense'&&s.counter?.axis==='J')
}
export function auditLimits(step=.5){
  const {engine}=fixture(),set=collect(engine,engine.train.limits.root),found=new Map(),stats={step,poses:0,clear:0,strokes:[]}
  const angles=[...new Set([...Array.from({length:Math.ceil(360/step)},(_,i)=>i*step),150,180,185,240,255,285,310,315])].sort((a,b)=>a-b)
  for(const [id,make] of Object.entries(cases)){
    const [m,cycle]=make(),trips=/trips/.test(id)
    for(const phi of angles){
      if(trips&&phi>=315)break
      m.seek(cycle*360+phi);engine.update(m,true,'engine');engine.root.updateMatrixWorld(true)
      try{inspectLimits(engine,m,stats)}catch(e){throw Error(id+' '+phi+'°: '+e.message)}
      if(phi%Math.max(step,2.5)===0){clashes(set,joint,found,id+'@'+phi);stats.clear++}
      if(phi%120===0){
        const adrift=loose(set,mounted)
        if(adrift.length)throw Error('Unsupported at '+id+' '+phi+'°: '+adrift.slice(0,4).join(' · '))
      }
      stats.poses++
    }
    stats.strokes.push(id+' '+cycle)
  }
  if(found.size)throw Error('Limit feelers foul:\n'+[...found].slice(0,12).map(([k,f])=>k+' at '+f.label+' '+f.at).join('\n'))
  return {...stats,solids:set.own.length,neighbours:set.others.length,tested:set.tested}
}
