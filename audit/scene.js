// [CONCEIVED] Independent of the list of solids used by the bench solver.
// Start with every visible leaf of the actual exhibit, including fittings.
import {Matrix4,Vector3,MeshBasicMaterial} from 'three'
import {buildCarriage} from '../geometry/carriage.js'

export const tolerance=1e-5
const xyz=['x','y','z']
const unit=new Vector3()
const coord=v=>xyz.map(k=>+v[k].toFixed(2)).join(',')
function leaf(mesh,index){
  const path=[]
  let body
  for(let p=mesh;p;p=p.parent){
    body??=p.userData.motion
    if(p.name)path.push(p.name)
  }
  const geometry=mesh.geometry
  const role=path[0]??'stand'
  const id=role+'#'+index
  const base={mesh,id,index,role,body:body??'frame',shape:geometry.type,
    home:new Float64Array(16),dims:[0,0,0],axis:-1,r:0,bore:0}
  if(!['CylinderGeometry','BoxGeometry','ExtrudeGeometry','TorusGeometry','TubeGeometry'].includes(geometry.type))
    throw Error('Unclassified solid '+id+' '+geometry.type)
  return base
}

function update(s,first){
  const mesh=s.mesh,m=mesh.matrixWorld.elements,g=mesh.geometry
  if(first)s.home.set(m)
  else if(s.body==='frame'){
    for(let k=0;k<16;k++)if(Math.abs(m[k]-s.home[k])>1e-8)throw Error('Unregistered motion '+s.id)
    return
  }
  if(g.boundingBox===null)g.computeBoundingBox()
  const min=g.boundingBox.min,max=g.boundingBox.max
  const local=s.dims
  local[0]=(max.x-min.x)/2;local[1]=(max.y-min.y)/2;local[2]=(max.z-min.z)/2
  unit.addVectors(min,max).multiplyScalar(.5).applyMatrix4(mesh.matrixWorld)
  s.x=unit.x;s.y=unit.y;s.z=unit.z
  const ext=i=>Math.abs(m[i])*local[0]+Math.abs(m[i+4])*local[1]+Math.abs(m[i+8])*local[2]
  s.a=ext(0);s.b=ext(1);s.c=ext(2)
  // Resolve rotationally symmetric shapes before broad phase so a
  // rotating wheel does not grow to the diagonal of its enclosing square.
  let axis=1,radius=0,bore=0
  if(g.type==='CylinderGeometry'){
    radius=g.parameters.radiusTop
    if(g.parameters.openEnded)bore=radius-.01
  }else if(g.userData.journal){
    radius=g.userData.journal.r;bore=g.userData.journal.bore*Math.cos(Math.PI/48)
  }else if(g.type==='TubeGeometry'){
    axis=0
    radius=Math.max(local[1],local[2])
    bore=radius-2*g.parameters.radius-.02
  }else if(g.type==='TorusGeometry'){
    axis=2
    radius=g.parameters.radius+g.parameters.tube
    bore=(g.parameters.radius-g.parameters.tube)*Math.cos(g.parameters.arc/(2*g.parameters.tubularSegments))
  }else if(g.type==='ExtrudeGeometry'&&s.body==='camshaft'){
    axis=2;radius=30;bore=2
  }else if(g.type==='ExtrudeGeometry'&&/^(rear|front|ring|idler|sector)\./.test(s.role)){
    radius=12;bore=s.role.startsWith('sector.')?0:2.2
  }
  s.axis=-1
  if(radius){
    const j=4*axis,scale=Math.hypot(m[j],m[j+1],m[j+2])
    for(let k=0;k<3;k++)if(Math.abs(m[j+k])>scale-1e-8)s.axis=k
    if(s.axis!==-1){
      const d=4*((axis+1)%3),radial=Math.hypot(m[d],m[d+1],m[d+2])
      s.r=radius*radial;s.bore=bore*radial
      if(s.axis!==0){s.a=s.r;s.x=m[12]}
      if(s.axis!==1){s.b=s.r;s.y=m[13]}
      if(s.axis!==2){s.c=s.r;s.z=m[14]}
    }
  }
  if(!Number.isFinite(s.x+s.y+s.z+s.a+s.b+s.c))throw Error('Invalid transform '+s.id)
  if(first){
    s.origin=coord(s)
    s.initialLength=mesh.userData.length
  }else if(!s.moved){
    s.moved=m.some((n,k)=>Math.abs(n-s.home[k])>1e-7)||mesh.userData.length!==s.initialLength
  }
}

