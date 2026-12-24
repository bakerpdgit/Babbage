// [CONCEIVED] Inspect each sprung card station in its installed coordinates.
// Perforated plates have explicit bore checks instead of solid-box waivers.
import {Box3,Matrix4,Vector3} from 'three'
import {fixture,inventory} from './transmission.js'
import {Machine} from '../core/machine.js'
import {pilots,paper,cardStops} from '../core/variable.js'

const eps=.00005
const centre=v=>v.bankStops?361:v.selector?221:291
const cache=new WeakMap()
export function near(a,b,id){
  if(!(Math.abs(a-b)<eps))throw Error(id+' measured '+a+' vs '+b)
}
export function bounds(o,v){
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
  return o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld).translate(new Vector3(-centre(v),-134,-53))
}
export function intersect(a,b){
  return ['x','y','z'].every(k=>a.max[k]>b.min[k]+eps&&a.min[k]<b.max[k]-eps)
}
function checkBlocks(v){
  const blocks=[]
  for(const o of v.parts.values()){
    if(o.parent!==v.group||o.isInstancedMesh||o.name.startsWith('Pilot '))continue
    const box=bounds(o,v)
    for(const [id,b] of blocks)if(intersect(box,b))throw Error(id+' against '+o.name)
    blocks.push([o.name,box])
  }
  return new Map(blocks)
}
function bores(o){
  const geo=o.geometry
  if(!cache.has(geo)){
    const cut=geo.parameters.shapes.holes.map(path=>{
      const arc=path.curves[0]
      return {x:arc.aX,y:arc.aY,r:arc.xRadius*Math.cos(Math.PI/(2*geo.parameters.options.curveSegments))}
    })
    cache.set(geo,cut)
  }
  return cache.get(geo)
}
function clears(hole,x,y,r,name){
  if(!hole||!(Math.hypot(x-hole.x,y-hole.y)+r<hole.r))throw Error('Missed bore '+name)
}
function datum(o,v){
  const e=o.matrixWorld.elements
  near(e[0],1,o.name+' X scale')
  near(e[5],1,o.name+' Y scale')
  near(e[10],1,o.name+' Z scale')
  return {x:e[12]-centre(v),y:e[13]-134,z:e[14]-53,holes:bores(o)}
}
// Measure the real sections about each local Z axis. A spring must
// surround its pin and fit on the collar even at minimum compression.
const sections=new WeakMap()
function radius(mesh){
  const g=mesh.geometry
  if(!sections.has(g)){
    const pos=g.attributes.position
    let inner=Infinity,outer=0
    for(let i=0;i<pos.count;i++){
      const r=Math.hypot(pos.getX(i),pos.getY(i))
      inner=Math.min(inner,r)
      outer=Math.max(outer,r)
    }
    sections.set(g,{inner,outer})
  }
  return sections.get(g)
}
const pitches=new WeakMap()
function checkSections(part,points){
  if(!pitches.has(points)){
    pitches.set(points,Math.min(...points.flatMap(({x,y},i)=>points.slice(i+1).map(p=>Math.hypot(x-p.x,y-p.y)))))
  }
  const pitch=pitches.get(points)
  const shaft=radius(part('Variable pins')).outer
  const collar=radius(part('Pin collars')).outer
  const tail=radius(part('Pin tails')).outer
  const coil=radius(part('Pin springs'))
  near(shaft,paper.pin,'Pin radius')
  // Twelve segments per turn. Bound the chord nearest the pin axis.
  if(coil.inner*Math.cos(Math.PI/12)<=shaft||coil.outer>=collar)throw Error('Spring fouls pin or overhangs collar')
  if(2*Math.max(tail,collar)>=pitch)throw Error('Adjacent pin hardware overlaps')
}
function witness(mesh,v){
  const mat=new Matrix4()
  return i=>{
    mesh.getMatrixAt(i,mat)
    mat.premultiply(mesh.matrixWorld)
    const e=mat.elements
    if(!(e[10]>0))throw Error('Inverted '+mesh.name)
    near(e[0],1,mesh.name);near(e[5],1,mesh.name)
    return {x:e[12]-centre(v),y:e[13]-134,z:e[14]-53,length:e[10]}
  }
}

