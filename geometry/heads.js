// [CONCEIVED] A second, overhead camshaft takes a continuous 1:1 drive
// from the crank extension. Coordinates in mm in the installed machine.
import * as T from 'three'
import {angleOf,drumRadius,throwAt,profile,baseRadius} from '../core/heads.js'
import {banks,comb} from '../core/comparator.js'
import {lanes,detector} from '../core/counter.js'
import {sheath} from './train.js'

const pi=Math.PI
export const cams=[]
const register=(start,names)=>names.forEach((id,i)=>cams.push({id,x:start+4*i}))
register(-380,['index','scanHome'])
register(-315,['index','scanHome','read','read','beamLock','withdraw','centre'])
register(-200,['index','scanHome'])
register(-148,['index','scanHome'])
for(const x of [-359,-77])register(x,['index','park','touch','touch','trip','unlock','retract','countUnlock','countRetract','countPark'])

function annulus(radius,bore,depth){
  const shape=new T.Shape(),hole=new T.Path()
  shape.absarc(0,0,radius,0,2*pi,false)
  hole.absarc(0,0,bore,0,2*pi,true)
  shape.holes.push(hole)
  return new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:20}).translate(0,0,-depth/2)
}
// Discs have local +Z pointing along machine X. The contact ray points down.
export function cut(id,hand=-1){
  const shape=new T.Shape(),bore=new T.Path()
  for(let k=0;k<720;k++){
    const angle=hand*k*pi/360-pi/2,r=profile(id,k)
    shape[k?'lineTo':'moveTo'](r*Math.cos(angle),r*Math.sin(angle))
  }
  shape.closePath()
  bore.absarc(0,0,1.5,0,2*pi,true)
  shape.holes.push(bore)
  return new T.ExtrudeGeometry(shape,{depth:1.8,bevelEnabled:false,curveSegments:24}).translate(0,0,-.9)
}