// A "rigid body" is a checkable assertion, not an overlap exemption.
// Track all centres in a body-fixed basis. Round journal pins may spin
// independently without changing their occupied volume.
function validateGroups(parts,bases,first){
  if(first)for(const s of parts){
    if(s.body==='frame')continue
    const ref=bases.get(s.body)
    const rank=s.axis===-1?1:0
    if(!ref||ref.rank<rank)bases.set(s.body,{rank,node:s.mesh,inverse:new Matrix4()})
  }
  for(const ref of bases.values()){
    ref.inverse.copy(ref.node.matrixWorld)
    for(let j=0;j<12;j+=4){
      const m=ref.inverse.elements,n=Math.hypot(m[j],m[j+1],m[j+2])
      for(let i=0;i<3;i++)m[i+j]/=n
    }
    ref.inverse.invert()
  }
  const matrix=new Matrix4()
  for(const s of parts){
    if(s.body==='frame')continue
    const m=matrix.multiplyMatrices(bases.get(s.body).inverse,s.mesh.matrixWorld).elements
    if(first){s.local=m.slice();continue}
    const round=s.shape==='CylinderGeometry'||s.mesh.geometry.userData.journal
    for(let j=0;j<15;j++){
      if(round&&j<12&&(j<4||j>=8))continue
      if(s.role.startsWith('link.')&&j===0)continue
      if(Math.abs(s.local[j]-m[j])>1e-6)throw Error('Nonrigid mounting '+s.id+' on '+s.body+' axis '+j)
    }
  }
}
export function sceneAudit(){
  const model=buildCarriage(()=>new MeshBasicMaterial())
  const bases=new Map()
  let parts
  return {model,pose(frame){
    model.update(frame)
    model.root.updateMatrixWorld(true)
    if(!parts){
      parts=[]
      model.root.traverseVisible(o=>{if(o.isMesh)parts.push(leaf(o,parts.length))})
      for(const s of parts)update(s,true)
      validateGroups(parts,bases,true)
    }else{
      let i=0
      model.root.traverseVisible(o=>{
        if(o.isMesh&&o!==parts[i++]?.mesh)throw Error('Visibility changed during sweep')
      })
      if(i!==parts.length)throw Error('Missing mesh during sweep')
      for(const s of parts)update(s,false)
      validateGroups(parts,bases,false)
    }
    return parts
  }}
}

export function boxGap(a,b){
  return Math.max(Math.abs(a.x-b.x)-a.a-b.a,Math.abs(a.y-b.y)-a.b-b.b,Math.abs(a.z-b.z)-a.c-b.c)
}

// Cylinders are closed annuli. A bearing's inside face can separate two
// parts even if the axis passes completely through its bounding box.
function radial(c,b){
  const k=c.axis
  const x=Math.abs(k===0?c.y-b.y:c.x-b.x)
  const z=Math.abs(k===2?c.y-b.y:c.z-b.z)
  if(k===b.axis){
    const d=Math.hypot(x,z)
    return Math.max(d-b.r-c.r,c.bore-d-b.r,b.bore-d-c.r)
  }
  const w=k===0?b.b:b.a,d=k===2?b.b:b.c
  return Math.max(Math.hypot(Math.max(0,x-w),Math.max(0,z-d))-c.r,c.bore-Math.hypot(x+w,z+d))
}

export function gap(a,b){
  let v=boxGap(a,b)
  if(v>=-tolerance)return v
  if(a.axis>=0)v=Math.max(v,radial(a,b))
  if(b.axis>=0&&b.axis!==a.axis)v=Math.max(v,radial(b,a))
  return v
}

// All possible pairs of different solids, using a sweep along X.
// Each linked set is manufactured as one rigid body. Internal decorative
// faces are irrelevant to the clearance against *other* bodies.
export function candidates(parts,visit){
  // Flatten the different mesh records once. The broad phase otherwise
  // repeatedly looks up properties on thousands of unlike objects.
  const coords=new Float64Array(6*parts.length)
  const sorted=parts.map((p,i)=>{
    const k=6*i
    coords[k]=p.x-p.a;coords[k+1]=p.x+p.a
    coords[k+2]=p.y;coords[k+3]=p.b
    coords[k+4]=p.z;coords[k+5]=p.c
    return k
  }).sort((a,b)=>coords[a]-coords[b])
  for(let i=0;i<sorted.length;i++){
    const k=sorted[i],end=coords[k+1]-tolerance
    for(let j=i+1;j<sorted.length;j++){
      const l=sorted[j]
      if(coords[l]>=end)break
      if(Math.abs(coords[k+2]-coords[l+2])>=coords[k+3]+coords[l+3]-tolerance||
        Math.abs(coords[k+4]-coords[l+4])>=coords[k+5]+coords[l+5]-tolerance)continue
      const a=parts[k/6],b=parts[l/6]
      if(a.body===b.body)continue
      if(a.index<b.index)visit(a,b)
      else visit(b,a)
    }
  }
}
