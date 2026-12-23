// [CONCEIVED] Measure installed meshes, including the hidden faces.
import {collect} from './outputs.js'
import {fixture} from './transmission.js'
import {measureHead} from './heads.js'
import {guides} from './train.js'
import {gap,candidates} from './scene.js'
import {Machine} from '../core/machine.js'
import {trains} from '../core/routing.js'
const eps=.00007
const own=o=>o.body?.parent?.userData.routing
function visit(engine,fn,support=false){
  const {all,upper}=collect(engine)
  const parts=guides(engine.routing.parts.values())
  for(const o of engine.routing.parts.values()){
    if(!o.visible||!o.parent)throw Error('Missing '+o.name)
    if(o.userData.points)continue
    const p=measureHead(o)
    if(o.userData.coil){
      p.axis=1;p.r=.71;p.bore=.53;p.x=o.position.x;p.z=o.position.z;p.a=p.c=p.r
    }
    if(p.y-p.b<255&&p.x-p.a<0)throw Error('Outside clutch envelope '+p.name)
    parts.push(p)
  }
  const scene=[...all.filter(o=>o.body?.isMesh),...upper.filter(o=>o.y+o.b>=255||
    o.x+o.a>=0&&o.x-o.a<=2&&o.z+o.c>=124&&o.z-o.c<=140),...parts]
  candidates(support?scene.map(p=>({...p,a:p.a+.0001,b:p.b+.0001,c:p.c+.0001})):scene,(a,b)=>{
    if(!own(a)&&!own(b))return
    const disc=a.name.endsWith(' disc')?a:b
    if(!support&&disc.name.endsWith(' disc')&&(disc===a?b:a).name===disc.name.replace(' disc',' knife'))return
    fn(a,b,gap(a,b))
  })
  return scene
}
export function clashes(engine){
  const hits=new Set()
  visit(engine,(a,b,d)=>{if(d< -eps)hits.add(a.name+' / '+b.name+' '+d.toFixed(4))})
  return [...hits]
}
export function supports(engine){
  const known=new Set(),edges=[]
  visit(engine,(a,b,d)=>{
    if(d>.0003)return
    if(!own(a))known.add(a.body)
    if(!own(b))known.add(b.body)
    edges.push([a.body,b.body])
  },true)
  for(let count=-1;known.size!==count;){
    count=known.size
    for(const [a,b] of edges)if(known.has(a)||known.has(b)){known.add(a);known.add(b)}
  }
  return [...engine.routing.parts.values()].filter(o=>!known.has(o)).map(o=>o.name)
}
function near(a,b,id){
  if(!(Math.abs(a-b)<eps))throw Error(id+' measured '+a+' vs '+b)
}
export function inspectRouting(engine,m,stats={}){
  const s=m.stroke,phi=m.phi
  const scene=visit(engine,(a,b,d)=>{
    if(d< -eps)throw Error([a.name,b.name,d.toFixed(5),s.kind,phi].join(' / '))
  })
  const byName=new Map(scene.map(o=>[o.name,o]))
  const get=name=>byName.get(name)
  function end(name,index,x,y,z){
    const o=get(name).body
    const p=o.geometry.parameters.path.getPoint(index).applyMatrix4(o.matrixWorld)
    near(p.x,x,name+' X');near(p.y,y,name+' Y');near(p.z,z,name+' Z')
  }
  const beam=get('Sign beam'),scale=get('Compare scale'),index=get('Compare index')
  const datum=get('Datum stud'),pointer=get('Index saddle')
  near(pointer.y-pointer.b,index.y+index.b,'pointer contact')
  near(pointer.z,index.z,'pointer ordinate')
  if(Math.abs(pointer.x-index.x)>pointer.a)throw Error('Pointer slipped sideways')
  near(datum.y-datum.b,scale.y+scale.b,'scale contact')
  near(datum.z-scale.z,4.35,'scale reference')
  const housing=get('Reduction case')
  for(const name of ['Left','Right','Index','Datum']){
    const tip=get(name+' pilot'),base=name==='Index'?pointer:get(name+' stud')
    if(name==='Left'||name==='Right'){
      near(base.y-base.b,beam.y+beam.b,name+' stud height')
      near(base.z,beam.z-(base.x-beam.x)*Math.tan(beam.body.rotation.y),name+' stud seat')
    }
    near(tip.x,base.x,tip.name)
    near(tip.z-tip.c,base.z+base.c,tip.name)
    end(name+' pilot cable',0,tip.x,tip.y,tip.z+tip.c)
    const lane=name==='Left'?-346:name==='Right'?-320:base.x
    end(name+' pilot cable',1,lane,name==='Index'||name==='Datum'?284:285.1,housing.z-housing.c)
  }
  if(phi===300&&s.kind==='compare'){
    const delta=pointer.z-(datum.z-4.35)
    near(get('Order dog').x,get('Order land').x+3*(Math.abs(delta)<.2?0:Math.sign(delta)),'order dog')
  }
  if(phi===300&&s.kind==='signs'){
    const diff=get('Right stud').z-get('Left stud').z
    near(get('Sign dog').x,get('Sign land').x+(Math.abs(diff)>.375?3:0),'sign dog')
  }
  const shaft=get('Reader shaft')
  const driven=new Map()
  for(const {id,axis} of trains){
    const disc=get(id+' disc'),knife=get(id+' knife'),key=get(id+' key')
    const cap=get(id+' cap'),button=get(id+' button'),shank=get(id+' shank')
    const slider=get(id+' slider'),core=get(id+' plunger')
    const angle=disc.body.rotation.z
    near(angle,shaft.body.rotation.y,id+' phase')
    near(disc.y,shaft.y,id+' shaft Y');near(disc.z,shaft.z,id+' shaft Z')
    near(knife.x,disc.x,id+' knife X');near(knife.z,disc.z,id+' knife Z')
    const k=Math.round(angle*360/Math.PI)
    if(Math.abs(k-angle*360/Math.PI)<1e-7){
      const rim=disc.body.geometry.parameters.shapes.curves
      for(let j=-5;j<=5;j++){
        const v=rim[(k+j+720)%720].v1
        const dz=Math.abs(v.x*Math.cos(angle)-v.y*Math.sin(angle))
        const h=shaft.y+v.x*Math.sin(angle)+v.y*Math.cos(angle)
        if(!j)near(h,knife.y+knife.b,id+' contact')
        if(h<knife.y+knife.b-2*knife.b*dz/knife.c-eps)throw Error('Cam fouling '+id)
      }
    }
    near(knife.y-knife.b,cap.y+cap.b,id+' cap')
    near(key.y-key.b,button.y+button.b,id+' pressure')
    near(key.z+key.c,shank.z-shank.c,id+' shank')
    near(shank.z+shank.c,slider.z-slider.c,id+' slider')
    near(slider.y-slider.b,get(id+' standard').y+get(id+' standard').b,id+' guide')
    near(core.y+core.b,button.y-button.b,core.name)
    near(core.y-core.b,293,core.name)
    const coil=get(id+' spring')
    near(coil.b,core.b,id+' spring')
    if(coil.b*2<=.72)throw Error('Bound '+id)
    if(Math.abs(key.z-disc.z)<eps){
      near(key.y+key.b,cap.y-cap.b,id+' seat')
      if(driven.has(axis))throw Error('Double engagement '+axis)
      driven.set(axis,(297.2-button.y)/5)
      stats.seats=(stats.seats??0)+1
    }else near(button.y,297.2,id+' idle')
  }
  const heads=scene.filter(o=>o.name==='Selector heads'&&o.z>0)
  for(const [name,x] of [['I',-364],['J',-308],['A',-252],['P',-196],['upper',-140],['Q',-99]]){
    const core=get(name+' clutch core'),q=name==='Q'
    const head=q?get('Q outrigger'):heads.find(o=>o.x===x)
    if(q)near(head.y-head.b,get('Counter rod').y+get('Counter rod').b,'Q thrust')
    near(core.y-core.b,head.y+head.b,name+' fork')
    if(Math.abs(core.x-head.x)>head.a||Math.abs(core.z-head.z)>head.c)throw Error('Off head '+name)
    end(name+' clutch cable',0,core.x,core.y+core.b,core.z)
    end(name+' clutch cable',1,name==='I'?-370:name==='J'?-314:name==='A'?-268:x,288,housing.z-housing.c)
    if((s.mill||s.stamp)&&phi>=36){
      const axis=name==='upper'?'P':name
      near((q?286.32:297)-(core.y-core.b),driven.get(axis)??0,name+' fork stroke')
    }
  }
  const slide=scene.find(o=>o.name==='Control slides'&&o.k===5)
  const fork=scene.find(o=>o.name==='Control slides'&&o.k===4)
  const pack=get('Pack core'),shuttle=get('Shuttle core')
  near(pack.y-pack.b,fork.y+fork.b,'pack fork')
  near(shuttle.x+shuttle.a,slide.x-slide.a,'shuttle')
  end('Pack cable',0,pack.x,pack.y+pack.b,pack.z)
  end('Shuttle cable',0,shuttle.x-shuttle.a,shuttle.y,shuttle.z)
  end('Pack cable',1,1,290,172);end('Shuttle cable',1,-355,290,172)
  if(phi>=1.5&&phi<=358.5){
    near(fork.y,42+(s.kind==='shift'?-1.4:s.mill?.plan?1.4:0),'pack selection')
    near(slide.x,-345+(s.mill?.plan?.port==='I'?-3:s.mill?.plan?.port==='J'?3:0),'port')
  }
  stats.poses=(stats.poses??0)+1
}

