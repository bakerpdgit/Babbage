// [CONCEIVED] The lower ends of the vertical tongues are staggered in Z.
// A key can slide up its tongue without picking up a neighbouring digit.
import {pickup as P} from '../core/pickup.js'
import {height} from '../core/transmission.js'

export function buildPickup({instances,cube,brass,steel,rim,iron,copper}){
  const parts=[]
  function batch(name,metal,n=16){
    const put=instances(cube,metal,n,'Pickup '+name)
    parts.push(put.batch)
    return (i,x,y,z,w,h,d,shear=0)=>put(i,x,y,z,0,w,h,d,shear)
  }
  const studs=batch('studs',copper),feet=batch('feet',brass)
  const dogs=batch('dogs',rim),guides=batch('dog guides',steel),tabs=batch('tangs',brass)
  const fan=batch('fans',brass),tails=batch('heels',copper)
  const tongue=batch('tongues',steel),arm=batch('pushrods',rim),nose=batch('elbows',brass)
  const fork=batch('gate',iron,33)
  const clamp=batch('clamp',copper)
  return (s,t,dx,hide)=>{
    for(const o of parts)o.visible=!hide
    if(hide)return
    const p=t.bank?.probe
    const zGate=49.25-1.25*(p?.gate??0)
    const lift=t.selector?.lift??s.lift
    fork(32,-97.8,137,zGate-1,1.6,254,1.6)
    for(let i=0;i<16;i++){
      const h=height(i),y=14+8*i,z=P.first-i*P.step
      const a=P.face+dx(i),x=P.face+(p?.dx[i]??0)
      const k=P.face+(p?.retained[i]??0)
      feet(i,a-.5,h+1.75,40.5,1,.5,1.5)
      studs(i,a-.5,h+2.5,43.5,1,1,7)
      dogs(i,x+.6,h+2.5,zGate-1,1.2,1,2)
      tabs(i,x+.6,h+3.35,zGate-1,.8,.7,.6)
      for(const side of [-1,1]){
        const j=2*i+Number(side===1)
        fork(j,-129.85,h+3.35,zGate-1+side*.55,62.5,.6,.5)
      }
      guides(i,x+1.5,h+2.5,48.625,.6,1,1.75)
      // Relieve the crank side while retaining the entire dog-guide face.
      fan(i,x+1.25,(h+2.5+y)/2,57.75,1.1,1.8,16.5,y-h-2.5)
      const length=z-P.depth/2-66
      tails(i,x+.6,y,66+length/2,1.2,1.8,length)
      tongue(i,x+.6,y+64,z,1.2,129.8,P.depth)
      arm(i,k+29.6,y+lift,z,56.8,1.2,P.depth)
      nose(i,k+59,y+lift,(z+68+P.depth/2)/2,2,1.2,z-68+P.depth/2)
      clamp(i,-24,y+lift,67.5-.25*(1-(p?.clamp??0)),21,1.6,1)
    }
  }
}
