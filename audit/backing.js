// Installed clearance of the backing gear, and proof that its drawn noses,
// pins and rocker do what the solver says.
import {Vector3} from 'three'
import {fixture} from './transmission.js'
import {collect,clashes,loose} from './install.js'
import {gear,engaged} from '../core/backing.js'
import {steepest,left,right} from '../geometry/backing.js'
import {trial,trialDeck} from './decks.js'

export {trial,trialDeck}

// Faces which are meant to run in each other: [one part, the other].
export const joints=[]
export const joint=(a,b)=>joints.some(([p,q])=>p.test(a.name)&&q.test(b.name)||p.test(b.name)&&q.test(a.name))
const near=(a,b,id,tolerance=1e-6)=>{if(!(Math.abs(a-b)<=tolerance))throw Error(id+' stands '+(a-b).toFixed(4)+' mm out of place')}
const v=new Vector3(),at=o=>o.getWorldPosition(v).clone()
// Front and rear face of a drawn part which has no turn of its own.
function reach(o){
  o.geometry.computeBoundingBox()
  const b=o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)
  return [b.min,b.max]
}
const judged=['exit','back','stop','limit','sweep']
export function inspectBacking(backing,m,t,stats){
  const p=n=>backing.parts.get(n),f=t.backing
  if(!f)return
  // Without looking at the solver: which noses stand in line as drawn?
  const inLine=(nose,x,wide)=>{const [a,b]=reach(p('Nose '+nose));return a.x<x+wide&&b.x>x-wide}
  // While its pin is still moving a nose may stand halfway.
  const still=k=>f.pull[k]===0||f.pull[k]===gear.wire
  for(const k of judged)if(still(k)&&inLine(k,left.post,.3)!==(f.pull[k]===gear.wire))throw Error('Nose '+k+' differs from its hole')
  for(const k of ['landF','landB'])if(still(k)&&inLine(k,right.post,.3)!==(f.pull[k]===gear.wire))throw Error('Nose '+k+' differs from its hole')
  // Every nose stays clear of what it faces, or bears on it.
  const gap=(nose,face,on)=>{
    const d=reach(p(nose))[0].z-reach(p(face))[1].z
    if(on&&d<-.02)throw Error(nose+' cuts '+face+' by '+(-d).toFixed(3))
    return d
  }
  for(const [nose,pin] of [['exit','exit'],['back','back'],['limit','home']])
    if(inLine(nose,at(p('Thrust pin '+pin)).x,.4)){
      const d=gap('Nose '+nose,'Pin head '+pin,true)
      if(f.kind==='judge'&&f.bar===gear.judge)near(d,0,'Nose '+nose,.02)
    }
  if(inLine('stop',511,.5))gap('Nose stop','Halt bar pad',true)
  if(inLine('sweep',511,.5))gap('Nose sweep','Sweep bar pad',true)
  // At rest the rocker lies in the notch which the solver remembers.
  if(!f.bar&&!f.land){
    near(backing.angle,Math.sign(f.run)*steepest,'Run rocker',1e-6)
    near(p('Run click').position.z,36-7.3,'Run click',1e-3)
  }
  if(f.kind==='judge'&&f.bar===gear.judge){
    near(backing.angle/steepest,f.run,'Run rocker',.03)
    for(const [name,moved] of [['Halt bar',f.trip],['Sweep bar',3*f.pawls]])near(42.5-p(name).position.z,moved,name)
  }
  // The trip line, its lever and the valve stem touch in turn. Follow the
  // faces of the lever itself, so that a turn the wrong way is noticed.
  if(f.kind==='judge'&&f.halting&&m.phi>=150){
    // z of a lever face at the height y, between its two ends.
    const face=(n,z,y)=>{
      const [a,b]=[-.5,.5].map(q=>p(n).localToWorld(new Vector3(0,q,z)))
      return a.z+(b.z-a.z)*Math.min(1,Math.max(0,(y-a.y)/(b.y-a.y)))
    }
    near(reach(p('Valve button'))[1].z,face('Valve fork 1',-.5,reach(p('Valve button'))[0].y),'Valve fork',.05)
    const [low,end]=reach(p('Stop valve stem'))
    if(end.z>258.8)throw Error('Valve stem was not pushed')
    near(end.z,face('Valve toe',-.5,low.y),'Valve stem',.05)
  }
  // The latch plate: its hook, its roller and its two pins.
  const step=-p('Run-up latch').position.x/gear.latch
  if(f.set===0||f.set===1)if(m.stroke.kind!=='zero')near(step,f.set,'Run-up latch')
  stats.noses=(stats.noses??0)+7
}