// Every route from a full published run, plus both extremes of the
// indicator arc with the pointer still following its moving scale.
export function auditRouting(step=.5){
  if(!(step>0&&step<=30))throw RangeError('Invalid sweep')
  const {engine}=fixture()
  inspectSweep(engine)
  const m=new Machine(),seen=new Set()
  const stats={step,solids:engine.routing.parts.size,seats:0,poses:0,full:[]}
  const dense=new Set(['shiftP','A.drawI','A.returnJ','J.drawcount','Q.returncount','P.drawJ','P.returnI'])
  const events=[0,.75,1.5,4,13,18,24,30,36,45,60,90,105,112.5,120,150,165,180,195,210,216,225,240,270,300,315,330,345,358.5,359.25,360]
  function sample(m,key){
    const angles=new Set(events)
    if(dense.has(key)){
      stats.full.push(key)
      for(let i=0;i<360;i+=step)angles.add(i)
    }
    for(const phi of [...angles].sort((a,b)=>a-b)){
      const old=m.phi
      if(phi===360)m.phi=phi
      else m.advance(phi-old)
      engine.update(m,true,'engine')
      inspectRouting(engine,m,stats)
      if([0,24,60,120,210,300,360].includes(phi)){
        const loose=supports(engine)
        if(loose.length)throw Error('Loose '+key+' '+phi+' '+loose.join(', '))
      }
      if(phi===360)m.phi=old
    }
  }
  while(!m.done){
    const s=m.stroke,p=s.probe
    const key=s.mill?s.mill.route.train.id+(s.driver??s.kind):
      p?s.kind+p.a.bank+'/'+Math.sign(p.a.angle-p.b.angle):
      s.kind==='signs'?s.kind+s.reading.op:s.kind+s.axis
    if(!seen.has(key)){
      seen.add(key)
      sample(m,key)
    }
    m.step('cycle')
  }
  for(const swap of [false,true]){
    const trial=new Machine()
    trial.config.cards[0].op='-'
    trial.reset()
    while(trial.stroke.kind!=='signs')trial.step('cycle')
    trial.axes[swap?'J':'I'].digits[15]=9
    trial.axes[swap?'I':'J'].digits[15]=0
    trial.step('cycle')
    if(trial.stroke.kind!=='compare')throw Error('Missing comparison')
    sample(trial,'extreme')
  }
  if(dense.size!==stats.full.length)throw Error('Missed clutch paths '+[...dense].filter(id=>!seen.has(id)))
  return {...stats,cases:seen.size+2,paths:[...seen]}
}

// The upper drawbar translates one way from home. Bound its entire
// nine-pitch excursion, including the unsampled intervals between clicks.
export function inspectSweep(engine){
  const {upper}=collect(engine)
  const lines=guides(engine.routing.parts.values())
  for(const o of upper)if(['Mill upper spine','Mill upper bars','Mill upper drive rack'].includes(o.name)){
    const swept={...o,x:o.x+9*Math.PI,a:o.a+9*Math.PI}
    for(const line of lines)if(gap(swept,line)< -eps)throw Error(o.name+' sweeps '+line.name)
  }
}
