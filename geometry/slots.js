// Shared fittings for the barrel drive: coil springs, sliding cores and
// slotted levers in the YZ plane.
import * as T from 'three'
const pi=Math.PI

function springBlank(){
  const path=new T.CatmullRomCurve3(Array.from({length:97},(_,i)=>
    new T.Vector3(.47*Math.cos(i*pi/8),i/96,.47*Math.sin(i*pi/8))))
  const g=new T.TubeGeometry(path,96,.055,6)
  g.computeBoundingBox()
  const {min,max}=g.boundingBox
  return g.translate(0,-min.y,0).scale(1,1/(max.y-min.y),1)
}
export function springs(piece,metal){
  const coil=springBlank()
  return (name,x,y,z,axis=1,r=1)=>{
    const o=piece('power',name,coil,metal,x,y,z)
    if(axis===2)o.rotation.x=pi/2
    o.scale.set(r,1,r)
    o.userData.returnSpring=axis
    const set=(a,b)=>{
      o.position.setComponent(axis,a)
      o.scale.y=b-a
    }
    set.o=o
    return set
  }
}
export function rod(o,a,b,axis=2){
  o.position.setComponent(axis,(a+b)/2)
  o.scale.y=b-a
}
// Each pair of lips straddles a roller of radius r. They are solidly
// joined by the end cap, clear of the maximum slot coordinate.
export function slots(box,{brass,copper}){
  return (name,x,y,z,start,end,horizontal=false,r=.15)=>{
    const mid=(start+end)/2,gap=r+.15,across=2*gap+.3
    const lips=[-1,1].map(j=>box(name+' lip '+j,brass,x,y,z,.36,
      horizontal?.3:end-start,horizontal?end-start:.3))
    const bridge=box(name+' cap',copper,x,y,z,.36,horizontal?across:.3,horizontal?.3:across)
    return angle=>{
      const s=Math.sin(angle),c=Math.cos(angle)
      for(const [i,o] of [...lips,bridge].entries()){
        const along=i===2?end+.15:mid,side=i===2?0:(2*i-1)*gap
        const u=horizontal?side:along,v=horizontal?along:side
        o.position.set(x,y+u*c-v*s,z+u*s+v*c)
        o.rotation.x=angle
      }
    }
  }
}
