// Drawing copies for distant views. Edges are collapsed in order of the
// error they cause: the mean distance from the original faces around them,
// which must stay within the tolerance. The model keeps its full shapes, which
// the clearance audits measure. Works on plain arrays, so it can run in a
// background worker.

// Symmetric 4×4 quadric: xx xy xz xw yy yz yw zz zw ww, then its weight.
const size=11
function addPlane(q,at,a,b,c,d,w){
  q[at]+=a*a*w;q[at+1]+=a*b*w;q[at+2]+=a*c*w;q[at+3]+=a*d*w
  q[at+4]+=b*b*w;q[at+5]+=b*c*w;q[at+6]+=b*d*w
  q[at+7]+=c*c*w;q[at+8]+=c*d*w;q[at+9]+=d*d*w;q[at+10]+=w
}
function errorAt(q,u,v,x,y,z){
  const s=i=>q[u+i]+q[v+i]
  const e=x*x*s(0)+2*x*y*s(1)+2*x*z*s(2)+2*x*s(3)+y*y*s(4)+2*y*z*s(5)+2*y*s(6)+z*z*s(7)+2*z*s(8)+s(9)
  return Math.abs(e)/(s(10)||1)
}

export function simplify(source,index,tolerance){
  const vertices=source.length/3
  // Weld by position. A grid well inside the tolerance removes the finest
  // tessellation cheaply before any edge is considered.
  const cell=tolerance/3,ids=new Map(),p=[],weld=new Int32Array(vertices)
  for(let i=0;i<vertices;i++){
    const x=source[3*i],y=source[3*i+1],z=source[3*i+2]
    const key=Math.round(x/cell)+','+Math.round(y/cell)+','+Math.round(z/cell)
    let id=ids.get(key)
    if(id===undefined){ids.set(key,id=ids.size);p.push(x,y,z)}
    weld[i]=id
  }
  let faces=[]
  const count=index?index.length:vertices
  for(let i=0;i<count;i+=3){
    const [a,b,c]=[0,1,2].map(j=>weld[index?index[i+j]:i+j])
    if(a!==b&&b!==c&&c!==a)faces.push([a,b,c])
  }
  const normalOf=(a,b,c)=>{
    const ux=p[3*b]-p[3*a],uy=p[3*b+1]-p[3*a+1],uz=p[3*b+2]-p[3*a+2]
    const vx=p[3*c]-p[3*a],vy=p[3*c+1]-p[3*a+1],vz=p[3*c+2]-p[3*a+2]
    const x=uy*vz-uz*vy,y=uz*vx-ux*vz,z=ux*vy-uy*vx,l=Math.hypot(x,y,z)
    return l?[x/l,y/l,z/l,l/2]:[0,0,0,0]
  }
  const q=new Float64Array(size*ids.size)
  for(const [a,b,c] of faces){
    const [x,y,z,area]=normalOf(a,b,c)
    if(!area)continue
    const d=-(x*p[3*a]+y*p[3*a+1]+z*p[3*a+2])
    for(const v of [a,b,c])addPlane(q,size*v,x,y,z,d,area)
  }
  const limit=tolerance*tolerance
  for(let pass=0;pass<12;pass++){
    const around=new Map(),edges=[],known=new Set()
    for(const f of faces)for(const v of f){
      if(!around.has(v))around.set(v,[])
      around.get(v).push(f)
    }
    for(const f of faces)for(let j=0;j<3;j++){
      const a=f[j],b=f[(j+1)%3],key=a<b?a*ids.size+b:b*ids.size+a
      if(known.has(key))continue
      known.add(key)
      const toB=errorAt(q,size*a,size*b,p[3*b],p[3*b+1],p[3*b+2])
      const toA=errorAt(q,size*a,size*b,p[3*a],p[3*a+1],p[3*a+2])
      if(Math.min(toA,toB)<=limit)edges.push(toB<=toA?[a,b,toB]:[b,a,toA])
    }
    edges.sort((a,b)=>a[2]-b[2])
    const locked=new Set(),into=new Map()
    for(const [from,to] of edges){
      if(locked.has(from)||locked.has(to))continue
      // Refuse a collapse that would fold a neighbouring face over.
      const flips=around.get(from).some(f=>{
        if(f.includes(to))return false
        const before=normalOf(...f),after=normalOf(...f.map(v=>v===from?to:v))
        return !after[3]||before[3]&&before[0]*after[0]+before[1]*after[1]+before[2]*after[2]<.5
      })
      if(flips)continue
      into.set(from,to)
      for(let i=0;i<size;i++)q[size*to+i]+=q[size*from+i]
      for(const f of around.get(from))for(const v of f)locked.add(v)
      for(const f of around.get(to))for(const v of f)locked.add(v)
    }
    if(!into.size)break
    faces=faces.map(f=>f.map(v=>into.get(v)??v)).filter(([a,b,c])=>a!==b&&b!==c&&c!==a)
  }
  // Smooth between faces within 40°, and keep sharper edges crisp.
  const normals=faces.map(f=>normalOf(...f)),around=new Map()
  faces.forEach((f,i)=>f.forEach(v=>around.has(v)?around.get(v).push(i):around.set(v,[i])))
  const corners=new Map(),position=[],normal=[],out=[]
  faces.forEach((f,i)=>f.forEach(v=>{
    const own=normals[i],sum=[0,0,0]
    for(const k of around.get(v)){
      const m=normals[k]
      if(own[0]*m[0]+own[1]*m[1]+own[2]*m[2]>.766)for(let a=0;a<3;a++)sum[a]+=m[a]*m[3]
    }
    const l=Math.hypot(...sum)||1,n=sum.map(x=>x/l)
    const key=v+','+n.map(x=>Math.round(50*x))
    let k=corners.get(key)
    if(k===undefined){
      corners.set(key,k=corners.size)
      position.push(p[3*v],p[3*v+1],p[3*v+2]);normal.push(...n)
    }
    out.push(k)
  }))
  return {position:new Float32Array(position),normal:new Float32Array(normal),index:order(out,corners.size)}
}

// List each triangle beside ones that share its corners. The graphics card
// remembers about sixteen recent corners and need not work them out again.
function order(index,vertices){
  const uses=Array.from({length:vertices},()=>[])
  for(let t=0;t<index.length/3;t++)for(let j=0;j<3;j++)uses[index[3*t+j]].push(t)
  const done=new Uint8Array(index.length/3),out=new Uint32Array(index.length)
  let recent=[],n=0,next=0
  while(n<index.length){
    let best=-1,score=-1
    for(const v of recent)for(const t of uses[v])if(!done[t]){
      const shared=[0,1,2].filter(j=>recent.includes(index[3*t+j])).length
      if(shared>score){score=shared;best=t}
    }
    if(best<0){while(done[next])next++;best=next}
    done[best]=1
    for(let j=0;j<3;j++){
      const v=index[3*best+j]
      out[n++]=v
      if(!recent.includes(v))recent.push(v)
    }
    recent=recent.slice(-14)
  }
  return out
}
