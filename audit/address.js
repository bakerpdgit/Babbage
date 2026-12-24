// Installed clearance of the Store selector, and proof that the drawn plate,
// lug, feelers and stops do what the solver says.
import {Vector3} from 'three'
import {fixture} from './transmission.js'
import {collect,clashes,loose} from './install.js'
import {trial} from './backing.js'
import {engaged} from '../core/backing.js'
import {Machine} from '../core/machine.js'
import {plates,size} from '../core/address.js'
import {laneOf} from '../core/number.js'
import {barY,plateX,way,spine,bank} from '../geometry/address.js'
import {signRow} from '../core/transmission.js'

// Faces which are meant to run in each other: [one part, the other].
export const joints=[
  [/^Press pin /,/^Press link /],[/^(Feeler|Index) pin$/,/^Index lever$/],[/^Kick pawl$/,/^Crank lower arm$/],
  [/^Hold pawl$/,/^Hold pawl post$/],[/^Stop bar (\d+)$/,/^Stop pinion (\d+)$/],[/^Stop slide (\d+)$/,/^Stop spur (\d+)$/]
]
export const joint=(a,b)=>joints.some(([p,q])=>{
  const pair=(x,y)=>{
    const u=x.name.match(p),v=y.name.match(q)
    return u&&v&&(/^\d+$/.test(u[1]??'')?u[1]===v[1]:true)
  }
  return pair(a,b)||pair(b,a)
})
const near=(a,b,id,tolerance=1e-6)=>{if(!(Math.abs(a-b)<=tolerance))throw Error(id+' stands '+(a-b).toFixed(4)+' mm out of place')}
const v=new Vector3()
const at=o=>o.getWorldPosition(v).clone()

// Read the drawing by itself: which plate could stand in the bars as drawn?
export function drawnPlates(address){
  const x=Object.fromEntries(Object.keys(barY).map(k=>[k,at(address.parts.get('Bar '+k)).x]))
  return plates.filter(p=>Object.keys(barY).every(k=>{
    // Each bar is notched for the plates which carry its tooth. The others
    // clear the face of the bar and never touch it.
    if(!(k in p.teeth))return true
    const mine=plateX(p)
    return plates.some(q=>k in q.teeth&&Math.abs(plateX(q)-way(k)*q.teeth[k]+x[k]-mine)<=(size.notch-size.plate)/2+1e-9)
  })).map(p=>p.id)
}
export function inspectAddress(address,m,t,stats){
  const p=n=>address.parts.get(n),f=t.address
  if(!f)return
  const inside=plates.filter(q=>at(p('Plate '+q.id)).z<-1)
  if(f.depth>1&&inside.map(q=>q.id).join()!==f.inside.join())throw Error('Drawn plate differs from solver')
  for(const q of inside){
    if(!drawnPlates(address).includes(q.id))throw Error('Plate '+q.id+' stands in solid bar')
    // The lug must lie between the press bar and its own cap only.
    if(f.depth===size.entry){
      const lug=at(p('Lug '+q.id)),press=at(p('Press bar')),cap=at(p('Selector cap V'+q.column))
      if(Math.abs(lug.z-press.z)>3||Math.abs(lug.x-cap.x)>8.75-size.plate/2)throw Error('Lug '+q.id+' misses its cap')
      const low=lug.y-1.65,top=cap.y+.75
      if(low<top-1e-6)throw Error('Lug '+q.id+' cuts its cap')
      if(press.y<303.75-1+1e-6)near(low,top,'Cap '+q.column,.36)
      stats.lugs=(stats.lugs??0)+1
    }
  }
  if(t.number?.slides){
    for(let i=0;i<=signRow;i++){
      const s=t.number.slides[laneOf(i)],bar=p('Stop bar '+i),wheel=p('Stop pinion '+i),spur=p('Stop spur '+i)
      near(bar.position.x-bank.face,Math.PI*(s-1),'Stop bar '+i)
      near((.4709-wheel.rotation.y)*10,Math.PI*s,'Stop pinion '+i,.03)
      near((.3924-spur.rotation.y)*3.183,p('Stop slide '+i).position.x-494,'Stop spur '+i,1e-6)
      stats.stops=(stats.stops??0)+1
    }
  }
}
// One stroke of every kind which moves the selector in its own way.
const has=(id,k)=>k in (plates[id]?.teeth??{})
export const cases={
  number:({s})=>s.kind==='number',
  load:({s})=>s.kind==='load',
  // The carriage flies home over the words it has read.
  index:({s,was})=>s.kind==='index'&&was.word>3,
  address:({s,was})=>s.kind==='address'&&was.word===0,
  readClear:({s,was})=>s.route?.store?.kind==='read'&&!was.restore,
  readRestore:({s,was})=>s.route?.store?.kind==='read'&&was.restore===1,
  write:({s})=>s.route?.store?.kind==='write',
  // V22+k enters, and later leaves and turns its ratchet.
  turnsIn:({s,now})=>s.kind==='address'&&has(now.plate,'turns'),
  turnsOut:({s,was})=>s.kind==='address'&&has(was.plate,'turns'),
  indexIn:({s,now})=>s.kind==='address'&&has(now.plate,'index'),
  indexOut:({s,was})=>s.kind==='address'&&has(was.plate,'index'),
  // The judge stroke of a card with a sweep hole sends the ratchet home.
  sweep:({s})=>s.kind==='judge'&&s.address.state.turns>0&&engaged(s.judge.tips,'sweep')
}
export const shares=Object.keys(cases)
const copy=state=>({word:state.word,plate:state.plate,restore:state.restore})
export function findStroke(m,id){
  // Note G begins with n = 1, so a long enough run meets every case.
  while(!m.done){
    const s=m.stroke,was=copy(m.store),cycle=m.cycle
    m.step('cycle')
    if(cases[id]({s,was,now:copy(m.store)}))return cycle
  }
  throw Error('No stroke of the kind '+id)
}
export function auditAddress(step=.5,only){
  const {engine}=fixture(),address=engine.address,set=collect(engine,address.root),found=new Map()
  const stats={step,poses:0,clear:0,strokes:[]}
  for(const id of only===undefined?shares:[only]){
    const m=id==='sweep'?trial():new Machine({bootstrap:/turns/.test(id)}),cycle=findStroke(m,id)
    for(let phi=0;phi<360;phi+=step){
      m.seek(cycle*360+phi);engine.update(m,true,'engine');engine.root.updateMatrixWorld(true)
      inspectAddress(address,m,m.view,stats)
      if(phi%Math.max(step,2.5)===0){clashes(set,joint,found,id+'@'+phi);stats.clear++}
      if(phi%60===0){
        const adrift=loose(set)
        if(adrift.length)throw Error('Unsupported at '+id+' '+phi+'°: '+adrift.slice(0,4).join(' · '))
      }
      stats.poses++
    }
    stats.strokes.push(id+' '+cycle)
  }
  if(found.size)throw Error('Store selector fouls:\n'+[...found].slice(0,12).map(([k,f])=>k+' at '+f.label+' '+f.at).join('\n'))
  return {...stats,solids:set.own.length,neighbours:set.others.length,tested:set.tested}
}
export function mergeAddress(parts){
  const total={...parts[0],strokes:parts.flatMap(p=>p.strokes)}
  for(const p of parts.slice(1))for(const k of ['poses','clear','lugs','stops','tested'])total[k]=(total[k]??0)+(p[k]??0)
  if(parts.length!==shares.length||total.poses!==shares.length*360/total.step||!(total.lugs>0)||!(total.stops>0))throw Error('Incomplete Store selector sweep')
  return total
}
