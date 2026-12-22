// [CONCEIVED] World-space inspection of the reader train against itself
// and the complete installed Mill, control lines, frame and steam plant.
import {fixture} from './transmission.js'
import {gather,measure,guides} from './train.js'
import {gap,candidates} from './scene.js'
import {cams} from '../geometry/heads.js'
import {baseRadius,cuts,drumRadius} from '../core/heads.js'
import {setComparison} from './comparator.js'
import {detectorPlan} from '../core/counter.js'
import {Machine} from '../core/machine.js'
const eps=.00007
function near(a,b,part){
  if(!(Math.abs(a-b)<eps))throw Error(part+' expected '+b+' got '+a)
}
export function measureHead(o){
  const p=measure(o),m=o.matrixWorld.elements
  let {axis,journal}=o.userData
  let r=o.scale.x,len=o.scale.y,bore=0
  if(o.name.startsWith('Timing disc '))journal={axis:0,r:10.5,bore:1.5}
  if(journal){
    ;({axis,r,bore}=journal)
    len=o.geometry.parameters.options.depth
  }
  if(o.name.startsWith('Follower spring ')){
    axis=1;r=.84;bore=.6;len=p.b*2
  }
  if(axis!=null){
    if(!o.name.startsWith('Follower spring ')){
      near(Math.abs(m[(journal?8:4)+axis]),journal?1:len,p.name+' axle')
      p.y=m[13]
    }
    p.x=m[12];p.z=m[14]
    p.axis=axis;p.r=r;p.bore=bore
    p.a=axis===0?len/2:r;p.b=axis===1?len/2:r;p.c=axis===2?len/2:r
  }
  if(!Number.isFinite(p.x+p.y+p.z+p.a+p.b+p.c)||Math.min(...o.scale.toArray())<=0)throw Error('Invalid '+p.name)
  return p
}
const head=p=>p.body?.parent?.userData.headDrive
export function collect(engine){
  const {upper,plant,moving,fixed}=gather(engine)
  const heads=guides(engine.heads.parts.values())
  for(const o of engine.heads.parts.values()){
    if(!o.visible||!o.parent)throw Error('Missing '+o.name)
    if(!o.userData.points)heads.push(measureHead(o))
  }
  // Clip only the old engine against the new assembly's occupied zones.
  // Every new envelope must be inside one of these slabs.
  const zones=[[258,Infinity,-Infinity,Infinity],[-Infinity,Infinity,134,184],
    [-Infinity,Infinity,60,67],[-Infinity,Infinity,390,435]]
  for(const o of heads)if(!zones.some(([y,h,z,d])=>o.y-o.b>=y&&o.y+o.b<=h&&o.z-o.c>=z&&o.z+o.c<=d))
    throw Error('Unclassified head envelope '+o.name)
  const nearby=upper.filter(o=>o.y+o.b>=258||o.z+o.c>=134&&o.z-o.c<=184||
    o.z+o.c>=60&&o.z-o.c<=67||o.z+o.c>=390)
  const solids=[...heads,...plant,...moving,...fixed,...nearby]
  return {heads,solids,upper,moving}
}
function visit(engine,fn,support=false){
  const data=collect(engine)
  const solids=support?data.solids.map(o=>({...o,a:o.a+.0001,b:o.b+.0001,c:o.c+.0001})):data.solids
  candidates(solids,(a,b)=>{
    if(!head(a)&&!head(b))return
    const disc=a.name.startsWith('Timing disc ')?a:b,other=disc===a?b:a
    if(disc.name.startsWith('Timing disc ')&&other.name==='Knife '+disc.name.slice(12)&&!support)return
    fn(a,b,gap(a,b))
  })
  return data
}
export function clashes(engine){
  const hits=new Set()
  visit(engine,(a,b,d)=>{if(d< -eps)hits.add([a.name,b.name,d.toFixed(3)].join(' / '))})
  return [...hits]
}
export function supports(engine){
  const known=new Set(),edges=[]
  visit(engine,(a,b,d)=>{
    if(d>.0003)return
    if(!head(a))known.add(a.body)
    if(!head(b))known.add(b.body)
    edges.push([a.body,b.body])
  },true)
  for(let count=-1;known.size!==count;){
    count=known.size
    for(const [a,b] of edges)if(known.has(a)||known.has(b)){known.add(a);known.add(b)}
  }
  return [...engine.heads.parts.values()].filter(o=>!known.has(o)).map(o=>o.name)
}