// The strokes to sweep. A case is found by running until it comes up.
const on=(s,k)=>engaged(s.judge.tips,k)
export const cases={
  step:({s,run})=>s.kind==='index'&&!run,
  reset:({s,run,set})=>s.kind==='index'&&!run&&set,
  back:({s,run})=>s.kind==='index'&&run<0&&s.passing,
  backLand:({s,run})=>s.kind==='index'&&run<0&&!s.passing,
  onLand:({s,run})=>s.kind==='index'&&run>0&&!s.passing,
  plain:({s})=>s.kind==='judge'&&s.judge.set===1&&!on(s,'exit')&&!on(s,'back'),
  exitHeld:({s})=>s.kind==='judge'&&s.judge.set===1&&on(s,'exit'),
  exitTaken:({s})=>s.kind==='judge'&&s.judge.set===0&&on(s,'exit'),
  backTaken:({s})=>s.kind==='judge'&&s.judge.set===1&&on(s,'back'),
  sweep:({s})=>s.kind==='judge'&&on(s,'sweep'),
  sweepFour:({s})=>s.kind==='judge'&&on(s,'sweep'),
  limitStop:({s})=>s.kind==='judge'&&on(s,'limit'),
  stop:({s})=>s.kind==='judge'&&on(s,'stop'),
  thrown:({s,m})=>s.kind==='zero'&&m.axes.A.digits.some(Boolean),
  zero:({s,m})=>s.kind==='zero'&&!m.axes.A.digits.some(Boolean)
}
export const shares=Object.keys(cases)
const V3={sweepFour:4,limitStop:5}
export function findCase(id,m=trial({V3:V3[id]})){
  while(!m.done){
    if(cases[id]({s:m.stroke,run:m.backing.run,set:m.backing.set,m}))return {m,cycle:m.cycle}
    m.step('cycle')
  }
  throw Error('No stroke of the kind '+id)
}
export function auditBacking(step=.5,only){
  const {engine}=fixture(),backing=engine.backing,set=collect(engine,backing.root),found=new Map()
  const stats={step,poses:0,clear:0,strokes:[]}
  for(const id of only===undefined?shares:[only]){
    const {m,cycle}=findCase(id)
    for(let phi=0;phi<360;phi+=step){
      m.seek(cycle*360+phi);engine.update(m,true,'engine');engine.root.updateMatrixWorld(true)
      try{inspectBacking(backing,m,m.view,stats)}catch(e){throw Error(id+' '+phi+'°: '+e.message)}
      if(phi%Math.max(step,2.5)===0){clashes(set,joint,found,id+'@'+phi);stats.clear++}
      if(phi%60===0){
        const adrift=loose(set)
        if(adrift.length)throw Error('Unsupported at '+id+' '+phi+'°: '+adrift.slice(0,4).join(' · '))
      }
      stats.poses++
    }
    stats.strokes.push(id+' '+cycle)
  }
  if(found.size)throw Error('Backing gear fouls:\n'+[...found].slice(0,12).map(([k,f])=>k+' at '+f.label+' '+f.at).join('\n'))
  return {...stats,solids:set.own.length,neighbours:set.others.length,tested:set.tested}
}
export function mergeBacking(parts){
  const total={...parts[0],strokes:parts.flatMap(p=>p.strokes)}
  for(const p of parts.slice(1))for(const k of ['poses','clear','noses','tested'])total[k]+=p[k]
  if(total.strokes.length!==shares.length)throw Error('Incomplete backing sweep')
  return total
}
