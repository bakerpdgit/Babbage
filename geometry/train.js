// [CONCEIVED] Front crank extension, sliding interposers and fixed conduit
// guides. Each cable has an exposed core at both ferrules.
import * as T from 'three'
import {circuits} from '../core/circuits.js'
import {combs,tracks,pitchZ,radius,follower,combGate,dropOf,pointer,springSpan} from '../core/control-train.js'
import {catchFrame} from '../core/limits.js'
import {buildLimits} from './limits.js'

const pi=Math.PI
const box=new T.BoxGeometry(),round=new T.CylinderGeometry(1,1,1,16)
const vec=p=>new T.Vector3(...p)
function disc(id){
  const s=new T.Shape(),hole=new T.Path()
  for(let k=0;k<720;k++){
    const a=pi+k*pi/360,r=radius(id,k/2)
    s[k?'lineTo':'moveTo'](r*Math.cos(a),r*Math.sin(a))
  }
  s.closePath()
  hole.absarc(0,0,3,0,pi*2,true)
  s.holes.push(hole)
  return new T.ExtrudeGeometry(s,{bevelEnabled:false,depth:2.4,curveSegments:24}).translate(0,0,-1.2)
}
export function sheath(points,radius=.32,turn=3){
  const path=new T.CurvePath(),p=points.map(vec)
  let start=p[0]
  for(let i=1;i<p.length-1;i++){
    const bend=p[i],r=Math.min(turn,bend.distanceTo(p[i-1])*.4,bend.distanceTo(p[i+1])*.4)
    const a=bend.clone().addScaledVector(p[i-1].clone().sub(bend).normalize(),r)
    const b=bend.clone().addScaledVector(p[i+1].clone().sub(bend).normalize(),r)
    path.add(new T.LineCurve3(start,a))
    path.add(new T.QuadraticBezierCurve3(a,bend,b))
    start=b
  }
  path.add(new T.LineCurve3(start,p.at(-1)))
  // Distribute rings by bend angle, so short elbows retain their radius.
  const rail=new T.Curve()
  rail.getPoint=t=>{
    const u=t*path.curves.length,i=Math.min(Math.floor(u),path.curves.length-1)
    return path.curves[i].getPoint(u-i)
  }
  rail.getPointAt=rail.getPoint
  rail.getTangentAt=t=>path.curves[Math.min(Math.floor(t*path.curves.length),path.curves.length-1)].getTangent(t*path.curves.length%1)
  return new T.TubeGeometry(rail,path.curves.length*6,radius,8,false)
}
export function buildTrain({steel,brass,rim,iron,copper,amber}){
  const root=new T.Group()
  root.name='Crank control train'
  root.userData.controlTrain=true
  const parts=new Map()
  function mesh(name,shape,metal,x,y,z){
    const o=new T.Mesh(shape,metal)
    o.position.set(x,y,z)
    o.name=name
    root.add(o)
    parts.set(name,o)
    return o
  }
  function block(name,metal,x,y,z,w,h,d){
    const o=mesh(name,box,metal,x,y,z)
    o.scale.set(w,h,d)
    return o
  }
  function bar(name,metal,x,y,z,r,len,axis=1){
    const o=mesh(name,round,metal,x,y,z)
    o.scale.set(r,len,r)
    if(axis===2)o.rotation.x=pi/2
    if(axis===0)o.rotation.z=-pi/2
    return o
  }
  const shaft=bar('Control extension',steel,24,-52,355,3,80,2)
  block('Cam bed',iron,11,-113,354,48,6,80)
  for(const z of [317,391]){
    block('Cam pedestal '+z,iron,24,-84,z,7,52,3)
    const annulus=new T.Shape(),bore=new T.Path()
    annulus.absarc(0,0,6,0,pi*2,false)
    bore.absarc(0,0,3,0,pi*2,true)
    annulus.holes.push(bore)
    mesh('Cam bearing '+z,new T.ExtrudeGeometry(annulus,{bevelEnabled:false,depth:3}),brass,24,-52,z-1.5)
    block('Follower standard '+z,iron,-9,-85,z,4,50,3)
  }
  block('Spring rail',iron,-13,-55,354,2,2,77)
  block('Guide rail',iron,-9,-59,354,4,2,77)
  block('Rail tie',iron,-12.5,-57,354,3,2,77)
  const wire=Array.from({length:121},(_,k)=>new T.Vector3(k/120,.65*Math.cos(k*pi/10),.65*Math.sin(k*pi/10)))
  const helix=new T.TubeGeometry(new T.CatmullRomCurve3(wire),120,.12,6)
  helix.computeBoundingBox()
  const {min,max}=helix.boundingBox
  helix.translate(-min.x,0,0).scale(1/(max.x-min.x),1,1)
  helix.computeBoundingBox()
  // Seat the casing ferrules in a split rail. The inner cores and
  // their individual return springs run in the gap between its cheeks.
  for(const sign of [-1,1])
    block('Ferrule cheek '+sign,brass,-16.75,-52+sign*.82,354,1.5,1,72)
  block('Ferrule foot',iron,-15.75,-53.66,354,3.5,.68,72)
  block('Ferrule bridge',iron,-15,-55,354,2,2,72)
  const cams=tracks.map((id,i)=>{
    const z=pitchZ(i)
    const cam=mesh('Lobe '+id,disc(id),i<8?brass:i<12?copper:rim,24,-52,z)
    const wedge=new T.Shape()
    wedge.moveTo(0,0);wedge.lineTo(-3,-.46);wedge.lineTo(-3,.46);wedge.closePath()
    const tip=mesh('Knife '+id,new T.ExtrudeGeometry(wedge,{bevelEnabled:false,depth:1}),rim,5,-52,z-.5)
    const stem=block('Yoke '+id,steel,.5,-53.5,z,3,4,1)
    const spring=mesh('Return '+id,helix,copper,-12,-55,z)
    for(const sign of [-1,1])block('Jaw '+id+sign,iron,-4,-53.7,z+sign*1.15,9,8.6,.7)
    // The disc of the bail works no line. That of the closing slide has no spacer.
    if(id==='feel')return {cam,tip,stem,spring}
    const buffer=mesh('Buffer '+id,helix,rim,-16,-52,z)
    buffer.scale.y=buffer.scale.z=.5
    const gate=block('Spacer '+id,brass,-3.5,-50,z,5,.8,1.6)
    const button=block('Button '+id,copper,-6.4,-52,z,.8,.8,1.6)
    const rod=bar('Input '+id,steel,-11.4,-52,z,.16,9.2,0)
    return {cam,tip,stem,spring,gate,button,rod,buffer}
  })
  const point=mesh('Pointer point',new T.ConeGeometry(.16,1,16),rim,-260,276,151.2)
  point.rotation.x=-pi/2
  const lines=circuits().map(({id,path,tip,reverse})=>{
    const tube=mesh('Tube '+id,sheath(path),reverse?copper:iron,0,0,0)
    tube.userData.points=path
    const start=vec(path.at(-1)),dir=vec(tip).sub(start),length=dir.length()
    dir.normalize()
    const core=bar('Core '+id,rim,0,0,0,.16,length)
    core.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),dir)
    const sender=reverse&&!id.startsWith('sense')?bar('Signal '+id,rim,0,0,0,.16,1):null
    // The cable can continue following the beam after the trip is
    // sampled. The top shoe and spring absorb that overrun.
    let receiver
    if(id.startsWith('sense')){
      const [x,,z]=path[0]
      const input=bar('Reader '+id,steel,x,-32,z,.16,12)
      const head=block('Reader head '+id,rim,x,-38,z,1,1,1)
      const spring=mesh('Reader spring '+id,helix,copper,x,-44,z)
      spring.rotation.z=pi/2
      spring.scale.y=spring.scale.z=.55
      block('Detent '+id,brass,x,-44.5,z,1,1,1)
      for(const side of [-1,1])block('Receiver '+id+side,iron,x,-38.95,z+.7*side,.9,20.9,.4)
      receiver={head,input,spring}
    }
    return {id,core,length,start,dir,sender,receiver,base:path[0]}
  })
  const limits=buildLimits({steel,brass,rim,iron,copper,amber})
  root.add(limits.root)
  // The travelling Q head bears on a vertical fence. Only the slide
  // for the nine track has a tab on the far side of the clamp.
  const tab=block('Nine tab',rim,-64.45,0,64.8375,.5,.48,1.525)
  const fence=block('Nine fence',brass,-64.7,145,65.6,.4,279.5,.48)
  for(const y of [5,285]){
    block('Fence shoe '+y,iron,-65.2,y,65.6,2,.5,.6)
  }
  block('Fence support',iron,-65.2,2.375,65.6,2,4.75,.6)
  const ears=[-238,-126].map((x,i)=>block('Keeper ear '+i,brass,x+4,276.5,(i?117:71)-1.25,.8,.8,1.5))
  // An independent series stop on the vertical supply. The operator's
  // regulator and the pressure relief remain free to move.
  const body=new T.Shape(),hole=new T.Path()
  body.absarc(0,0,5,0,pi*2,false)
  hole.absarc(0,0,2.2,0,pi*2,true)
  body.holes.push(hole)
  mesh('Cutoff body',new T.ExtrudeGeometry(body,{depth:10,bevelEnabled:false}).rotateX(-pi/2),brass,166,-17,252)
  const plug=bar('Cutoff stem',steel,166,-12,258.5,.8,3,2)
  const dog=block('Trip dog',copper,166,-14,262.5,3,.9,5)
  const cross=block('Trip slide',rim,166,-12,265.5,3,.9,1)
  for(const sign of [-1,1]){
    block('Stop guide '+sign,iron,166+sign*1.9,-13,262,.8,4,10)
    const face=252+Math.sqrt(25-.9**2)
    block('Stop bracket '+sign,brass,166+sign*1.2,-13,(258+face)/2,.6,4,258-face)
  }
  function update(m,t,pushes={width:0,quotient:0}){
    const s=m.stroke,phi=t.phi,c=catchFrame(s,phi,t)
    const q=s.counter?.axis==='Q'?t.counter:null
    const stroke=q?.slides[1]??0
    tab.position.set(-64.45-stroke,(q?.y??11)+.65,64.8375)
    fence.position.x=-64.9-stroke
    const beam=t.beam?pointer(t.beam):150.7
    const travel={senseP:150.7-beam,senseA:-stroke}
    for(const [i,bank] of ['A','P'].entries()){
      const flag=c?.bank===bank?c.lift:0
      const move=c?.bank===bank?c.keeper:0
      travel['cap'+bank]=-flag
      travel['bell'+bank]=-move
      ears[i].position.x=(i?-126:-238)+4-move
    }
    const angle=-phi*pi/180
    shaft.rotation.y=angle
    for(const [i,id] of tracks.entries()){
      const h=follower(id,phi)
      const {cam,tip,stem,spring,gate,button,rod,buffer}=cams[i]
      let selected=0
      if(combs.includes(id)){
        if(s.reset&&(s.axis===id||id==='upper'&&s.axis==='P'))selected=combGate(phi)
      }else if(id.startsWith('keeper'))selected=-travel['cap'+id.at(-1)]/2
      else selected=id==='close'?1:dropOf(id,s,phi,t)/2
      const d=selected===1?h:0
      travel[id]=d
      cam.rotation.z=angle
      tip.position.x=5-h
      stem.position.x=.5-h
      spring.scale.x=11-h
      if(!gate)continue
      gate.position.set(-3.5-h,-50-2*selected,pitchZ(i))
      gate.material=selected===1?amber:brass
      button.position.x=-6.4-d
      rod.position.x=-11.4-d/2
      rod.scale.y=buffer.scale.x=9.2-d
    }
    const locked=c?.keeper??0
    cross.position.z=265.5-travel.close
    dog.position.y=-14+locked
    dog.position.z=262.5-(c?.dog??0)
    plug.position.z=258.5-(c?.cutoff??0)/2
    plug.scale.y=3-(c?.cutoff??0)
    dog.material=locked===2?amber:copper
    for(const {id,core,length,start,dir,sender,receiver,base} of lines){
      const dist=length+travel[id]-(id==='senseP'?1:0)
      if(id==='senseP')point.position.z=beam+.5
      core.scale.y=dist
      core.position.copy(start).addScaledVector(dir,dist/2)
      if(receiver){
        const span=springSpan(travel[id]),seat=base[1]
        receiver.spring.scale.x=span
        receiver.head.position.y=-43.5+span
        receiver.input.scale.y=seat+43-span
        receiver.input.position.y=seat-receiver.input.scale.y/2
      }
      if(!sender)continue
      let end
      if(id.startsWith('bell'))end=-14.45-travel[id]
      else{
        const i=id==='capA'?10:11
        end=cams[i].gate.position.y+.4
      }
      const [x,seat,z]=base
      sender.scale.y=Math.abs(end-seat)
      sender.position.set(x,(end+seat)/2,z)
    }
    limits.update(s,t,pushes)
  }
  return {root,parts,lines,cams,limits,update}
}