export function inspectHeads(engine,m,stats={}){
  const {heads,upper,moving}=visit(engine,(a,b,d)=>{
    if(d< -eps)throw Error([a.name,b.name,d.toFixed(4),m.stroke.kind,m.phi].join(' / '))
  })
  const map=new Map(heads.map(o=>[o.name,o]))
  const get=id=>map.get(id)
  const ref=new Map()
  for(const p of upper)if(p.motion==='compare'||p.motion==='counter')ref.set(p.name+p.k,p)
  const shaft=get('Reader shaft'),extension=moving.find(o=>o.name==='Control extension')
  const angle=extension.body.rotation.y
  const path=get('Head flexible shaft').body,curve=path.geometry.parameters.path
  const a=curve.getPoint(0).applyMatrix4(path.matrixWorld),b=curve.getPoint(1).applyMatrix4(path.matrixWorld)
  near(a.x,extension.x,'flex X');near(a.y,extension.y,'flex Y');near(a.z,extension.z+extension.c,'flex Z')
  near(b.x,shaft.x+shaft.a,'feed X');near(b.y,shaft.y,'feed Y');near(b.z,shaft.z,'feed Z')
  near(shaft.body.rotation.y,-angle,'shaft key')
  for(const x of [-391,-108,-26]){
    const web=get('Web '+x),journal=get('Journal '+x)
    near(web.x,journal.x,web.name)
    near(web.y+web.b,journal.y-journal.r,web.name)
    near(journal.y,shaft.y,journal.name);near(journal.z,shaft.z,journal.name)
  }
  for(const [i,{x}] of cams.entries()){
    const cam=get('Timing disc '+i),knife=get('Knife '+i),seat=get('Seat '+i)
    const spring=get('Follower spring '+i),stem=get('Tappet '+i)
    near(cam.body.rotation.z,-angle,cam.name)
    near(cam.x,x,cam.name);near(cam.y,shaft.y,cam.name);near(cam.z,shaft.z,cam.name)
    for(const p of [knife,seat,spring,stem]){
      near(p.x,cam.x,p.name);near(p.z,cam.z,p.name)
    }
    near(knife.y-knife.b,seat.y+seat.b,seat.name)
    for(const p of [stem,spring]){
      near(p.y+p.b,seat.y-seat.b,p.name)
      near(p.y-p.b,293,p.name)
    }
    if(spring.b*2<=4*.24)throw Error('Bound '+spring.name)
    // The downward ray hits a cut vertex on the half-degree grid.
    // Check both flanks over the angular width of this triangular knife.
    const k=Math.round(-angle*360/Math.PI)
    if(Math.abs(k+angle*360/Math.PI)<1e-7){
      const rim=cam.body.geometry.parameters.shapes.curves
      const v=rim[k%720].v1
      const c=Math.cos(angle),s=Math.sin(angle)
      near(v.x*c+v.y*s,0,cam.name+' clock')
      near(shaft.y+v.y*c-v.x*s,knife.y+knife.b,knife.name+' contact')
      const span=Math.ceil(Math.asin(knife.c/baseRadius)*360/Math.PI)
      for(let j=-span;j<=span;j++){
        const u=rim[(k+j+720)%720].v1
        const dz=Math.abs(u.x*c+u.y*s)
        const surface=shaft.y+u.y*c-u.x*s
        if(surface<knife.y+knife.b-2*knife.b*dz/knife.c-eps)throw Error(knife.name+' flank')
      }
    }
  }
  for(const [id,side,home] of [['Bank 0',1,13.5],['Bank 1',1,13.5],['Bank 2',1,13.5],['Bank 3',1,13.5],['J',-1,11],['Q',1,11]]){
    const drum=get(id+' drum'),line=get(id+' cord'),axle=get(id+' spindle')
    const mark=get(id+' mark'),angle=drum.body.rotation.z
    near(mark.x,drum.x+3.8*Math.cos(angle),id+' witness X')
    near(mark.y,drum.y+3.8*Math.sin(angle),id+' witness Y')
    near(angle,axle.body.rotation.y,id+' key');near(mark.z-mark.c,drum.z+drum.c,id+' cheek')
    near(drum.x,axle.x,id);near(drum.y,axle.y,id)
    near(drum.x-line.x,side*drumRadius,id+' tangent');near(drum.z,line.z,id)
    near(line.y+line.b,drum.y,id+' lead')
    const y=home-side*angle*drumRadius
    if(id.startsWith('Bank')){
      const heel=ref.get('Compare shoes'+(2*Number(id.at(-1))+1))
      near(y,heel.y,id+' registration')
      near(line.y-line.b,y+1.15,id+' take-up')
      for(const s of [-1,1]){
        const arm=get(id+' fork '+s)
        near(arm.y-s*arm.b,heel.y+s*heel.b,id+' fork')
        if(Math.abs(heel.z-arm.z)>=heel.c+arm.c)throw Error('Fork misses heel')
      }
    }else{
      const i=Number(id==='Q')
      const latch=get(id+' locking bar'),clamp=ref.get('Counter clamps'+i)
      const sleeve=get(id+' sleeve'),spline=get(id+' spline')
      near(y,sleeve.y,id+' spline');near(spline.x,sleeve.x,id);near(spline.z,sleeve.z,id)
      near(sleeve.body.rotation.z,spline.body.rotation.y,id+' key')
      const lip=get(id+' anchor')
      near(line.y-line.b,y+3.1,id+' take-up')
      near(lip.x,line.x,id+' anchor');near(lip.y+lip.b,line.y-line.b,id+' anchor')
      near(latch.x-side*latch.a,clamp.x+side*clamp.a,id+' clamp end')
      near(latch.y,clamp.y,id+' clamp')
      for(const j of [0,1]){
        const tape=get(id+' tape '+j),rod=ref.get('Counter feelers'+(2*i+j))
        near(rod.y,y,id+' head');near(tape.y,rod.y,tape.name);near(tape.z,rod.z,tape.name)
        near(tape.x-side*tape.a,rod.x+side*rod.a,tape.name+' contact')
      }
    }
  }
  for(const i of [0,1]){
    const name='Bail '+i,bar=ref.get('Compare bridge'+3*i)
    const nose=get(name+' nose'),spring=get(name+' spring')
    near(nose.z-nose.c,bar.z+bar.c,name+' seat')
    if(Math.abs(nose.x-bar.x)>=bar.a||Math.abs(nose.y-bar.y)>=bar.b)throw Error('Missed '+name)
    near(spring.z-spring.c,get(name+' pad').z+.3,name+' pad')
    near(spring.z+spring.c,get(name+' cup').z-.3,name+' cup')
    if(2*spring.c<=4*.24)throw Error('Bound '+name)
  }
  const shoe=get('Clamp shoe'),clamp=ref.get('Compare clamp0')
  near(shoe.y-shoe.b,clamp.y+clamp.b,'brake')
  const pin=ref.get('Compare pin0'),lug=get('Pin lug'),fork=get('Pin fork')
  near(pin.x,lug.x,'pin X');near(pin.z,get('Pin guide').z,'pin bore')
  near(lug.z-lug.c,pin.z+pin.r,'pin lug');near(lug.y,pin.y-2.25,'withdrawal')
  near(fork.y-fork.b,lug.y+lug.b,'pin fork')
  if(fork.z-fork.c>=lug.z+lug.c)throw Error('Lost withdrawal contact')
  stats.poses=(stats.poses??0)+1
  stats.contacts=(stats.contacts??0)+cams.length
}


