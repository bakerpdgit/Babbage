// Installed clearance of the fingers, rails and bails of the reader shaft and
// of the rear shaft, and proof that what is drawn is what the solver reads: a
// finger works when its rail has brought it under its disc, and a rail stands
// where its bail put it.
import {Raycaster,Vector3} from 'three'
import {fixture} from './transmission.js'
import {collect,clashes,loose} from './install.js'
import {rails,fingers,bails,travel,carried,stands,bolted} from '../core/spacers.js'
import {throwAt,lifts,cuts} from '../core/heads.js'
import {stations,banks,pressed,aside,nose,tip,arm,latches,lean} from '../geometry/spacers.js'
import {work,trial,least} from './decks.js'

// The plungers run in holes of the reduction case and of the rear bed, which
// are drawn solid.
const bore=(a,b)=>/^Plunger /.test(a.name)&&/^(Reduction case|Cam bed trim|Rear bed)$/.test(b.name)
export const joint=(a,b)=>bore(a,b)||bore(b,a)
export const bankOf=(engine,which)=>(which==='rear'?engine.rear:engine.heads).spacers
const near=(a,b,id,tolerance=.02)=>{if(!(Math.abs(a-b)<=tolerance))throw Error(id+' stands '+(a-b).toFixed(3)+' mm out of place')}
const sight=new Raycaster(),v=new Vector3(),up=new Vector3(0,1,0)
const way=(from,solid)=>{
  sight.set(v.fromArray(from).addScaledVector(up,-1),up)
  const [hit]=sight.intersectObject(solid,false)
  return hit?hit.distance-1:Infinity
}
function inspectBank(engine,m,which,note){
  const {parts}=bankOf(engine,which),{push,lanes,side,shaft}=banks[which],s=m.stroke,phi=m.phi
  const at=n=>{const o=parts.get(n);if(!o)throw Error('No solid '+n);return o}
  const p={...s.probe??s.counter??s.reading??{},rails:s.rails??{},remove:m.config.remove??[]}
  for(const [id,{plate}] of Object.entries(push)){
    const crank=at('Bail lever '+id),top=new Vector3(nose.x,nose.y,shaft).applyMatrix4(crank.matrixWorld)
    near(way([top.x,top.y,top.z],at('Bail cam '+id)),0,'Lever of the '+id+' bail',.05)
    // The far end of the lever is a round bar of .4 mm.
    const end=new Vector3(0,-arm,side>0?170.7:shaft+5.3).applyMatrix4(crank.matrixWorld)
    near(end.x-.4,at('Bail plate '+id).position.x+.5,'Plate of the '+id+' bail',.02)
    near(plate-at('Bail plate '+id).position.x,aside(id,phi),'Plate of the '+id+' bail');note('bails')
  }
  const drawn={}
  for(const id of Object.keys(lanes)){
    const {bail}=rails[id],x=drawn[id]=-at('Rail '+id).position.x,plate=-(at('Bail plate '+bail).position.x-push[bail].plate)
    if(x<-.001||x>travel+.001)throw Error('Rail '+id+' has left its guides')
    // Nothing but the plate holds back a rail which is free to go in.
    if(bail==='bolts')near(x,bolted(id,p,phi)>0?Math.min(travel,plate):travel,'Rail '+id)
    else if(stands(p,id)&&p.rails[id]!=='kept')near(x,Math.min(travel,plate),'Rail '+id)
    // A rail which its keys hold back leans on a blade, see audit/keys.js.
    else if(p.rails[id]!=='kept')near(x,Math.max(travel-lean,plate),'Rail '+id)
    // The latch of a stop bolt stands in the way of the tooth until it trips.
    if(latches[id]){
      const latch=engine.outputs.parts.get(id+' latch'),near0=latch.position.z-latch.scale.y/2,face=side>0?0:shaft+176-lanes[id][0]+1.2
      if(x>travel-.05&&!(p.rails[id]==='armed'||p.socket===id)&&near0>face-.1)throw Error('Nothing holds back the rail '+id)
      if(x<travel-.05&&near0<face)throw Error('Rail '+id+' has run through its latch')
      note('latches')
    }
    note('rails')
  }
  for(const [f,{law,rail}] of Object.entries(fingers)){
    if(!lanes[rail])continue
    const o=at('Finger '+f),out=stations[f]-o.position.x,lift=throwAt(law,phi)
    near(out,drawn[rail],'Finger '+f+' in its fork',.001)
    // A disc may rise only over a finger which is right in or right out.
    if(lift>.001&&out>.05&&out<travel-lean-.05)throw Error('Finger '+f+' is half under its disc at '+phi+'°')
    const d=out<.05?lift:0,top=new Vector3(0,tip.y,side*tip.z).applyMatrix4(o.matrixWorld)
    if(out<.05){near(way([top.x,top.y,top.z],at('Timing disc '+f)),0,'Finger '+f,.05);note('fingers')}
    else if(out>travel-lean-.05&&way([top.x,top.y-1.5,top.z],at('Timing disc '+f))<Infinity)throw Error('Finger '+f+' stands clear but its disc still reaches it')
    const drop=pressed(0)-at('Plunger '+f).position.y
    near(drop,d,'Plunger '+f,.03);near(drop/lifts(law),carried(p,f,phi),'Clutch of '+f,.08);note('plungers')
  }
}
export function inspectSpacers(engine,m,stats={}){
  for(const which of Object.keys(banks))inspectBank(engine,m,which,k=>{stats[k]=(stats[k]??0)+1})
  return stats
}
// One stroke for each set of rails which can stand in together.
const settled=p=>!!p&&(p.exit!==undefined?!!(p.exit||p.last):!!(p.blocked||p.divisor||p.socket))
const reader={
  'nothing in':[],'scan goes on':['compare','finished',false],'scan ends':['compare','finished',true],
  'J is held':['testJ','releaseJ',false],'J goes home':['testJ','releaseJ',true],'J counts':['countJ'],'Q is tested':['testQ'],'Q counts':['countQ'],
  'I to A':['Isource','Areturn'],'J to A':['Jsource','Areturn'],'I from A':['Isource','Adraw'],'J from A':['Jsource','Adraw'],
  'to A alone':['Areturn'],'divisor from P':['Pdraw'],'sum in P':['Preturn']
}
const rear={
  'nothing in, rear':[],'signs are read':['signs'],'zero is tested':['zero','minus',false],'minus is armed':['zero','minus',true],'minus is set':['minus','Areturn'],
  'guard of P':['guardP','round',false],'guard of Q':['guardQ','round',false],'rounding is armed':['guardQ','round',true],'rounding up':['round','Areturn']
}
// A bolt rail leans on its latch in every turn. It counts where the latch may trip.
const tripping=(id,set)=>rails[id].bail!=='bolts'||set[id]==='armed'||(id==='minus'?set.zero:set.guardP||set.guardQ)
export const cases={...reader,...rear},shares=Object.keys(cases),room=1.2*2**30
export function find(id){
  const [...want]=cases[id],late=typeof want.at(-1)==='boolean'?want.pop():null,key=want.sort().join()
  for(const make of [least,trial,work]){
    const m=make()
    while(!m.done){
      const c=m.cycle,s=m.stroke
      m.step('cycle')
      if(Object.keys(s.rails??{}).filter(k=>tripping(k,s.rails)).sort().join()===key&&(late===null||settled(s.probe??s.counter??s.reading)===late))return [m,c]
    }
  }
  throw Error('No stroke for '+id)
}
export function auditSpacers(step=.5,only){
  const {engine}=fixture(),sets=Object.fromEntries(Object.keys(banks).map(b=>[b,collect(engine,bankOf(engine,b).root)]))
  const found=new Map(),stats={step,poses:0,clear:0,strokes:[]}
  const events=[...Object.values(cuts).flat(),...Object.values(bails.laws).flat(2).map(a=>(a+360)%360)]
  const angles=[...new Set([...Array.from({length:Math.ceil(360/step)},(_,i)=>i*step),...events.filter(a=>a<360)])].sort((a,b)=>a-b)
  for(const id of only===undefined?shares:[only]){
    const [m,cycle]=find(id),set=sets[rear[id]?'rear':'reader']
    for(const phi of angles){
      m.seek(cycle*360+phi);engine.update(m,true,'engine');engine.root.updateMatrixWorld(true)
      try{inspectSpacers(engine,m,stats)}catch(e){throw Error(id+' '+phi+'°: '+e.message)}
      if(phi%Math.max(step,2.5)===0){clashes(set,joint,found,id+'@'+phi);stats.clear++}
      if(phi%120===0){
        const adrift=loose(set,/^fixed$/)
        if(adrift.length)throw Error('Unsupported at '+id+' '+phi+'°: '+adrift.slice(0,4).join(' · '))
      }
      stats.poses++
    }
    stats.strokes.push(id+' '+cycle)
  }
  if(found.size)throw Error('Spacers foul:\n'+[...found].slice(0,12).map(([k,f])=>k+' at '+f.label+' '+f.at).join('\n'))
  const sum=k=>Object.values(sets).reduce((n,s)=>n+k(s),0)
  return {...stats,solids:sum(s=>s.own.length),neighbours:sum(s=>s.others.length),tested:sum(s=>s.tested??0)}
}
export function mergeSpacers(parts){
  const total={...parts[0],strokes:parts.flatMap(p=>p.strokes)}
  for(const p of parts.slice(1))for(const k of ['poses','clear','bails','rails','fingers','plungers','latches','tested'])total[k]=(total[k]??0)+(p[k]??0)
  if(total.strokes.length!==shares.length)throw Error('Incomplete sweep of the spacers')
  return total
}
