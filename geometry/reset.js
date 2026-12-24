// [CONCEIVED] Zero combs for the two P banks and the Q counter.
// A terminal wire or the auxiliary striker raises a collar. The keeper
// slides under it during the dwell and leaves the red trip flag raised.
import {drive,zeroPin} from '../core/transfer-drive.js'
import {pRadius,qFace} from '../core/reset.js'
import {height} from '../core/transmission.js'
import {catchFrame} from '../core/limits.js'

export function buildReset({instances,cube,round,sleeve,brass,copper,iron,steel,rim,amber}){
  const sets=[]
  function batch(name,material,n,geometry=cube){
    const put=instances(geometry,material,n,'Reset '+name)
    sets.push(put.batch)
    return (x,y,z,w=1,h=1,d=1,on=false)=>{
      const i=put.batch.count++
      put(i,x,y,z,0,w,h,d)
      if(material===copper){
        put.batch.setColorAt(i,on?amber.color:material.color)
        put.batch.instanceColor.needsUpdate=true
      }
    }
  }
  const pins=batch('pins',copper,32,round),rails=batch('combs',brass,2)
  const blades=batch('blades',copper,32),edges=batch('tongues',rim,17)
  const rail=batch('standard',steel,1),qArm=batch('Q links',brass,48)
  const cap=batch('caps',brass,2),flag=batch('flags',copper,2)
  const stem=batch('stems',steel,2,round),guide=batch('bushes',rim,2,sleeve(.6,1.25,2))
  const bolt=batch('keepers',copper,2),ram=batch('strikers',brass,2)
  const brackets=batch('brackets',iron,32)
  return (s,t,values,visible)=>{
    for(const b of sets){b.visible=visible;b.count=0}
    if(!visible)return
    const p=s.reset&&s.axis==='P',q=s.reset&&s.axis==='Q'
    const tip=p?t.drive.tip:12.5
    for(const [x,z,offset] of [[-196,54,0],[-140,100,16]]){
      rails(x-2,145.7,z+tip+8.6,1.2,276.6,1.2)
      for(let i=0;i<16;i++){
        const pin=zeroPin(values.P[offset+i],-1),y=height(i)+12.4
        pins(x+pin.x,y,z+pin.z,pRadius,.6,pRadius)
        blades(x-1.5,y,z+tip+4,2,.5,8,p&&tip<drive.orbit)
      }
    }
    // The Q pin is clocked one tooth ahead. Its stop extends within
    // the narrow space behind the travelling decade keys.
    const front=q?t.drive.tip-1:11.5
    // Keep the whole guide in front of the rear pushrod at z=67.79.
    const back=front+.7
    rail(-72.5,139,67.3,.9,278,.3)
    const centre=54+front+.35
    qArm(-72.5,144,centre,.7,274,.7)
    for(const y of [7.5,281.5]){
      for(const d of [-.6,.6])qArm(-72.5+d,y,64.15,.5,1,6)
      qArm(-72.5,y,66.675,.7,1,.95)
    }
    for(let i=0;i<17;i++){
      const y=height(i)+12.8
      qArm(-84+qFace-.45,y+.575,centre,.4,.55,.4)
      const left=-84+qFace-.65
      qArm((left-72.85)/2,y+.95,centre,-72.85-left,.2,.4)
    }
    for(let i=0;i<17;i++)
      edges(-84+qFace-.45,height(i)+12.8,54+(front+back)/2,.9,.6,back-front)
    const c=catchFrame(s,t.phi,t)
    for(const [id,x,z] of [['A',-238,71],['P',-126,117]]){
      const f=c?.bank===id?c:null
      const lift=f?.lift??0,dx=f?.keeper??0
      cap(x,275.5+lift,z,4,1,2)
      stem(x,280+lift,z,.6,8,.6)
      guide(x,281,z)
      flag(x,285+lift,z,3,2,2,!!f?.locked)
      bolt(x+4.8-dx,276.5,z,4,1,1,dx===2)
      ram(x-1.5,272.975+(f?.auxiliary??0),z,1,4.05,1)
      // The yoke bears against the upright behind the terminal wire.
      brackets(x,281,z+2,2,2,1.5)
      brackets(x+4.5,281,z+2,7,2,1.5)
      brackets(x+4,278,z+2,1,4,1.5)
      for(const side of [-1,1])brackets(x+4,276.5+side,z+.625,1,1,1.25)
      brackets(x-2.5,281,z+2,3,2,1.5)
      brackets(x-3,276.5,z+2,1,7,1.5)
      brackets(x-2.25,273.5,z+1,2.5,1,.5)
      brackets(x-2.75,273.5,z+.125,1.5,1,1.25)
    }
  }
}
