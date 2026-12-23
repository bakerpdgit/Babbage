// [CONCEIVED] Manual barring and the rear probe shaft, in installed mm.
import * as T from 'three'
import {hardware,cut} from './heads.js'
import {sheath} from './train.js'
import {catchFrame} from '../core/limits.js'
import {crankAngle} from '../core/steam.js'
import {stations,tracks,rearLift} from '../core/rear.js'
import {retained} from '../core/finish.js'

const pi=Math.PI
export function buildRear({brass,steel,iron,copper,amber,rim}){
  const {root,parts,piece,block,collar,rod}=hardware('Rear drive and barring gear')
  root.userData.rearDrive=true
  const wire=Array.from({length:81},(_,k)=>new T.Vector3(.72*Math.cos(k*pi/10),k/80,.72*Math.sin(k*pi/10)))
  const helix=new T.TubeGeometry(new T.CatmullRomCurve3(wire),80,.12,6)
  helix.computeBoundingBox()
  const {min,max}=helix.boundingBox
  helix.translate(0,-min.y,0).scale(1,1/(max.y-min.y),1)
  helix.computeBoundingBox()
  function spring(id,name,x,y,z,r,axis=1){
    const o=piece(id,name,helix,copper,x,y,z)
    o.scale.x=o.scale.z=r
    if(axis===0)o.rotation.z=-pi/2
    if(axis===2)o.rotation.x=pi/2
    o.userData.coil=axis
    return o
  }
  // Knurled hand rim on the last free length of the common crank.
  const wheel=collar('trip','Barring rim',brass,24,-52,393.7,11,3,1.6)
  const studs=Array.from({length:12},(_,i)=>rod('trip','Grip '+i,i?copper:rim,0,0,394.75,i?.65:1,.5,2))
  const stem=rod('trip','Release rod',steel,166,0,258.35,.2,5.9)
  const blade=block('trip','Trip pin',copper,166,0,258.35,.7,.4,.7)
  const foot=rod('trip','Pin seat',brass,166,0,258.35,.92,.3)
  const knob=rod('trip','Rearm knob',rim,166,0,258.35,1.65,.8)
  const coil=spring('trip','Release spring',166,0,258.35,.85)
  collar('trip','Release bush',brass,166,-7,258.35,1,.2,1,1)
  for(const side of [-1,1]){
    block('trip','Release post '+side,iron,166+side*1.9,-8.75,258.35,.8,4.5,1.3)
    block('trip','Release ear '+side,brass,166+side*1.25,-7,258.35,.5,1,1)
  }
  function trip(m,t){
    const a=crankAngle(t.phi),y=-11.4+(catchFrame(m.stroke,t.phi,t)?.pin??.2)
    wheel.rotation.z=a
    for(const [i,p] of studs.entries()){
      p.position.x=24+9*Math.cos(a+i*pi/6)
      p.position.y=-52+9*Math.sin(a+i*pi/6)
    }
    blade.position.y=y+.2
    foot.position.y=y+.55
    stem.position.y=y+.7+2.95
    knob.position.y=y+7
    coil.position.y=y+.7
    coil.scale.y=-7.5-coil.position.y
    knob.material=m.steam.tripped?amber:rim
  }

  // U-turn at the end of the head shaft reverses the world X sense.
  const path=[[-393,311,176],[-419,311,176],[-419,311,16],[-390,311,16]]
  piece('drive','Rear flexible shaft',sheath(path,1.5,16),steel,0,0,0).userData.points=path
  const shaft=rod('drive','Rear shaft',steel,-228,311,16,1.5,324,0)
  block('drive','Rear bed',iron,-228,291.5,16,324,3,6)
  for(const x of [-386,-225,-69]){
    block('drive','Rear pillar '+x,iron,x,145,16,2,290,2)
    block('drive','Rear web '+x,brass,x,300.5,16,3,15,3)
    collar('drive','Rear journal '+x,brass,x,311,16,3,1.5,3,0)
  }
  const triangle=new T.Shape()
  triangle.moveTo(-.35,0);triangle.lineTo(0,1.6);triangle.lineTo(.35,0);triangle.closePath()
  const knife=new T.ExtrudeGeometry(triangle,{depth:.8,bevelEnabled:false}).translate(0,0,-.4)
  const profiles=tracks.map(key=>cut(key,1))
  function bank({id,x:probe,y,port}){
    const x=port??probe
    const cams=tracks.map((key,i)=>{
      const lane=x-6+i*4,name=id+' '+key
      const disc=piece(id,'Rear cam '+name,profiles[i],brass,lane,311,16)
      disc.rotation.order='YXZ';disc.rotation.y=pi/2
      disc.userData.journal={axis:0,r:10.5,bore:1.5}
      const tip=piece(id,'Rear knife '+name,knife,rim,lane,0,16)
      tip.rotation.y=pi/2
      const head=rod(id,'Rear cap '+name,steel,lane,0,16,1,.5)
      const tappet=rod(id,'Rear follower '+name,steel,lane,0,16,.28,1)
      const springBody=spring(id,'Rear spring '+name,lane,293,16,1)
      return (phi,live,release)=>{
        const d=rearLift(key,phi),base=299.9-d
        disc.rotation.z=crankAngle(phi)
        disc.material=d&&(i<2?live:release)?amber:i<2?brass:copper
        tip.position.y=base+.5
        head.position.y=base+.25
        tappet.scale.y=springBody.scale.y=base-293
        tappet.position.y=(base+293)/2
      }
    })
    const push=rod(id,id+' push rod',steel,x,0,16,.35,1)
    collar(id,id+' guide',brass,x,y+.75,16,.65,.35,1.5,1)
    const make=id==='A'?zero:rear
    const apply=make(id,x,y)
    return (s,t)=>{
      const live=id==='A'?s.kind==='zero':id==='I'||id==='J'?s.kind==='signs':s.reading?.which===id
      const f=live?t.test:id==='I'||id==='J'?retained(s,t.phi,true):s.rounding?.which===id?retained(s,t.phi,false):null
      for(const cam of cams)cam(t.phi,live,f?.drive.release)
      const low=y+1.5-(live?f.drive.input:0)
      push.scale.y=290-low;push.position.y=(290+low)/2
      apply(f,live)
    }
  }
  function rear(id,x,y){
    const k=id==='J'?1:0
    const port=id==='P'?-194:x
    block(id,id+' elbow',brass,(x+port)/2,y-1,17,port-x+2,2,4)
    // Guided overrun spring in series with the plunger. The case takes
    // the tail of the input and the moving cup seats the output tip.
    const ram=rod(id,id+' ram',steel,port,y,0,.24,1,2)
    const cup=rod(id,id+' cup',brass,port,y,0,.42,.3,2)
    const buffer=spring(id,id+' buffer',port,y,0,.38,2)
    const nose=rod(id,id+' point',rim,port,y,0,.24,.4,2)
    block(id,id+' lock case',iron,x,288,21.5,1.6,4,6)
    const vertical=rod(id,id+' clamp rod',steel,x,0,24,.24,1)
    const tongue=block(id,id+' clamp tongue',brass,port,0,25,.5,.4,3)
    const tie=port!==x?block(id,id+' clamp tie',brass,(port+x)/2-.25,0,24,port-x,.4,.5):null
    return (f,live)=>{
      const z=20+(live?f.travel:0),end=25.6+(live?f.tips[k]:0)
      ram.scale.y=z-19;ram.position.z=(19+z)/2
      cup.position.z=z+.15
      buffer.position.z=z+.3;buffer.scale.y=end-.4-z-.3
      nose.position.z=end-.2
      const top=y+1.55-.25*(f?.lock??0)
      tongue.position.y=top
      if(tie)tie.position.y=top
      vertical.scale.y=286-top-.2;vertical.position.y=(286+top+.2)/2
    }
  }
  function zero(id,x,y){
    // A travelling vertical bar feeds sixteen independent spring fingers.
    block(id,'Zero elbow',brass,x,y-1,17,2,2,4)
    block(id,'Zero bridge',iron,x-3,y-1,43,1.4,1.4,48)
    block(id,'Zero box',brass,x-3,y-1,68,2,2,2)
    block(id,'Zero connection',iron,x-2.35,y-1,18,2.7,1,1)
    const draw=rod(id,'Zero draw',steel,0,y-1,68,.32,1,0)
    const spine=block(id,'Zero spine',iron,0,147.5,68,.8,254,1)
    block(id,'Brake bridge',iron,-280,286.75,16,17,6.5,2)
    block(id,'Brake return',brass,-272,284.5,41,1,2,48)
    const clamp=rod(id,'Brake rod',steel,-272,0,64.7,.27,1)
    const rows=Array.from({length:16},(_,i)=>{
      const h=22.8+16*i,key='Zero '+i+' '
      const arm=block(id,key+'arm',brass,0,h,65.4,.8,.6,4.2)
      const coil=spring(id,key+'spring',0,h,63.75,.42,0)
      const tip=rod(id,key+'nose',rim,0,h,63.75,.24,.4,0)
      const slide=block(id,key+'slide',copper,0,h+.55,63.75,2,.6,.5)
      const plate=block(id,key+'brake',steel,-278.5,0,63.75,15,.3,.6)
      const tab=block(id,key+'tab',brass,-272,0,64.24,.5,.3,.38)
      return (d,f)=>{
        const end=-287+(f?.tips[i]??0)
        arm.position.x=d
        coil.position.x=d+.4;coil.scale.y=end-.4-d-.4
        tip.position.x=end-.2
        slide.position.x=-285+(f?.slides[i]??0)
        plate.position.y=tab.position.y=h+1.25-.25*(f?.lock??0)
      }
    })
    return (f,live)=>{
      const d=-291+(live?f.travel:0)
      spine.position.x=d
      draw.scale.y=d-.4+294;draw.position.x=-294+draw.scale.y/2
      const end=21-.25*(f?.lock??0)
      clamp.scale.y=283.5-end;clamp.position.y=(283.5+end)/2
      for(const row of rows)row(d,live?f:null)
    }
  }
  const drives=stations.map(bank)
  function update(m,t,view){
    root.visible=['barrelCams','faceDrive','engine','steam','shaft','camTrain','tripValve','barring','signs','guard','resultSign','rearDrive','differential','outputDrive','finishStops'].includes(view)
    if(!root.visible)return
    for(const o of parts.values()){
      const id=o.userData.group
      if(view==='tripValve'&&['Release post 1','Release ear 1'].includes(o.name)){o.visible=false;continue}
      o.visible=view==='engine'||(id==='trip'?['steam','shaft','camTrain','tripValve','barring'].includes(view):
        view==='rearDrive'||['barrelCams','faceDrive','outputDrive','finishStops'].includes(view)&&id==='drive'||['signs','differential','guard','resultSign'].includes(view)&&(id==='drive'||
        (['signs','differential'].includes(view)?id==='I'||id==='J':view==='guard'?id===(m.stroke.reading?.which??'P'):id==='A')))
    }
    trip(m,t)
    shaft.rotation.y=crankAngle(t.phi)
    for(const apply of drives)apply(m.stroke,t)
  }
  return {root,parts,update}
}