export function inspectVariable(engine,m,stats={}){
  return inspectPress(engine.readers.variable,m.stroke.reader,m.view.reader,m.phi,stats)
}
export function inspectPress(v,p,f,phi,stats,capture=phi===270){
  const {points,length}=v
  v.frame.updateWorldMatrix(true,true)
  for(const o of v.parts.values()){
    if(!o.visible||!o.parent||o.isInstancedMesh&&o.count!==points.length)throw Error('Missing '+o.name)
  }
  checkMounts(v)
  const part=id=>v.parts.get(id)
  checkSections(part,points)
  const frames=checkBlocks(v)
  const pins=witness(part('Variable pins'),v),rings=witness(part('Pin collars'),v)
  const tails=witness(part('Pin tails'),v),springs=witness(part('Pin springs'),v)
  const plates=['Pin guide','Extraction plate','Spring bed'].map(id=>datum(part(id),v))
  const guide=datum(part('Registration guide'),v)
  const lock=frames.get('Detent crosshead')
  const front=frames.get('Extraction plate').max.z,back=frames.get('Spring bed').min.z
  near(back-front,6,'Spring cavity')
  for(const side of [-1,1]){
    const heel=frames.get('Keeper '+side),rail=frames.get('Slide '+side)
    near(heel.min.z,front+4,'Withdrawal keeper')
    near(rail.min.z,front-.5,'Slide')
    near(rail.max.z,back+1,'Slide')
    if(heel.min.z<lock.max.z-eps)throw Error('Detent fouled')
  }
  const turning=phi>60&&phi<180
  // The variable pins stay in the outgoing sheet until its next turn.
  const outgoing=!p.bank&&phi<=60
  const engaged=phi>=210||outgoing,holes=outgoing?p.before:p.holes
  // Check both the outgoing and the incoming sheet throughout pilot
  // travel. The drum is at a quarter-turn stop on either side of indexing.
  const card=v.links[(phi<=60?p.prior:p.prior+(p.step??1))%8].card
  const sheet=turning?null:datum(card,v),face=turning?null:datum(v.faces[0],v)
  if(!turning){
    near(sheet.z,17.33,'Card seat');near(face.z,15.3,'Prism seat')
    near(sheet.y,0,'Registration')
    near(v.drum.rotation.x,0,'Square prism lock')
  }
  // Hinge radius and corner orbit are the largest axial reach during
  // indexing. All the pins and the fixed guide must clear this bound.
  const sweep=Math.SQRT2*17+1.35
  if(plates[0].z<=sweep)throw Error('Guide in hinge orbit')
  for(const [i,point] of pilots.entries()){
    const o=part('Pilot '+i),box=bounds(o,v)
    const {x,y}=point
    clears(guide.holes[i],x-guide.x,y-guide.y,.65,'registration guide')
    near((box.min.x+box.max.x)/2,x,'Pilot X')
    near((box.min.y+box.max.y)/2,y,'Pilot Y')
    near(box.max.z,lock.min.z,'Detent seating')
    if(turning&&box.min.z<=sweep)throw Error('Pilot in hinge orbit')
    near(box.min.z,paper.park-f.pilot,'Pilot throw')
    if(!turning&&box.min.z<=paper.front){
      if(phi>=210||phi<=30)near(box.min.z,13,'Pilot seating')
      clears(sheet.holes[i],x-sheet.x,y-sheet.y,.65,'eye')
      clears(face.holes[i],x-face.x,y-face.y,.65,'registration relief')
    }
  }
  const bits=[]
  for(const [i,{x,y}] of points.entries()){
    const pin=pins(i),ring=rings(i),spring=springs(i),tail=tails(i)
    for(const a of [pin,ring,spring,tail]){
      near(a.x,x,'Pin column '+i);near(a.y,y,'Pin row '+i)
    }
    const stem=length*pin.length
    near(stem,v.bankStops||v.selector&&i>=6?38:26,'Stem length '+i)
    const tip=pin.z-stem/2
    for(const plate of plates)clears(plate.holes[i],x-plate.x,y-plate.y,paper.pin,'guide '+i)
    if(tip>plates[0].z||tail.z-.22<back+1)throw Error('Unguided pin '+i)
    near(ring.z,tip+15.25,'Pin shoulder '+i)
    near(tail.z,tip+stem+.22,'Pin tail '+i)
    near(spring.z,ring.z+.25,'Front spring seat '+i)
    near(spring.z+spring.length,back,'Back spring seat '+i)
    if(spring.length<=.75||spring.length>6+eps||ring.z-.25<front-eps)throw Error('Bound spring '+i)
    if(turning&&tip<=sweep)throw Error('Pin in hinge orbit '+i)
    if(engaged){
      const hole=sheet.holes.slice(2).find(h=>Math.hypot(h.x+sheet.x-x,h.y+sheet.y-y)<.5)
      if(!!hole!==holes[i])throw Error('Punch mismatch '+i)
      if(hole){
        clears(hole,x-sheet.x,y-sheet.y,paper.pin,'paper '+i)
        clears(face.holes[i+2],x-face.x,y-face.y,paper.pin,'prism relief '+i)
      }
      const stop=sheet.z+card.geometry.parameters.options.depth
      near(tip,Math.max(front-15,hole?0:stop),'Pin contact '+i)
      if(capture){
        bits.push(tip<face.z)
        if(bits[i]!==p.held[i])throw Error('Latch disagrees with pin '+i)
        if(bits[i])stats.passed=(stats.passed??0)+1
        else stats.stopped=(stats.stopped??0)+1
      }
    }else near(tip,25.5,'Early feeler '+i)
  }
  stats.poses=(stats.poses??0)+1
  stats.pins=(stats.pins??0)+points.length
  return {frames,pins,tails}
}

