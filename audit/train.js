// [CONCEIVED] Check both assemblies in the same coordinate system.
// Guide elbows are bounded ring by ring, using the rendered tube vertices.
import {Box3,Vector3} from 'three'
import {fixture,inventory} from './transmission.js'
import {gap,candidates} from './scene.js'
import {setComparison} from './comparator.js'
import {detectorPlan} from '../core/counter.js'
import {setStroke} from './mill.js'
import {resetPlan} from '../core/reset.js'
import {tracks,pitchZ} from '../core/control-train.js'
import {Machine} from '../core/machine.js'
import {read} from '../core/pickup.js'
import {catchFrame} from '../core/limits.js'
const eps=.00007
const vec=new Vector3(),box=new Box3()
function near(a,b,part){
  if(!(Math.abs(a-b)<eps))throw Error(part+' expected '+b+' got '+a)
}
function solid(o,shape=box){
  const a=shape.min,b=shape.max
  return {id:o.name,name:o.name,body:o,axis:-1,r:0,bore:0,x:(a.x+b.x)/2,y:(a.y+b.y)/2,z:(a.z+b.z)/2,
    a:(b.x-a.x)/2,b:(b.y-a.y)/2,c:(b.z-a.z)/2}
}
export function measure(o){
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
  const p=solid(o,box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld))
  if(o.name.startsWith('Lobe ')||o.name.startsWith('Cam bearing ')){
    const r=o.name.startsWith('Lobe ')?(tracks.indexOf(o.name.slice(5))<8?23:21):6
    p.x=24;p.y=-52;p.axis=2;p.a=p.b=p.r=r;p.bore=3
  }
  if(o.name==='Control extension'){
    p.x=24;p.y=-52;p.a=p.b=p.r=3;p.axis=2
  }
  if(o.name==='Cutoff body'){
    p.axis=1;p.r=5;p.bore=2.2
  }
  if(o.name==='Steam pipe'&&p.b>20){p.axis=1;p.r=2.2}
  if(o.name==='Flywheel tyre'||o.name==='Bright tyre'||o.name==='Rim pinstripe'){
    p.a=p.b=p.r=o.geometry.userData.journal.r;p.axis=2
  }
  return p
}
export function guides(meshes){
  const parts=[]
  for(const o of meshes){
    if(!o.userData.points)continue
    const pos=o.geometry.attributes.position
    for(let i=0;i<pos.count-9;i+=9){
      box.makeEmpty()
      for(let j=i;j<i+18;j++)box.expandByPoint(vec.fromBufferAttribute(pos,j).applyMatrix4(o.matrixWorld))
      parts.push(solid(o))
    }
  }
  return parts
}
const cache=new WeakMap()
export function gather(engine,renew=false){
  const upper=inventory(engine),plant=[],moving=[]
  if(renew||!cache.has(engine))cache.set(engine,guides(engine.train.parts.values()))
  const fixed=cache.get(engine)
  engine.steam.root.traverseVisible(o=>{if(o.isMesh&&!o.userData.tracer)plant.push(measure(o))})
  for(const o of engine.train.parts.values())if(!o.userData.points)moving.push(measure(o))
  const all=upper.filter(o=>o.y+o.b>263||o.x+o.a>-68&&o.x-o.a<-62&&o.z+o.c>64&&o.z-o.c<66)
  const solids=[...all,...plant,...moving,...fixed]
  return {solids,moving,upper,plant,fixed}
}
function overlap(a,b){
  if(!a.body?.isMesh&&!b.body?.isMesh)return false
  const train=o=>o.body?.parent?.userData.controlTrain
  if(!train(a)&&!train(b))return false
  if(a.body===b.body)return false
  if(gap(a,b)>=-eps)return false
  // A centred cable runs inside the spring, clear of its innermost turn.
  const coil=a.name.startsWith('Buffer ')?a:b,rod=a===coil?b:a
  if(coil.name.startsWith('Buffer ')&&rod.name==='Input '+coil.name.slice(7)){
    near(coil.body.position.y,rod.y,rod.name);near(coil.body.position.z,rod.z,rod.name)
    near(coil.x,rod.x,rod.name);near(coil.a,rod.a,rod.name)
    if(rod.b>=.5*(.65-.12)||2*coil.a<=6*.24)throw Error('Bound '+coil.name)
    return false
  }
  // Resolve the non-circular cam against its own follower at the cut
  // radius. No other follower is permitted inside the maximum envelope.
  const cam=a.name.startsWith('Lobe ')?a:b,part=a===cam?b:a
  if(cam.name.startsWith('Lobe ')&&['Knife ','Yoke '].some(n=>part.name===n+cam.name.slice(5)))return false
  // The tapered tip meets the angled face at its point. The beam is
  // narrower than the enclosing box at this X station.
  const point=a.name==='Pointer point'||a.name==='Core senseP'?a:b,beam=a===point?b:a
  if(point.name==='Core senseP'&&beam.name==='Compare pointer'){
    const slope=Math.tan(beam.angle)
    const face=beam.z-(point.x-beam.x)*slope+.7/Math.cos(beam.angle)
    return point.z-point.c<face+point.a*Math.abs(slope)-eps
  }
  if(point.name==='Pointer point'&&beam.name==='Compare pointer'){
    const plane=beam.z-(point.x-beam.x)*Math.tan(beam.angle)+.7/Math.cos(beam.angle)
    near(point.z-point.c,plane,'pointer contact')
    if(Math.abs(Math.tan(beam.angle))>.25)throw Error('Pointer beyond flank')
    return false
  }
  return true
}

