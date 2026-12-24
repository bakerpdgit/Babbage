// Installed clearance of the countdown wheels, and proof that what is drawn
// says the same as the solver: the plungers, the counter blade, the magnitude
// dog and the pins set each spacer, and each pin of a cord shows its count.
import {Box3,Raycaster,Vector3} from 'three'
import {fixture} from './transmission.js'
import {collect,clashes,loose} from './install.js'
import {disc,wheels,counting,counted,pins,reading,pitch} from '../core/countdown.js'
import {stops,feelers} from '../geometry/countdown.js'
import {work,trial,least} from './decks.js'

// The plate with the notch is screwed to the dog. Wires and cords hang in
// sheaths, which hold them without touching in the model.
const mounted=/^(fixed|dog|wire|cord)/
export const joint=(a,b)=>{
  const pair=(x,y)=>/^Count line /.test(x.name)&&/^Count (pin|wire|cord|bead wire|feeler wire|blade pin)/.test(y.name)
  return pair(a,b)||pair(b,a)
}
const near=(a,b,id,tolerance=.02)=>{if(!(Math.abs(a-b)<=tolerance))throw Error(id+' stands '+(a-b).toFixed(3)+' mm out of place')}
const box=o=>new Box3().setFromObject(o,true),sight=new Raycaster(),v=new Vector3()
// Free way from a point to a solid along a direction.
const way=(from,dir,solid)=>{
  sight.set(v.fromArray(from).addScaledVector(dir,-1),dir)
  const [hit]=sight.intersectObject(solid,false)
  return hit?hit.distance-1:Infinity
}
const up=new Vector3(0,1,0),down=new Vector3(0,-1,0)
export function inspectCountdown(engine,m,t,stats){
  const {countdown,supervisor,barrelDrive,routing}=engine,phi=m.phi,f=t.counts
  const p=n=>{const o=countdown.parts.get('Count '+n);if(!o)throw Error('No solid '+n);return o}
  const note=k=>{stats[k]=(stats[k]??0)+1}
  const other=(set,n)=>{const o=set.parts.get(n);if(!o)throw Error('No solid '+n);return box(o)}
  for(const id of counting){
    const [a]=disc.laws[id],s=f[id],inward=k=>178.9-box(p('spacer '+k+' '+id)).max.z
    // The knife stands on the cam as it is cut.
    const tip=box(p('knife '+id)).min
    near(way([p('knife '+id).position.x,tip.y,176],down,p('cam '+id)),0,'Knife '+id,.05);note('knives')
    // What the drawn plungers, slide, dog and pins ask for is what is solved.
    if(phi<a&&phi>=a-1){
      for(const k of ['step','clear'])if(inward(k)>1.6!==s[k])throw Error('The '+k+' spacer of the '+id+' wheel is '+(s[k]?'not in':'in')+': '+inward(k).toFixed(2)+' mm')
      if(inward('step')>.4&&inward('step')<1.6||inward('clear')>.4&&inward('clear')<1.6)throw Error('A spacer of the '+id+' wheel is half in')
      note('spacers')
    }
    // Under load a spacer fills the gap between the head and its slide.
    if(s.lift>1)for(const k of ['step','clear']){
      const head=box(p('tappet head '+id)).max.y,spacer=box(p('spacer '+k+' '+id)),foot=box(p('foot '+k+' '+id))
      if(s[k]){near(spacer.min.y,head,'Spacer '+k+' '+id);near(foot.min.y,spacer.max.y+.1,'Foot '+k+' '+id,.03)}
      else near(foot.min.y,341.2,'Idle foot '+k+' '+id,.001)
      note('loads')
    }
    // The nose of the pawl pushes on a steep face, or stands clear of the wheel.
    const x=p('pawl '+id).position.x,wheel=p('wheel '+id)
    if(s.step&&!s.stopped&&!s.falling&&s.lift>disc.lift-pitch(id)+.3){
      const top=box(p('pawl '+id)).max.y,free=Math.min(...[-.5,-.35,-.2,-.05].map(dz=>way([x,top,179-2.64+dz],up,wheel)))
      if(!(free>-.12&&free<.12))throw Error('The pawl of the '+id+' wheel stands '+free.toFixed(3)+' mm off its tooth');note('pawls')
    }
  }
  // At the start of a stroke every pin shows the count which the solver uses.
  if(phi===0)for(const {y,beads} of Object.values(stops))for(const [cord,,unit] of beads){
    const own=cord.split('.')[0];if(!(own in wheels))continue
    near((box(p('bead '+cord)).min.y-y-.1)/unit,reading(m.counts,cord),'Pin of cord '+cord,.001);note('pins')
  }
  // A feeler is pushed by the pin of its own place, and only by that.
  for(const [k,r] of Object.entries(feelers)){
    const o=box(p('feeler '+k)),pushed=o.max.z-187.7+r*Math.sin(2*Math.PI/wheels.place.teeth),pin=box(p('end pin '+k)),gap=o.min.z-pin.max.z
    if(pushed>.01&&Math.abs(gap)>.06)throw Error('Feeler '+k+' is pushed by nothing: '+gap.toFixed(3))
    note('feelers')
  }
  // Every wire ends on the solid which moves it.
  for(const [id,axis,side] of [['down',0,1],['top',0,1],['signs',2,-1],['divisor',2,1],['compare',2,1],['I',2,1],['width',2,1]]){
    const key=other(supervisor,'Mill key '+id),own=box(p('key '+id))
    near(side>0?key.min.getComponent(axis):own.min.getComponent(axis),side>0?own.max.getComponent(axis):key.max.getComponent(axis),'Wire '+id,.1);note('wires')
  }
  const blade=other(barrelDrive,'Counter blade'),pin=box(p('blade pin'))
  if(blade.max.x>pin.min.x+.06)throw Error('The counter blade cuts its wire by '+(blade.max.x-pin.min.x).toFixed(3))
  const foot=box(p('pin order')),rest=way([-197,foot.min.y,188.5],down,p('notch'))
  if(rest<-.12)throw Error('The dog cuts its pin by '+(-rest).toFixed(3))
  near(p('notch').position.x+197,routing.parts.get('Order dog').position.x-stats.dog,'Notch on the dog',.001)
}
const angles=step=>[...new Set([...Array.from({length:Math.ceil(360/step)},(_,i)=>i*step),...Object.values(disc.laws).flat(),...Object.values(disc.laws).map(l=>l[0]-.5)])].sort((a,b)=>a-b)
// One stroke for each task of each wheel.
const frame=m=>counted(m.counts,m.stroke,m.config.remove)
export const cases={
  'comb to the top':(m,f)=>f.decade.clear&&m.counts.decade<17,
  'comb down':(m,f)=>f.decade.step,
  'new division':(m,f)=>f.row.clear&&m.counts.row<15,
  'empty row':(m,f)=>f.row.step,
  'figure found':m=>m.stroke.plungers?.divisor&&m.stroke.counter?.digit>0,
  'lowest row':m=>m.stroke.plungers?.divisor&&m.counts.row<=2,
  'equal places':(m,f)=>f.place.step&&m.stroke.axis==='P',
  'unequal places':(m,f)=>f.place.clear&&m.stroke.axis==='P'&&m.counts.place<31,
  'end of a scan':m=>m.counts.place===pins.end&&!!m.stroke.probe,
  'scan of I':(m,f)=>f.place.step&&m.stroke.axis==='I',
  'end of I':m=>m.counts.place===pins.I&&m.stroke.axis==='I'&&!!m.stroke.probe,
  'end of the width':m=>m.counts.place===pins.width&&!!m.stroke.width,
  'count after an order':(m,f)=>m.stroke.kind==='count'&&f.place.clear
}
// Every other kind of stroke is seen where something moves, in three shares.
const thirds=['kinds 0','kinds 1','kinds 2'],moments=[0,20,46,120,210,262,294,314,335]
export const shares=[...Object.keys(cases),...thirds]
export const room=1.2*2**30 // a share takes about half a gigabyte
export function find(id){
  for(const make of [least,trial,work]){
    const m=make()
    while(!m.done){if(cases[id](m,frame(m)))return [m,m.cycle];m.step('cycle')}
  }
  throw Error('No stroke for '+id)
}
// The first stroke of every kind.
export function kinds(third){
  const m=work(),seen=new Map()
  while(!m.done){
    const s=m.stroke,key=[s.kind,s.axis,s.driver,s.shift??'',!!s.width,m.counts.row===15,m.counts.place===31].join()
    if(!seen.has(key))seen.set(key,m.cycle)
    m.step('cycle')
  }
  return [m,...[...seen.values()].filter((_,i)=>i%thirds.length===third)]
}
export function auditCountdown(step=.5,only){
  const {engine}=fixture(),set=collect(engine,engine.countdown.root),found=new Map()
  const stats={step,poses:0,clear:0,strokes:[],dog:dogHome(engine)}
  for(const id of only===undefined?shares:[only]){
    const third=thirds.indexOf(id),all=third>=0,[m,...cycles]=all?kinds(third):find(id),list=all?moments:angles(step)
    for(const cycle of cycles)for(const phi of list){
      m.seek(cycle*360+phi);engine.update(m,true,'engine');engine.root.updateMatrixWorld(true)
      try{inspectCountdown(engine,m,m.view,stats)}catch(e){throw Error(id+' '+phi+'°: '+e.message)}
      if(all||phi%Math.max(step,2.5)===0){clashes(set,joint,found,id+'@'+phi);stats.clear++}
      if(phi%120===0&&(!all||cycle===cycles[0])){
        const adrift=loose(set,mounted)
        if(adrift.length)throw Error('Unsupported at '+id+' '+phi+'°: '+adrift.slice(0,4).join(' · '))
      }
      stats.poses++
    }
    stats.strokes.push(id+' '+(all?cycles.length:cycles))
  }
  if(found.size)throw Error('Countdown wheels foul:\n'+[...found].slice(0,12).map(([k,f])=>k+' at '+f.label+' '+f.at).join('\n'))
  return {...stats,solids:set.own.length,neighbours:set.others.length,tested:set.tested}
}
// Where the magnitude dog stands when both figures are equal.
export const dogHome=engine=>{
  const o=engine.routing.parts.get('Order dog')
  return o.position.x-(engine.countdown.parts.get('Count notch').position.x+197)
}
export function mergeCountdown(parts){
  const total={...parts[0],strokes:parts.flatMap(p=>p.strokes)}
  for(const p of parts.slice(1))for(const k of ['poses','clear','knives','spacers','loads','pawls','pins','feelers','wires','tested'])total[k]=(total[k]??0)+(p[k]??0)
  if(total.strokes.length!==shares.length)throw Error('Incomplete sweep of the countdown wheels')
  return total
}