// A drum can turn 32 degrees between consecutive half-degree crank
// samples. Bound the full revolution of its witness pin by an annulus.
export function inspectMarkerSweeps(engine){
  const {heads,solids}=collect(engine)
  const marks=heads.filter(p=>p.name.endsWith(' mark'))
  if(marks.length!==6)throw Error('Missing drum witness')
  for(const mark of marks){
    const drum=heads.find(p=>p.name===mark.name.replace(' mark',' drum'))
    const radius=Math.hypot(mark.x-drum.x,mark.y-drum.y),r=radius+mark.r
    const path={...mark,x:drum.x,y:drum.y,a:r,b:r,r,bore:radius-mark.r}
    for(const o of solids){
      if(o.body===mark.body)continue
      const d=gap(path,o)
      if(d< -eps)throw Error('Witness sweep '+mark.name+' / '+o.name+' '+d.toFixed(4))
    }
  }
}

// At rest the forks, sleeve carriers and tapes are at the bottom of
// their straight guides. Sweeping a vertical prism or vertical annulus
// through a pure lift changes only the centre and axial extent.
export function inspectGuideSweeps(engine){
  const {heads,solids}=collect(engine)
  const guides=solids.filter(o=>o.body==='fixed'||['Compare guide','Counter rails','Compare bails'].includes(o.name)||
    head(o)&&/^(Post |Foot |Reduction case|[JQ] (bush|spline|input|angle box))/.test(o.name))
  let checked=0
  for(const o of heads){
    if(!/^(Bank [0-3] (fork|cheek)|[JQ] (anchor|sleeve|plate|bridge|elbow|locking bar|tape))/.test(o.name))continue
    const lift=o.name.startsWith('Bank')?248:o.name.startsWith('J')?251.8:267.8
    const swept={...o,y:o.y+lift/2,b:o.b+lift/2}
    for(const guide of guides){
      if(gap(swept,guide)< -eps)throw Error('Lift sweep '+o.name+' / '+guide.name)
    }
    checked++
  }
  if(checked!==28)throw Error('Incomplete guide inventory '+checked)
}