// Endpoint registration is checked separately from a necessary support
// path. A touching envelope alone does not establish load capacity.
export function supports(engine){
  const {solids}=gather(engine,true)
  const known=new Set(),edges=[]
  for(const o of solids){
    if(!o.body?.parent?.userData.controlTrain)known.add(o.body)
    o.a+=.0001;o.b+=.0001;o.c+=.0001
  }
  candidates(solids,(a,b)=>{
    if(known.has(a.body)&&known.has(b.body))return
    if(gap(a,b)<.0003)edges.push([a.body,b.body])
  })
  for(let count=-1;known.size!==count;){
    count=known.size
    for(const [a,b] of edges)if(known.has(a)||known.has(b)){known.add(a);known.add(b)}
  }
  cache.delete(engine)
  return [...engine.train.parts.values()].filter(o=>!known.has(o)).map(o=>o.name)
}

export function clashes(engine){
  const {solids}=gather(engine,true)
  const hits=new Set()
  candidates(solids,(a,b)=>{
    if(overlap(a,b))hits.add([a.name,b.name,gap(a,b).toFixed(3)].join(' / '))
  })
  return [...hits]
}

// Compare moving faces in world space, independently of commanded travel.
export function inspectTrain(engine,m,stats={},renew=false){
  const {solids,moving,upper,plant}=gather(engine,renew)
  const parts=new Map(moving.map(o=>[o.name,o]))
  const at=id=>parts.get(id)
  const face=(id,axis,side)=>at(id)[axis]+side*at(id)[{x:'a',y:'b',z:'c'}[axis]]
  const tip=(id,axis,side)=>face('Core '+id,axis,side)
  const end=plant.find(p=>p.name==='Lock nut')
  const shaft=at('Control extension')
  near(shaft.z-shaft.c,end.z+end.c,'crank end')
  near(shaft.x,end.x,'crank X');near(shaft.y,end.y,'crank Y')
  const angle=engine.steam.root.getObjectByName('Steam shaft').rotation.z
  near(shaft.body.rotation.y,angle,'crank key')
  for(const [i,id] of tracks.entries()){
    const cam=at('Lobe '+id),knife=at('Knife '+id)
    near(cam.body.rotation.z,angle,id+' phase')
    near(cam.body.position.x,shaft.x,id+' bore')
    near(cam.body.position.y,shaft.y,id+' bore')
    near(cam.z,pitchZ(i),id+' lane')
    near(knife.z,cam.z,knife.name)
    near(knife.y,shaft.y,knife.name)
    const k=Math.round(-angle*360/Math.PI)
    if(Math.abs(k+angle*360/Math.PI)<1e-7){
      const r=cam.body.geometry.parameters.shapes.curves[k%720].v1
      near(shaft.x-knife.x-knife.a,Math.hypot(r.x,r.y),knife.name)
    }
    const spring=at('Return '+id)
    near(spring.x-spring.a,-12,spring.name)
    near(spring.x+spring.a,face('Yoke '+id,'x',-1),spring.name)
    if(spring.a*2<=6*.24)throw Error('Bound '+id)
    // The disc of the bail works the feelers, which have their own audit.
    if(id==='feel')continue
    const rod=at('Input '+id)
    near(rod.x-rod.a,-16,rod.name)
    near(rod.x+rod.a,face('Button '+id,'x',-1),rod.name)
    near(face('Spacer '+id,'x',1),face('Yoke '+id,'x',-1),id+' gate')
    if(at('Spacer '+id).y===-52)near(face('Spacer '+id,'x',-1),face('Button '+id,'x',1),id+' seat')
    const core=at('Core '+id)
    const shift=2*Math.max(core.a,core.b,core.c)-engine.train.lines.find(l=>l.id===id).length
    near(shift,9.2-2*rod.a,id+' lost travel')
  }
  const mate=(name,k=0)=>upper.find(o=>o.name===name&&o.k===k)
  const s=m.stroke
  if(s.reset){
    const id=s.axis,side=id[0]==='V'?-1:1
    const rail=id==='Q'?mate('Reset Q links'):id==='P'?mate('Reset combs'):
      mate('Catch rails',id==='I'?17:id==='J'?18:Number(id.slice(1))-1)
    near(tip(id,'z',-side),rail.z+side*rail.c,id+' comb')
    if(id==='P'){
      const hi=mate('Reset combs',1)
      near(tip('upper','z',-1),hi.z+hi.c,'upper comb')
    }
  }
  for(const id of ['senseA','senseP']){
    const spring=at('Reader spring '+id)
    near(spring.y-spring.b,-44,id+' spring foot')
    near(spring.y+spring.b,face('Reader head '+id,'y',-1),id+' spring head')
    near(face('Reader head '+id,'y',1),face('Reader '+id,'y',-1),id+' rod')
    const core=at('Core '+id)
    const cable=2*at('Reader '+id).b+2*(id==='senseA'?core.a:core.c+0.5)
    near(cable,11.5+engine.train.lines.find(l=>l.id===id).length,id+' cable length')
  }
  const c=catchFrame(s,m.phi,m.view)
  for(const [i,id] of ['A','P'].entries()){
    const flag=mate('Reset flags',i),bolt=mate('Reset keepers',i),ram=mate('Reset strikers',i)
    near(tip('cap'+id,'y',-1),flag.y+flag.b,id+' cap')
    near(tip('keeper'+id,'x',-1),bolt.x+bolt.a,id+' bolt')
    // A line lifts its striker only through the key of 2.5 mm between them.
    // Without the key it rises by 2 mm and stops short.
    const room=ram.y-ram.b-face('Core '+(i?'width':'quotient'),'y',1)
    if(room<.5||ram.y-ram.b>270.95+eps&&Math.abs(room-2.55)>.01)throw Error('Striker '+id+' stands '+room.toFixed(2)+' mm over its line')
    near(tip('bell'+id,'x',1),face('Keeper ear '+i,'x',-1),id+' pin')
    near(face('Signal cap'+id,'y',-1),face('Spacer keeper'+id,'y',1),id+' cap linkage')
  }
  const dog=at('Trip dog'),slide=at('Trip slide'),stem=at('Cutoff stem')
  near(dog.y-dog.b,Math.max(...['A','P'].map(id=>face('Signal bell'+id,'y',1))),'trip lift')
  near(slide.z+slide.c,tip('close','z',-1),'closing slide')
  if(c?.locked){
    near(dog.z-dog.c,stem.z+stem.c,'stop valve')
    near(slide.z-slide.c,dog.z+dog.c,'dog seat')
  }
  near(260-stem.z-stem.c,c?.cutoff??0,'valve travel')
  const fence=at('Nine fence'),tab=at('Nine tab')
  near(fence.x+fence.a,tab.x-tab.a,'nine tab')
  near(fence.x-fence.a,tip('senseA','x',1),'fence')
  const slide9=mate('Counter slides',3)
  near(slide9.x,tab.x,'Q head');near(slide9.y,tab.y,'Q head')
  const beam=mate('Compare pointer')
  near(face('Pointer point','z',-1),beam.z-(-260-beam.x)*Math.tan(beam.angle)+.7/Math.cos(beam.angle),'beam')
  candidates(solids,(a,b)=>{
    if(overlap(a,b))throw Error(a.id+' / '+b.id+' at '+m.phi+'° '+s.axis+' '+s.kind+' gap '+gap(a,b))
  })
  stats.poses=(stats.poses??0)+1
  stats.contacts=(stats.contacts??0)+tracks.length
}
export function auditTrain(step=.5){
  if(!(step>0&&step<=30))throw RangeError('Invalid sweep')
  const {engine}=fixture()
  const unsupported=supports(engine)
  if(unsupported.length)throw Error('Unsupported train '+unsupported.join(', '))
  const stats={step,solids:engine.train.parts.size,lines:engine.train.lines.length,trips:0,strokes:0}
  function sweep(m,end,full=true){
    const stops=new Set([0,4,6,10,13,read,18,21,30,45,60,90,120,150,180,185,195,210,225,240,245,250,255,262.5,265,270,285,300,315,330,342,345,360,end])
    if(full)for(let n=0;n<end;n+=step)stops.add(n)
    for(const phi of [...stops].filter(p=>p<=end).sort((a,b)=>a-b)){
      m.phi=phi
      if(phi&&phi<360)try{m.tick(phi)}catch(e){
        if(phi!==end||e.kind!=='limit'||!m.steam.tripped)throw e
        stats.trips++
      }
      engine.update(m,true,'engine')
      inspectTrain(engine,m,stats)
    }
    stats.strokes++
  }
  for(const axis of ['I','J','P','Q','V6','V7','V11']){
    const m=new Machine(),wheel=m.axes[axis]
    wheel.digits.fill(9)
    m.sequence=[{kind:'clear',axis,direction:-1,reset:resetPlan(axis,wheel)}].values()
    m.next()
    sweep(m,360,axis==='Q'||axis==='P')
  }
  for(const limitTrial of ['carry','product','quotient']){
    const m=new Machine({limitTrial})
    try{m.run()}catch(e){if(e.kind!=='limit')throw e}
    const end=m.phi
    m.seek(m.position-end)
    sweep(m,end)
  }
  const m=new Machine()
  setStroke(m,'9'.repeat(32),'1',false,'P')
  sweep(m,315)
  m.reset()
  setStroke(m,'0','9'.repeat(16),false,'P',16)
  sweep(m,360)
  for(const [left,right] of [[9,0],[0,9],[0,0]]){
    setComparison(m,'I',0,15,left,right)
    sweep(m,360,false)
  }
  for(const row of [0,8,16]){
    m.lift=row*8
    m.axes.Q.digits[row]=8
    const counter={...detectorPlan('Q',row,8),trial:true}
    m.sequence=[{kind:'sense',axis:'Q',direction:1,counter,counts:Array(17).fill(0)}].values()
    m.next()
    sweep(m,360,false)
  }
  if(stats.trips!==4)throw Error('Missed stop')
  return stats
}
