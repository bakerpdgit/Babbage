// [CONCEIVED] Overhead shaft, paired cams, push-pull lines and face drive.
// Dimensions are installed millimetres. The observer looks along -Z.
import {buildPower} from './decoder-power.js'
import {buildDecoder} from './decoder.js'
import {buildLever} from './lever.js'
import * as T from 'three'
import {hardware} from './heads.js'
import {sheath} from './train.js'
import {cams,tracks,rollerRadius} from '../core/barrel-drive.js'
import {pitchAngle} from '../core/barrel.js'
import {slots} from './slots.js'

const pi=Math.PI
function disc(c){
  const s=new T.Shape(),hole=new T.Path()
  for(let i=0;i<720;i++){
    const a=pi+i*pi/360,r=c.radii[i]
    s[i?'lineTo':'moveTo'](r*Math.cos(a),r*Math.sin(a))
  }
  s.closePath()
  hole.absarc(0,0,1.5,0,2*pi,true)
  s.holes.push(hole)
  return new T.ExtrudeGeometry(s,{depth:2,bevelEnabled:false,curveSegments:40}).translate(0,0,-1)
}
export function buildBarrelDrive({iron,brass,steel,copper,rim,amber}){
  const {root,parts,block,rod,piece,collar}=hardware('Programme barrel transmission')
  root.userData.barrelDrive=true
  const box=(id,...args)=>block('frame',id,...args)
  const helix=new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:121},(_,i)=>
    new T.Vector3(Math.cos(i*pi/10),Math.sin(i*pi/10),8*i/120))),120,.105,6)
  helix.computeBoundingBox()
  const {min,max}=helix.boundingBox
  helix.translate(0,0,-min.z).scale(1,1,1/(max.z-min.z))
  function spring(id,name,x,y){
    const o=piece(id,name,helix,copper,x,y,0)
    o.userData.spring=true
    return o
  }
  function conduit(id,name,points,r=.55,bend=6){
    const o=piece(id,name,sheath(points,r,bend),id==='shaft'?steel:brass,0,0,0)
    o.userData.points=points
    return o
  }
  // Tangent to both shafts. The rear shaft ends at X = -66.
  conduit('shaft','Takeoff',[[-66,311,16],[-28,311,16],[-28,311,55],[-9,311,55]],1.5,16)
  const axle=rod('shaft','Camshaft',steel,79.5,311,55,1.5,105,0)
  for(const x of [31,108]){
    box('Tower '+x,iron,x,134,9,4,268,4)
    box('Cross tie '+x,iron,x,270,51.5,4,4,89)
    box('Standard '+x,iron,x,289,55,3,34,4)
    collar('shaft','Journal '+x,brass,x,311,55,5,1.5,3,0)
    box('Pedestal '+x,iron,x,287,94,3,30,3)
  }
  box('Rail',iron,69.5,303.5,104,80,3,24)
  // Compression springs keep both banks on their profiles. Each knife
  // has a six mm gap to the yoke unless a spacer is interposed.
  const knives=cams.map(c=>{
    const x=c.x,id=c.id,n=c.name
    const cam=piece(id,'Cam '+n,disc(c),c.late?copper:brass,x,311,55)
    cam.rotation.order='YXZ';cam.rotation.y=pi/2
    const tip=piece(id,'Knife '+n,new T.ConeGeometry(.7,3,12),steel,x,311,0)
    tip.rotation.x=-pi/2
    const flange=rod(id,'Seat '+n,brass,x,311,0,1.45,1,2)
    const stem=rod(id,'Follower '+n,steel,x,311,0,.55,14,2)
    const coil=spring(id,'Spring '+n,x,311)
    collar(id,'Guide '+n,brass,x,311,96,1.5,.55,2)
    box('Foot '+n,iron,x,307.25,96,1.5,4.5,2)
    const gate=block(id,'Spacer '+n,copper,x,311,0,1.8,2,6)
    // A sliding heel retains the spacer in a vertical slot on the yoke.
    const cheek=block(id,'Cheek '+n,iron,x+1.2,313,0,.6,6,2)
    return (d,i)=>{
      const h=d.lifts[i],out=d.yokes[id],insert=d.bank===Number(c.late)?d.select:0
      cam.rotation.z=d.angle
      tip.position.z=81.5+h
      flange.position.z=83.5+h
      stem.position.z=91+h
      coil.position.z=84+h;coil.scale.z=11-h
      gate.position.y=315-4*insert
      gate.position.z=101+out
      cheek.position.z=103+out
      gate.material=insert===1?amber:copper
    }
  })
  const senders=tracks.map(([id,x,,,,step])=>{
    const yoke=block(id,'Yoke '+id,brass,x,311,0,9,2,2)
    const pull=id==='comb'||id==='bolt'
    const high=step>1?317:311,z=pull?96:114
    const line=rod(id,'Input '+id,steel,x,high,0,.4,1,2)
    collar(id,'Ferrule '+id,brass,x,high,z,1.25,.4,2)
    box('Rail foot '+id,iron,x,(high+303.75)/2,z,1.4,high-306.25,2)
    if(step>1){
      const lift=stepLever(id,x,pull)
      return d=>{
        const u=d.outputs[id]
        yoke.position.z=105+d.yokes[id]
        const end=lift(d.yokes[id],u)
        line.position.z=(end+(pull?95:115))/2
        line.scale.y=Math.abs(end-(pull?95:115))
      }
    }
    return d=>{
      const u=d.outputs[id]
      yoke.position.z=105+u
      line.position.z=pull?99.5+u/2:110.5+u/2
      line.scale.y=pull?9+u:9-u
    }
  })
  // The crosshead pin works 3 mm above a fixed trunnion and the line pin
  // 9 mm above it. A captive slot keeps the ratio exact at any angle.
  function stepLever(id,x,pull){
    const part=(name,...args)=>block(id,name+' '+id,...args)
    const pin=(name,px,y,l)=>rod(id,name+' '+id,name==='Step pivot'?steel:rim,px,y,108,.3,l,0)
    const turn=slots((name,...args)=>block(id,name,...args),{brass,copper})('Step lever '+id,x,308,108,-.5,11,false,.3)
    part('Step post',iron,x+1,306.7,108,.6,3.4,1)
    pin('Step pivot',x+.2,308,1)
    const heel=part('Step heel',brass,x-.8,311,0,.6,.8,2.4)
    const input=pin('Step input',x-.1,311,.8)
    const cheek=part('Step cheek',brass,x+.8,317,0,.6,.9,2.4)
    const output=pin('Step output',x+.1,317,.8)
    const cap=part('Step cap',brass,x+.35,317,0,1.5,.9,.5)
    return (u,v)=>{
      turn(Math.atan2(u,3))
      heel.position.z=107.2+u
      input.position.z=108+u
      output.position.z=108+v
      cheek.position.z=(pull?107.1:108.9)+v
      cap.position.z=(pull?105.65:110.35)+v
      return (pull?105.4:110.6)+v
    }
  }
  // The outer casings end at the ferrules. Their exposed cores pull
  // the comb tongue and the underside of the bolt independently.
  const receivers=['comb','bolt'].map((id,i)=>{
    const x=tracks.find(t=>t[0]===id)[1],y=i?17.5:30,high=i?342:337,z=i?167:158
    const level=i?311:317
    conduit(id,'Line '+id,[[x,level,95],[x,level,88],[x,high,88],[x,high,z],[138,high,z],[138,y,z],[138,y,147]])
    box('Receiver foot '+id,iron,142,y,145,4,2,4)
    collar(id,'Bush '+id,brass,138,y,145,2,.55,4)
    const start=i?102:107
    const tab=i?block(id,'Bolt heel',brass,138,18,0,1.8,3,1.5):null
    const shank=rod(id,'Drawbar '+id,steel,138,y,0,.55,24,2)
    const cap=rod(id,'Button '+id,rim,138,y,0,1.6,1,2)
    const springWire=spring(id,'Return '+id,138,y)
    const core=rod(id,'Core '+id,steel,138,y,0,.55,1,2)
    return d=>{
      const a=start+d.outputs[id]
      if(tab)tab.position.z=a-.75
      shank.position.z=a+12
      cap.position.z=a+24.5
      core.scale.y=147-a-25
      core.position.z=(147+a+25)/2
      springWire.position.z=a+25;springWire.scale.z=143-a-25
    }
  })
  box('Receiver stand',iron,146,18,145,4,36,4)

  // The clutch line is a push-pull core terminating on a fork which
  // straddles the rim. Positive travel brings the disc onto the roller.
  conduit('clutch','Line clutch',[[94,311,115],[94,311,130],[115,311,130],[115,311,84],[121,311,84]],.55,4)
  collar('clutch','Socket clutch',brass,122,311,84,1.5,.5,2,0)
  box('Clutch post',iron,108,288.625,84,2,33.25,2)
  box('Clutch mounting',iron,115,306,84,16,1.5,2)
  box('Clutch web',iron,122,308.125,84,2,2.75,2)
  const push=rod('clutch','Core clutch',steel,0,311,84,.5,1,0)
  const plate=collar('clutch','Plate',brass,131,311,55,34,1.5,4,0)
  plate.rotation.order='YXZ'
  // Close the socket on the working side. Small ratios run directly
  // over the shaft centre. Inlaid divisions add no height to the face.
  const plug=rod('clutch','Face plug',brass,132.5,311,55,1.5,1,0)
  const canvas=document.createElement('canvas')
  canvas.width=canvas.height=512
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#fff';ctx.fillRect(0,0,512,512)
  ctx.translate(256,256)
  ctx.strokeStyle='#513014';ctx.lineWidth=2
  for(let i=0;i<64;i++){
    ctx.beginPath();ctx.moveTo(i===0?42:i%4?231:213,0);ctx.lineTo(247,0);ctx.stroke()
    ctx.rotate(pi/32)
  }
  for(const r of [209,249]){
    ctx.beginPath();ctx.arc(0,0,r,0,2*pi);ctx.stroke()
  }
  const material=brass.clone()
  material.map=new T.CanvasTexture(canvas)
  const {position,uv}=plate.geometry.attributes
  for(let i=0;i<position.count;i++)uv.setXY(i,.5+position.getX(i)/68,.5+position.getY(i)/68)
  plate.material=material
  const stripe=block('clutch','Plate witness',copper,0,0,0,.25,1,17)
  const bridge=block('clutch','Bridge',steel,0,311,91,8,3,2)
  const pads=[128,134].map(x=>block('clutch','Pad '+x,copper,x,311,86,2,3,8))
  // The keyed roller slides along the barrel spindle. Its narrow crown
  // defines the contact radius. Sliding clear of the face avoids scrub.
  const spindle=rod('shaft','Spindle',steel,138,263,55,1.5,174)
  const wheel=piece('fork','Roller',new T.LatheGeometry([
    [1.5,-1.7],[3.4,-1.7],[rollerRadius,0],[3.4,1.7],[1.5,1.7],[1.5,-1.7]
  ].map(a=>new T.Vector2(...a)),80),copper,138,311,55)
  const fingers=[-1,1].map(side=>block('fork','Tine '+side,brass,143,311,55,6.4,1,1.6))
  const slide=block('fork','Ratio slide',steel,147,0,55,1.6,82,1.6)
  // Slotted receiver and a two mm command stroke. The internal signed
  // lever ratio is constrained by the retained address difference.
  conduit('fork','Line fork',[[40,317,115],[40,317,126],[40,410,126],[155,410,126],[155,410,55],[155,366,55]])
  box('Upright',iron,161,270,55,4,176,4)
  for(const y of [266,348])collar('shaft','Thrust '+y,brass,138,y,55,4,1.5,4,1)
  box('Lower stay',iron,150.5,266,55,17,4,3)
  box('Upper stay',iron,149.5,348,46,26,4,3)
  box('Upper tie',iron,138,348,49.25,3,4,3.5)
  box('Upper post',iron,161,348,50.25,3,4,5.5)
  box('Guide web',iron,152.4,353.5,55,9.2,5,4)
  const power=buildPower({block,rod,piece,collar,conduit},{iron,brass,steel,copper,rim,amber})
  const decoder=buildDecoder({block,rod},{brass,copper,iron,rim,steel,amber})
  const lever=buildLever({block,rod},{brass,copper,iron,rim,steel,amber})
  for(const side of [-1,1])box('Slot '+side,brass,146.8,354,55+side*1.9,2,8,2.2)
  box('Slot cheek',iron,145.6,354,55,1.2,8,1.6)
  collar('fork','Socket fork',brass,155,365,55,1.5,.5,2,1)
  box('Socket stay',iron,160,365,55,7,2,2)
  box('Socket post',iron,161,361,55,3,6,3)
  const plunger=rod('fork','Core fork',steel,155,0,55,.5,1)
  const ram=block('fork','Command',rim,155,0,55,3,1,3)
  let frame,connections
  function update(f,inputs){
    frame=f
    connections=inputs
    const d=f.drive
    axle.rotation.y=d.angle
    knives.forEach((move,i)=>move(d,i))
    for(const move of [...senders,...receivers])move(d)
    const u=d.outputs.clutch
    plug.position.x=132.5+u
    plug.rotation.y=d.angle
    plate.position.x=131+u
    plate.rotation.z=d.angle
    stripe.position.set(128.875+u,311-13*Math.sin(d.angle),55+13*Math.cos(d.angle))
    stripe.rotation.x=d.angle
    bridge.position.x=131+u
    pads.forEach((pad,i)=>pad.position.x=128+i*6+u)
    push.position.x=125+u/2;push.scale.y=4+u
    spindle.rotation.y=wheel.rotation.y=-f.position*pitchAngle
    wheel.position.y=311+d.radius
    wheel.material=d.pressed?amber:copper
    fingers.forEach((o,i)=>o.position.y=wheel.position.y+(i?2.2:-2.2))
    slide.position.y=348+d.radius
    ram.scale.y=3
    ram.position.y=359.5-d.outputs.fork
    lever(d)
    decoder(f)
    power(f,inputs)
    plunger.scale.y=3+d.outputs.fork
    plunger.position.y=362.5-d.outputs.fork/2
  }
  return {root,parts,update,get frame(){return frame},get connections(){return connections}}
}