export function auditHeads(step=.5){
  if(!(step>0&&step<=30))throw RangeError('Invalid sweep')
  const {engine}=fixture()
  inspectMarkerSweeps(engine)
  inspectGuideSweeps(engine)
  const stats={step,solids:engine.heads.parts.size,cams:cams.length,strokes:0,poses:0,contacts:0}
  function sweep(m,full=true,finish=false){
    const phases=new Set([0,13,18,45,90,120,150,165,180,195,210,240,255,270,285,300,315,330,345,360,...Object.values(cuts).flat()])
    if(full)for(let i=0;i<360;i+=step)phases.add(i)
    for(const phi of [...phases].sort((a,b)=>a-b)){
      while(m.nextStop<=phi&&m.nextStop<360){
        m.phi=m.nextStop
        m.tick(m.phi)
      }
      m.phi=phi
      engine.update(m,true,'engine')
      inspectHeads(engine,m,stats)
      if([0,180,240,360].includes(phi)){
        const loose=supports(engine)
        if(loose.length)throw Error('Unsupported at '+phi+' '+loose.join(', '))
      }
    }
    if(finish)m.tick(360)
    stats.strokes++
  }
  for(const [axis,row,digit,divisor=false] of [
    ['Q',16,8],['J',15,9],['J',0,0],['Q',0,9],['J',14,0,true],['Q',8,0],['J',7,1]
  ]){
    const m=new Machine(),counter=detectorPlan(axis,row,digit,divisor)
    m.lift=row*8
    m.axes[axis].digits[row]=digit
    m.sequence=[{kind:'sense',axis,direction:1,counter,counts:Array(m.axes[axis].digits.length).fill(0)},
      {kind:'count',axis,counter,direction:axis==='J'?-1:1}].slice(0,divisor||digit===(axis==='J'?0:9)?1:2).values()
    m.next()
    sweep(m,row>=14,true)
    if(counter.ready)sweep(m,row>=14,true)
  }
  for(const args of [['I',0,15,9,0],['P',16,31,0,9],['P',7,15,5,5,[13.5,165.5,13.5,21.5]],['P',5,0,9,0]]){
    const m=new Machine()
    setComparison(m,...args)
    sweep(m,true)
  }
  // Check both held heads during loaded arithmetic in the running programme.
  const m=new Machine()
  for(const axis of ['J','Q']){
    m.reset()
    while(!m.done&&!(m.stroke.mill&&m.stroke.kind!=='count'&&m.stroke.counter?.axis===axis))m.step('cycle')
    if(m.done)throw Error('No retained '+axis)
    sweep(m,false)
  }
  return stats
}
