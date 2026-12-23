// [CONCEIVED] Transverse interference check for the cut spur and rack
// outlines. A change of reference frame removes carrier rotation.
// Sweep one tooth pitch, which repeats for each of these unmodified blanks.
function segments(points,angle,x,y,dir,limit){
  const c=Math.cos(angle),s=Math.sin(angle),edges=[]
  let a,b
  for(let i=-1;i<points.length;i++){
    const p=points[i<0?points.length-1:i]
    const u=x+c*p.x-s*p.y,v=y+s*p.x+c*p.y
    if(i>=0&&Math.max(dir*b,dir*v)>=dir*limit&&(u!==a||v!==b)){
      edges.push({a,b,u,v,lo:Math.min(a,u),hi:Math.max(a,u)})
    }
    a=u;b=v
  }
  return edges
}
function distance(x,y,e){
  const dx=e.u-e.a,dy=e.v-e.b
  x-=e.a;y-=e.b
  const u=Math.max(0,Math.min(1,(x*dx+y*dy)/(dx*dx+dy*dy)))
  return Math.hypot(x-u*dx,y-u*dy)
}
const cross=(e,x,y)=>(e.u-e.a)*(y-e.b)-(e.v-e.b)*(x-e.a)
function gap(left,right,limit){
  let min=limit
  for(const p of left)for(const q of right){
    if(q.hi+min<p.lo||p.hi+min<q.lo)continue
    if(cross(p,q.a,q.b)*cross(p,q.u,q.v)<0&&cross(q,p.a,p.b)*cross(q,p.u,p.v)<0)return 0
    min=Math.min(min,distance(p.a,p.b,q),distance(p.u,p.v,q),distance(q.a,q.b,p),distance(q.u,q.v,p))
  }
  return min
}

export function toothSweep(first,second,phase=0,steps=512){
  const {m,n}=first.userData.wheel
  const count=second.userData.wheel?.n??0
  const a=m*n/2,b=m*count/2,pitch=Math.PI*m
  const points=o=>o.geometry.parameters.shapes.getPoints()
  const p=points(first),q=points(second).map(v=>v.multiplyScalar(count?1:.05))
  // Every point travels at most its tip speed times half a sampling
  // interval before reaching the nearest measured pose. The omitted
  // edges are at least 0.2 modules clear of the opposite tip circle.
  const bound=pitch/(2*steps)*(2+m/a+(count?m/b:0))
  let minimum=.2*m
  for(let k=0;k<=steps;k++){
    const u=pitch*k/steps
    const left=segments(p,u/a+(count?0:Math.PI/n),0,0,1,a-1.2*m)
    const right=segments(q,phase+(count?(pitch/2-u)/b:0),count?0:-u,a+b,-1,a+1.2*m)
    minimum=gap(left,right,minimum)
    if(!(minimum>bound))throw Error(first.name+' / '+second.name+' tooth interference or insufficient clearance at station '+k)
  }
  return {n,count,minimum,bound,clearance:minimum-bound}
}
export function sweepCuts(v,setup){
  const checked=new Map()
  for(const {a,b,A,B} of setup.pairs){
    const key=[A.m,A.n,B.n].join('/')
    if(!checked.has(key))checked.set(key,toothSweep(a,b))
  }
  checked.set('rack',toothSweep(v.parts.get('Pinion tray.0'),v.parts.get('Rack tray')))
  return [...checked.values()]
}
