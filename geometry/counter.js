// [CONCEIVED] Two parallel test rods use one pin per place. A shoulder
// pushes the measuring slide only in the last 1.2 mm of free travel.
import {detector,lanes,stopFace} from '../core/counter.js'
import {drive,zeroPin} from '../core/transfer-drive.js'
import {height,stations} from '../core/transmission.js'
import {tooth} from '../core/contact.js'

export function buildCounters({instances,cube,round,sleeve,brass,copper,steel,rim,iron,amber}){
  const sets=[]
  function batch(id,metal,n,g=cube){
    const put=instances(g,metal,n,'Counter '+id)
    sets.push(put.batch)
    return (x,y,z,w,h,d,a=0,on=false)=>{
      const i=put.batch.count++
      put(i,x,y,z,a,w,h,d)
      if(id==='slides'||id==='bolt'){
        put.batch.setColorAt(i,on?amber.color:metal.color)
        put.batch.instanceColor.needsUpdate=true
      }
    }
  }
  const rails=batch('rails',iron,8),head=batch('heads',brass,32)
  const test=batch('feelers',rim,4),finger=batch('shoulders',brass,4)
  const slides=batch('slides',copper,4),clamp=batch('clamps',steel,2)
  const bolt=batch('bolt',copper,1)
  const studs=batch('pins',copper,17,round)
  const forks=batch('forks',rim,34),backs=batch('backs',brass,34),rod=batch('rod',steel,1)
  const neck=batch('necks',steel,17,sleeve(3.6,5,.95,'socket'))
  const cap=batch('caps',copper,17,sleeve(3.6,6,.4,'socket'))
  const ports=['J','Q'].map(id=>stations.find(p=>p.id===id))
  return (s,t,values,hide,last)=>{
    for(const set of sets){set.visible=!hide;set.count=0}
    if(hide)return
    for(const {id,x,z} of ports){
      const f=s.counter?.axis===id?t.counter:null
      const y=f?.y??detector.home
      const side=id==='J'?1:-1
      const rail=id==='J'?20:18
      rails(x-side*rail,143,z+5.3,1.6,286,1)
      rails(x-side*rail,2,z+5.3,4,4,3)
      head(x-side*rail,y+1,z+6.3,2,4,1)
      head(x-side*26,y+2.6,z+8.4,16,1,3.2)
      head(x-side*16.8,y+2.6,z+8.4,2.4,1,3.2)
      for(const [k,track] of lanes(id).entries()){
        const front=detector.rest+(f?.travel[k]??0)
        const level=z+track.z
        test(x+side*(front-10.5),y,level,21,.5,.5)
        finger(x+side*(front-20.5),y+.65,level,1,.8,.5)
        const home=detector.rest+track.stop-20
        slides(x+side*(home+1.1+(f?.slides[k]??0)),y+.65,level,2.2,.8,.65,0,f?.state?.[k?'nine':'zero'])
        // Two fixed cheeks carry the measuring slides even when the
        // pushers have returned. Their rear uprights guide the clamp.
        head(x-side*22.5,y+.65,level-.525,11,.8,.4)
        head(x-side*28.25,y+1.175,level-.525,.5,1.85,.4)
        // The two lands form an open-ended guide around each probe.
        head(x-side*16.65,y+1.175,level,.7,1.85,1)
        head(x-side*16.65,y-.65,level,.7,.8,1)
      }
      head(x-side*16.65,y-1.4,z+8.4,.7,.7,3.2)
      head(x-side*16.65,y+.175,z+8.8,.7,2.45,.4)
      clamp(x-side*22.5,y+1.75-.4*(f?.clamp??0),z+8.7,11,.6,3)
    }
    // A radial fork from the left keeps the Q selector clear of the
    // travelling keys behind the register.
    const {x,z}=ports[1]
    const seat=s.axis==='Q'?(t.targetPlate??t.clutch):0
    const drop=drive.clutchGap*seat
    rod(x-15,145-drop,z,1,282,1.6)
    for(const side of [-1,1])rails(x-15,4,z+side*1.3,2,8,1)
    for(let i=0;i<=last;i++){
      const y=height(i),value=values[i],a=value*tooth
      const pin=zeroPin(value+1,-1)
      studs(x+pin.x,y+12.8,z+pin.z,drive.pinRadius,1.4,drive.pinRadius)
      const low=y+drive.forkY-drop
      neck(x,low+.475,z,1,1,1,a)
      cap(x,low+1.15,z,1,1,1,a)
      for(const side of [-1,1])forks(x-6,low+.475,z+side*5.55,12,drive.forkDepth,.8)
      backs(x-12.4,low+.475,z,.8,drive.forkDepth,11.9)
      backs(x-13.65,low+.475,z,1.7,drive.forkDepth,2)
    }
    // Retract the one-pitch stop below the dogs on all normal pickups.
    const lift=t.counter?.bolt??0
    bolt(stopFace+.5,6.9+1.5*lift,47.38,1,9,.46,0,lift>0)
    for(const side of [-1,1])rails(stopFace+.5+side,4,47.38,1,8,1)
  }
}