// Rectangles in the plane of each chain. A full square encloses the
// relieved drum, including the narrow chamfers at its ends.
function rectangle(o,h,d,offset=0){
  const e=o.matrixWorld.elements
  return {y:e[13]+offset*e[9],z:e[14]+offset*e[10],
    axes:[[e[5],e[6],h],[e[9],e[10],d]]}
}
function overlap(a,b){
  for(const [u,v] of [...a.axes,...b.axes]){
    const extent=p=>p.axes.reduce((r,[x,y,w])=>r+w*Math.abs(u*x+v*y),0)
    if(Math.abs(u*(a.y-b.y)+v*(a.z-b.z))>=extent(a)+extent(b)-eps)return false
  }
  return true
}
export function checkChain(v){
  const cards=v.links.map(({card})=>rectangle(card,15.4,.15,.15))
  const drums=v.drums.map(o=>rectangle(o,16.5,16.5))
  for(const [i,card] of cards.entries()){
    if(drums.some(d=>overlap(card,d)))throw Error('Card through prism '+i)
    if(cards.slice(i+1).some(o=>overlap(card,o)))throw Error('Paper overlap '+i)
    const link=v.links[i].link
    const next=v.links[(i+1)%8].link
    const hinge=link.localToWorld(new Vector3(0,17,0))
    near(hinge.distanceTo(next.localToWorld(new Vector3(0,-17,0))),0,'Hinge pitch')
    if(hinge.z+1.35>53+25.5)throw Error('Hinge through retracted pins')
  }
}

