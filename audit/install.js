// Clearance of a newly fitted mechanism against itself and everything
// around it. Works on the drawn triangles, so slots, bores and cut discs
// count as they are. Parts sharing userData.group move as one body.
import {Box3,Matrix4,Ray,Vector3} from 'three'

const skin=.06 // running faces may touch within this many mm
const local=new Matrix4()
export function placed(o,i){
  if(!o.isInstancedMesh)return o.matrixWorld.clone()
  o.getMatrixAt(i,local)
  return local.clone().premultiply(o.matrixWorld)
}
function bound(o){
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
  return o.geometry.boundingBox
}
export function collect(engine,root){
  const own=[],others=[]
  engine.root.updateMatrixWorld(true)
  engine.root.traverse(o=>{
    if(!o.isMesh||!o.visible)return
    let g=o,mine=false
    while(g){if(g===root)mine=true;g=g.parent}
    for(let i=0;i<(o.isInstancedMesh?o.count:1);i++)(mine?own:others).push({o,i,name:o.name||'unnamed',body:o.userData.group,mine,box:new Box3()})
  })
  return {own,others}
}
function refresh(list){
  for(const s of list){
    const m=placed(s.o,s.i)
    if(s.matrix?.equals(m))continue
    s.matrix=m;s.tris=s.thin=null;s.fresh=true // until its pairs have been tested here
    s.box.copy(bound(s.o)).applyMatrix4(m)
    if(!Number.isFinite(s.box.min.x+s.box.max.x))throw Error('Unbounded part '+s.name)
  }
}
// Pull one solid in by the skin, so touching faces do not count.
function carry(s,shrink){
  const p=s.o.geometry.attributes.position,b=bound(s.o),v=new Vector3()
  const size=b.getSize(new Vector3()),mid=b.getCenter(new Vector3()),scale=new Vector3().setFromMatrixScale(s.matrix)
  const f=[0,1,2].map(k=>{
    const d=size.getComponent(k)*scale.getComponent(k)
    return shrink&&d>4*skin?(d-2*skin)/d:1
  })
  return i=>{
    v.fromBufferAttribute(p,i)
    if(shrink)v.sub(mid).set(v.x*f[0],v.y*f[1],v.z*f[2]).add(mid)
    return v.applyMatrix4(s.matrix)
  }
}
const first=(s,shrink)=>carry(s,shrink)(s.o.geometry.index?.getX(0)??0).clone()
// Nine coordinates and six limits for each triangle. Plain numbers, because a
// long sheath comes near most of the engine's three million triangles.
function triangles(s,shrink){
  const key=shrink?'thin':'tris'
  if(s[key])return s[key]
  const g=s.o.geometry,ix=g.index,count=g.attributes.position.count,n=(ix?ix.count:count)/3,at=carry(s,shrink)
  const all=new Float64Array(3*count),t=new Float64Array(9*n),box=new Float64Array(6*n)
  for(let i=0;i<count;i++)at(i).toArray(all,3*i)
  for(let i=0;i<n;i++){
    for(let k=0;k<3;k++){
      const from=3*(ix?ix.getX(3*i+k):3*i+k)
      for(let c=0;c<3;c++)t[9*i+3*k+c]=all[from+c]
    }
    for(let c=0;c<3;c++){
      const a=t[9*i+c],b=t[9*i+3+c],d=t[9*i+6+c]
      box[6*i+c]=Math.min(a,b,d);box[6*i+3+c]=Math.max(a,b,d)
    }
  }
  return s[key]={n,t,box}
}
// The triangles which reach into a region.
function pick(s,shrink,{min,max}){
  const T=triangles(s,shrink),{n,box}=T,list=[]
  for(let i=0,k=0;i<n;i++,k+=6)
    if(box[k+3]>=min.x&&box[k]<=max.x&&box[k+4]>=min.y&&box[k+1]<=max.y&&box[k+5]>=min.z&&box[k+2]<=max.z)list.push(i)
  return {T,list}
}
const ray=new Ray(),hit=new Vector3(),dir=new Vector3(),p=new Vector3(),q=new Vector3(),u=new Vector3(),v=new Vector3(),w=new Vector3()
const face=(T,i)=>{u.fromArray(T.t,9*i);v.fromArray(T.t,9*i+3);w.fromArray(T.t,9*i+6)}
function crosses(A,B){
  const {box:a}=A.T,{box:b}=B.T
  for(const i of A.list)for(const j of B.list){
    const k=6*i,l=6*j
    if(a[k+3]<b[l]||a[k]>b[l+3]||a[k+4]<b[l+1]||a[k+1]>b[l+4]||a[k+5]<b[l+2]||a[k+2]>b[l+5])continue
    face(B.T,j)
    for(let e=0;e<3;e++){
      p.fromArray(A.T.t,9*i+3*e);q.fromArray(A.T.t,9*i+3*((e+1)%3))
      const len=dir.subVectors(q,p).length()
      if(len<1e-9)continue
      ray.set(p,dir.divideScalar(len))
      if(ray.intersectTriangle(u,v,w,false,hit)&&hit.distanceTo(p)<=len)return hit.clone()
    }
  }
  return null
}
// Surfaces that never cross can still hide one solid inside another. Count
// the walls between a point and the open air, along three skew lines.
const lines=[[.531,.713,.458],[-.677,.369,.637],[.281,-.592,.755]].map(d=>new Vector3(...d).normalize())
function buried(point,T){
  let votes=0
  for(const d of lines){
    const walls=[]
    ray.set(point,d)
    for(let i=0;i<T.n;i++){
      face(T,i)
      if(!ray.intersectTriangle(u,v,w,false,hit))continue
      const r=hit.distanceTo(point)
      if(!walls.some(w=>Math.abs(w-r)<1e-6))walls.push(r)
    }
    votes+=walls.length%2
  }
  return votes>1
}
const bored=s=>s.o.geometry.type==='ExtrudeGeometry'
export function overlap(a,b){
  const zone=a.box.clone().intersect(b.box)
  if(zone.isEmpty())return null
  // Keep the faces which bound the shared region: they are the ones crossed.
  zone.expandByScalar(skin/2)
  const thinA=!bored(a)||bored(b)
  // If no face of the first reaches the region, the second is not looked at.
  const A=pick(a,thinA,zone)
  if(A.list.length){
    const B=pick(b,!thinA&&!bored(b),zone),cut=crosses(A,B)??crosses(B,A)
    if(cut)return cut
  }
  for(const [p,q,thin] of [[a,b,thinA],[b,a,!thinA&&!bored(b)]]){
    if(!q.box.clone().expandByScalar(skin).containsBox(p.box))continue
    const point=first(p,thin)
    if(buried(point,triangles(q,false)))return point
  }
  return null
}
// Compare the bodies at the present pose. `joint(a,b)` accepts pairs which
// are meant to touch.
export function clashes(set,joint,found=new Map(),label=''){
  const {own,others}=set
  refresh(own);refresh(others)
  const region=own.reduce((b,s)=>b.union(s.box),new Box3())
  const near=others.filter(s=>s.box.intersectsBox(region)).sort((a,b)=>a.box.min.x-b.box.min.x)
  const mine=[...own].sort((a,b)=>a.box.min.x-b.box.min.x)
  let tested=0
  const visit=(a,b)=>{
    if(!a.box.intersectsBox(b.box)||a.mine&&b.mine&&a.body===b.body||joint(a,b))return
    tested++
    const p=overlap(a,b)
    if(p){
      const key=a.name+' / '+b.name
      if(!found.has(key))found.set(key,{at:p.toArray().map(v=>+v.toFixed(1)),label,times:0})
      found.get(key).times++
    }
  }
  // Two solids which have not moved since their last test need no other.
  const moved=near.filter(s=>s.fresh)
  mine.forEach((a,i)=>{
    const {min,max}=a.box
    for(let j=i+1;j<mine.length&&mine[j].box.min.x<=max.x;j++)if(a.fresh||mine[j].fresh)visit(a,mine[j])
    for(const b of a.fresh?near:moved){
      if(b.box.min.x>max.x)break
      if(b.box.max.x>=min.x)visit(a,b)
    }
  })
  for(const s of own)s.fresh=false
  for(const s of others)s.fresh=false
  set.tested=(set.tested??0)+tested
  return found
}
// Where two drawn meshes run into each other, at their present places.
export function meet(...meshes){
  const pair=meshes.map(o=>({o,i:0,name:o.name,box:new Box3()}))
  refresh(pair)
  return pair[0].box.intersectsBox(pair[1].box)?overlap(...pair):null
}
// Every part must touch the rest of its own body, or a body it rides on.
export function loose(set,mounted=/^$/,grip=.05){
  const {own,others}=set,bodies=new Map()
  refresh(own);refresh(others)
  for(const s of own)bodies.set(s.body,[...bodies.get(s.body)??[],s])
  // Some bodies are bolted to moving parts of the older mechanisms.
  const held=s=>{
    const reach=new Set([s]),queue=[s]
    while(queue.length){
      const b=queue.pop().box.clone().expandByScalar(grip)
      if(others.some(o=>o.box.intersectsBox(b)))return true
      for(const o of bodies.get(s.body))if(!reach.has(o)&&o.box.intersectsBox(b)){reach.add(o);queue.push(o)}
    }
    return false
  }
  const out=[]
  // A whole body must rest on something too.
  for(const [body,list] of bodies)if(!list.some(s=>{
    const b=s.box.clone().expandByScalar(grip)
    return others.some(o=>o.box.intersectsBox(b))||own.some(o=>o.body!==body&&o.box.intersectsBox(b))
  }))out.push(body+': adrift')
  for(const [body,list] of bodies){
    const seen=new Set([list[0]]),queue=[list[0]]
    while(queue.length){
      const b=queue.pop().box.clone().expandByScalar(grip)
      for(const s of list)if(!seen.has(s)&&s.box.intersectsBox(b)){seen.add(s);queue.push(s)}
    }
    for(const s of list)if(!seen.has(s)&&!(mounted.test(body)&&held(s)))out.push(body+': '+s.name)
  }
  return out
}