export function hardware(name){
  const root=new T.Group(),parts=new Map(),box=new T.BoxGeometry(),cylinder=new T.CylinderGeometry(1,1,1,20)
  root.name=name
  function piece(group,id,geo,metal,x,y,z){
    const o=new T.Mesh(geo,metal)
    o.name=id;o.position.set(x,y,z)
    o.userData.group=group
    parts.set(id,o);root.add(o)
    return o
  }
  function block(group,id,metal,x,y,z,w,h,d){
    const o=piece(group,id,box,metal,x,y,z);o.scale.set(w,h,d)
    return o
  }
  function rod(group,id,metal,x,y,z,r,h,axis=1){
    const o=piece(group,id,cylinder,metal,x,y,z)
    o.scale.set(r,h,r)
    if(axis===0){o.rotation.order='ZYX';o.rotation.z=-pi/2}
    if(axis===2)o.rotation.x=pi/2
    o.userData.axis=axis
    return o
  }
  function collar(group,id,metal,x,y,z,r,bore,depth,axis=2){
    const o=piece(group,id,annulus(r,bore,depth),metal,x,y,z)
    o.userData.journal={axis,r,bore,depth}
    if(axis===0)o.rotation.y=pi/2
    if(axis===1)o.rotation.x=-pi/2
    return o
  }
  return {root,parts,piece,block,rod,collar}
}
export function buildHeads({brass,steel,rim,copper,iron,amber}){
  const {root,parts,piece,block,rod,collar}=hardware('Head transmission')
  root.userData.headDrive=true
  const path=[[24,-52,395],[24,-52,429],[24,311,429],[24,311,176],[-23,311,176]]
  const flexible=piece('drive','Head flexible shaft',sheath(path,1.5,18),steel,0,0,0)
  flexible.userData.points=path
  const shaft=rod('drive','Reader shaft',steel,-208,311,176,1.5,370,0)
  block('drive','Reduction case',iron,-208,286,176,370,12,8)
  block('drive','Cam bed trim',brass,-208,292.5,176,370,1,8)
  for(const x of [-391,-108,-26]){
    block('drive','Post '+x,iron,x,139,168,3,278,3)
    block('drive','Foot '+x,brass,x,279,173,4,2,13)
    block('drive','Web '+x,iron,x,300.5,176,3,15,4)
    collar('drive','Journal '+x,brass,x,311,176,3,1.5,3,0)
  }
  const wire=Array.from({length:81},(_,k)=>new T.Vector3(.72*Math.cos(k*pi/10),k/80,.72*Math.sin(k*pi/10)))
  const helix=new T.TubeGeometry(new T.CatmullRomCurve3(wire),80,.12,6)
  helix.computeBoundingBox()
  const {min,max}=helix.boundingBox
  helix.translate(0,-min.y,0).scale(1,1/(max.y-min.y),1)
  helix.computeBoundingBox()
  const blade=new T.Shape()
  blade.moveTo(-.38,0);blade.lineTo(0,1.6);blade.lineTo(.38,0);blade.closePath()
  const knife=new T.ExtrudeGeometry(blade,{depth:.8,bevelEnabled:false}).translate(0,0,-.4)
  const profiles=new Map()
  const followers=cams.map(({id,x},i)=>{
    if(!profiles.has(id))profiles.set(id,cut(id))
    const cam=piece('drive','Timing disc '+i,profiles.get(id),i<13?brass:copper,x,311,176)
    cam.rotation.order='YXZ'
    cam.rotation.y=pi/2
    const nose=piece('drive','Knife '+i,knife,rim,x,0,176)
    nose.rotation.y=pi/2 // narrow edge along the camshaft
    const stem=rod('drive','Tappet '+i,steel,x,0,176,.3,1)
    const seat=rod('drive','Seat '+i,brass,x,0,176,1,.5)
    const spring=piece('drive','Follower spring '+i,helix,steel,x,293,176)
    const metal=cam.material
    const axis=i<13?null:i<23?'J':'Q'
    return (phi,s,t)=>{
      const d=throwAt(id,phi),y=311-baseRadius-d-1.6
      const selected=axis?s.counter?.axis===axis&&(id.startsWith('count')?s.kind==='count':
        s.kind==='sense'&&(!['park','unlock','retract'].includes(id)||s.counter.divisor||s.counter.blocked)):
        t.beam&&(id!=='scanHome'||t.beam.drive.finished)
      cam.material=selected&&d>0?amber:metal
      cam.rotation.z=angleOf(phi)
      nose.position.y=y
      seat.position.y=y-.25
      stem.scale.y=spring.scale.y=y-.5-293
      stem.position.y=293+stem.scale.y/2
    }
  })
  // The main cord approaches each one-groove capstan on a vertical
  // tangent. A radial witness on the cheek shows the measured rotation.
  function winch(group,id,x,z,side,top){
    const cx=x+side*drumRadius,y=285
    const axle=rod(group,id+' spindle',steel,cx,y,(172+z)/2,.68,172-z+1.2,2)
    axle.position.z-=.6
    const wheel=collar(group,id+' drum',brass,cx,y,z,drumRadius-.12,.68,.9)
    const line=rod(group,id+' cord',steel,x,0,z,.12,1)
    // Cord centre on pitch radius. The free strand bears against the drum.
    const pin=rod(group,id+' mark',copper,0,0,z+.56,.48,.22,2)
    return (angle,low)=>{
      const a=-side*angle
      axle.rotation.y=a
      wheel.rotation.z=a
      pin.position.x=cx+3.8*Math.cos(a)
      pin.position.y=y+3.8*Math.sin(a)
      line.scale.y=y-low;line.position.y=(y+low)/2
    }
  }
  const shoes=banks.map(({x},i)=>{
    const id='Bank '+i,lane=x+3.8
    const drive=winch('scan',id,lane,137.4,1)
    const cheek=block('scan',id+' cheek',brass,lane,0,137.4,.8,1.5,.6)
    const forks=[-1,1].map(k=>block('scan',id+' fork '+k,rim,lane,0,139.6,.8,.4,5))
    return b=>{
      const drum=b?.drive.drums[i],y=drum?.y??comb.home
      cheek.position.y=y
      for(const [j,arm] of forks.entries())arm.position.y=y+(j?1:-1)*.95
      drive(drum?.rotation??0,y+1.15)
    }
  })
  // Independent overrun springs let the two bails stop on different lands.
  const presses=[[-326,268,145],[-302,264,151]].map(([x,y,z],i)=>{
    const id='Bail '+i
    block('scan',id+' stem',iron,x,(y+281)/2,174,2,279-y,2)
    block('scan',id+' bearing',brass,x,y,173,3,1,4)
    const bar=rod('scan',id+' plunger',steel,x,y,0,.3,1,2)
    const face=rod('scan',id+' cup',brass,x,y,0,1,.6,2)
    const spring=piece('scan',id+' spring',helix,copper,x,y,0)
    spring.rotation.x=pi/2
    const stop=rod('scan',id+' pad',rim,x,y,0,1,.6,2)
    const nose=rod('scan',id+' nose',steel,x,y,0,.3,2,2)
    return b=>{
      const d=b?.press??0,out=(i?b?.right:b?.left)??0
      const push=z+8-d,contact=z-out
      bar.scale.y=171-push-.6;bar.position.z=(171+push+.6)/2
      face.position.z=push+.3
      nose.position.z=contact+1
      stop.position.z=contact+2.3
      spring.position.z=contact+2.6
      spring.scale.y=push-contact-2.6
    }
  })
  // Sliding clamp shoe and vertical withdrawal slide engage their moving
  // mates across the full longitudinal stroke of the balance.
  block('scan','Clamp roof',iron,-291.35,284,161.5,1.8,2,21)
  const ram=rod('scan','Clamp ram',steel,-291.35,0,152,.34,1)
  const shoe=block('scan','Clamp shoe',brass,-291.35,0,149,.65,.6,7)
  block('scan','Pin roof',iron,-302,284,164.5,2,2,15)
  const pinDrive=rod('scan','Pin ram',steel,-302,0,158,.34,1)
  const catchBar=block('scan','Pin fork',rim,-302,0,156.5,1,.5,5)
  const lug=block('scan','Pin lug',copper,-302,0,0,.8,.5,7.4)
  const guide=collar('scan','Pin guide',brass,-302,272.75,150,1,.6,1.5,1)
  function beam(b){
    const y=278.1-(b?.clamp??0)
    shoe.position.y=y+.3
    ram.position.y=(y+.6+283)/2;ram.scale.y=283-y-.6
    const z=150-(b?.right??0),h=271.5-3*(b?.pin??0)
    guide.position.z=z
    lug.position.set(-302,h,z+4.3)
    catchBar.position.y=h+.5
    pinDrive.position.y=(h+.75+283)/2;pinDrive.scale.y=283-h-.75
  }
  const counters=['J','Q'].map((id,i)=>{
    const side=i?-1:1,x=i?-84:-308,port=i?-42:-348.5
    const cord=i?-52.9:-333.5
    const win=winch(id,id,cord,65.12,-side)
    const lip=block(id,id+' anchor',brass,cord,0,64.75,1,.65,1.5)
    // A sliding sleeve takes motion from a long keyed shaft at every
    // height. The head contains a pair of spring-buffered tape reels.
    const axle=rod(id,id+' input',steel,port,285,118,.6,108,2)
    block(id,id+' angle box',brass,port,285,62.8,2,2,2.4)
    const spline=rod(id,id+' spline',steel,port,142,62.8,.55,284)
    collar(id,id+' bush',brass,port,1,62.8,1.4,.55,2,1)
    const hub=collar(id,id+' sleeve',copper,port,0,62.8,1.6,.55,4,1)
    const cap=block(id,id+' plate',iron,port+side*1.9,0,62.8,.6,4,3.2)
    const edge=x-side*34
    const bridge=block(id,id+' bridge',brass,(edge+port+side*1.6)/2,0,62.8,Math.abs(edge-port)-1.6,1,2)
    const elbow=block(id,id+' elbow',brass,port+side*1.9,0,62.8,.6,.75,2)
    const end=x-side*28
    const latch=block(id,id+' locking bar',copper,(end+port+side*2.2)/2,0,64,Math.abs(end-port)-2.2,.25,.3)
    const tapes=lanes(id).map((l,k)=>block(id,id+' tape '+k,rim,0,0,54+l.z,1,.3,.36))
    return (s,t,phi)=>{
      const f=s.counter?.axis===id?t.counter:null,y=f?.y??detector.home
      const a=f?.drive.drum.rotation??0
      axle.rotation.y=angleOf(phi);spline.rotation.y=angleOf(phi)
      hub.rotation.z=angleOf(phi)
      hub.position.y=cap.position.y=y
      elbow.position.y=y+2+.375
      bridge.position.y=y+3.25
      lip.position.y=y+2.775
      win(a,y+3.1)
      latch.position.y=y+1.75-.4*(f?.clamp??0)
      for(const [k,bar] of tapes.entries()){
        const reach=x+side*(-37+(f?.travel[k]??0))
        const base=port+side*2.2
        bar.position.set((reach+base)/2,y,bar.position.z)
        bar.scale.x=side*(reach-base)
      }
    }
  })
  function update(s,t,view){
    const all=view==='engine'||view==='headDrive'
    root.visible=all||['routing','rearDrive','compare','beam','feeler','counter','countWheel'].includes(view)
    if(!root.visible)return
    for(const o of parts.values()){
      const g=o.userData.group
      o.visible=all||g==='drive'||view!=='routing'&&view!=='rearDrive'&&(view==='counter'||view==='countWheel'?g==='J'||g==='Q':g==='scan')
    }
    shaft.rotation.y=angleOf(t.phi)
    for(const move of followers)move(t.phi,s,t)
    for(const move of shoes)move(t.beam)
    for(const move of presses)move(t.beam)
    beam(t.beam)
    for(const move of counters)move(s,t,t.phi)
  }
  return {root,parts,update}
}