export function installedReader(engine,v=engine.readers.variable){
  const x=centre(v)
  // Exclude only this train to bound its neighbours. The other two
  // trains index in parallel but occupy separate fixed X intervals.
  v.frame.visible=false
  let upper
  try{upper=inventory(engine)}finally{v.frame.visible=true}
  // The press includes the pilots at maximum penetration. A separate
  // bound includes both prism axles, all eight sheets and hinge orbits.
  const press=new Box3(new Vector3(x-32,118,58),new Vector3(x+32,v.bankStops?165:150,v.bankStops?117:v.selector?126:105))
  const train=new Box3(new Vector3(x-34,40,27.5),new Vector3(x+34,160,78.5))
  const obstructed=b=>intersect(press,b)||intersect(train,b)
  for(const o of upper){
    const b=new Box3(new Vector3(o.x-o.a,o.y-o.b,o.z-o.c),new Vector3(o.x+o.a,o.y+o.b,o.z+o.c))
    if(obstructed(b))throw Error('Obstacle at reader '+o.name)
  }
  for(const assembly of [engine.steam,engine.train,engine.heads,engine.routing,engine.outputs,engine.rear]){
    assembly.root.traverseVisible(o=>{
      if(o.isMesh&&obstructed(new Box3().setFromObject(o)))throw Error('Reader against '+o.name)
    })
  }
  return upper.length
}
export function auditVariable(step=.5){
  if(!(step>0&&step<=30))throw RangeError('Invalid variable reader step')
  const {engine}=fixture()
  const stats={step,poses:0,pins:0,passed:0,stopped:0,cases:0,full:0,
    neighbours:installedReader(engine)}
  function sample(m,dense){
    const angles=new Set(cardStops)
    if(dense){
      for(let i=0;i<360;i+=step)angles.add(i)
      stats.full++
    }
    for(const phi of [...angles].sort((a,b)=>a-b)){
      const old=m.phi
      if(phi===360)m.phi=phi
      else m.advance(phi-old)
      engine.readers.update(m,'engine')
      inspectVariable(engine,m,stats)
      checkChain(engine.readers.variable)
      if(phi===360)m.phi=old
    }
    stats.cases++
  }
  // Run all variable routes in the published bootstrap including 23 to
  // 13 and 25 to 1. Repeat the edited card with the same installed head.
  const m=new Machine({bootstrap:true}),seen=new Set()
  while(!m.done){
    if(m.stroke.reader){
      const {number,prior,step}=m.stroke.reader,id=step<0?'back':number
      const dense=(number===4||prior>number)&&!seen.has(id)
      if(dense)seen.add(id)
      sample(m,dense)
    }
    m.step('cycle')
  }
  const edited=new Machine({corrected:true})
  while(edited.stroke.reader?.number!==4)edited.step('cycle')
  sample(edited,true)
  if(stats.full!==4||stats.cases!==121||stats.passed+stats.stopped!==120*stats.cases)
    throw Error('Incomplete variable reader coverage')
  return stats
}

// Check each actual bore around both spindle axes. The return prism
// and its shaft are a rigid unit. Only the journals turn in the posts.
export function checkMounts(v){
  const axle=bounds(v.parts.get('Variable axle'),v)
  near(axle.min.x,-34,'Axle end');near(axle.max.x,34,'Axle end')
  near((axle.max.y+axle.min.y)/2,0,'Axle height')
  near((axle.max.z+axle.min.z)/2,0,'Axle depth')
  const cheeks=[-1,1].map(n=>v.parts.get('Prism cheek '+n))
  for(const o of [...v.mounts,...cheeks]){
    const b=bores(o)
    if(b.length!==(o.name.startsWith('Variable upright')?2:1))throw Error('Missing bore '+o.name)
    const sign=Math.sign(o.position.x)
    const x=o.name.startsWith('Prism')?26:o.name.startsWith('Return')?24:
      o.name.startsWith('Bearing')?33:o.name.startsWith('Lip')?33.6:29
    near(o.position.x,sign*x,o.name+' shoulder')
    const extent=x+o.geometry.parameters.options.depth
    near(extent,x===24||x===26?29:x===29?33:x===33?33.6:34,o.name+' seat')
    for(const [i,hole] of b.entries()){
      const centre=new Vector3(hole.x,hole.y,0).applyMatrix4(o.matrixWorld)
      const low=b.length===2?i===0:o.name.startsWith('Return')||o.name.includes(' 66 ')
      if(Math.hypot(centre.y-(low?66:134),centre.z-53)+3>=hole.r)
        throw Error('Spindle obstructed by '+o.name)
    }
  }
}
