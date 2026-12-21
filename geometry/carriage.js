import * as T from 'three'
import { gearGeometry, rackGeometry, sectorGeometry } from './gears.js'
import { layout as L } from '../core/bench.js'
import { cageBodies } from '../core/assembly.js'
import { tooth } from '../core/kinematics.js'
import { camshaft,springMaker } from './camshaft.js'

// [CONCEIVED] Machined model of a paired transfer and carry stack, in mm.
const pi=Math.PI
function finish(color,metalness=.76,roughness=.31){
  return new T.MeshStandardMaterial({color,metalness,roughness})
}
export function engraving(text,width=1024,height=128,ivory=false){
  const canvas=document.createElement('canvas')
  canvas.width=width; canvas.height=height
  const ctx=canvas.getContext('2d')
  ctx.fillStyle=ivory?'#f1dfb4':'#b88848'
  ctx.fillRect(0,0,width,height)
  ctx.fillStyle=ivory?'#241709':'#201505'
  ctx.textBaseline='middle';ctx.textAlign='center'
  if(ivory==='sign'){
    ctx.font='bold '+height*.87+'px Georgia'
    for(const i of [0,1,2])ctx.fillText(i===1?'−':'+',width*i/2,height*.52)
  }else if(ivory){
    for(let i=0;i<10;i++){
      const x=width*i/10
      ctx.font='bold '+height*.84+'px Georgia'
      ctx.fillText((10-i)%10,x,height*.52)
      if(!i) ctx.fillText('0',width,height*.52)
      ctx.fillRect(x+width/20,height*.25,3,height*.5)
    }
  }else{
    ctx.lineWidth=4;ctx.strokeStyle='#56370f'
    ctx.strokeRect(7,7,width-14,height-14)
    ctx.font='bold '+height*.54+'px Georgia'
    ctx.fillText(text,width/2,height*.52,width*.9)
  }
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.anisotropy=8
  return new T.MeshStandardMaterial({map,metalness:ivory?.14:.53,roughness:.39})
}
export function buildCarriage(makeLabel=engraving){
  const root=new T.Group()
  const brass=finish(0xc18e43), edge=finish(0xe7b660,.76,.25), aged=finish(0x97612c)
  const iron=finish(0x263839,.65,.35),black=finish(0x141e20,.52,.34),copper=finish(0xb45b30)
  const steel=finish(0x91a3a5,.84,.26), walnut=finish(0x4d271a,.07,.4)
  const bone=makeLabel('',2048,192,true)
  const lit=finish(0xffa932,.5,.2)
  lit.emissive.set(0xff7611);lit.emissiveIntensity=.62
  const gear=gearGeometry({depth:1.48}),rack=rackGeometry({teeth:13})
  const carryRing=gearGeometry({depth:1.4}),quad=sectorGeometry({depth:.68})
  const cube=new T.BoxGeometry(), cylinder=new T.CylinderGeometry(1,1,1,40)
  const boltShape=new T.CylinderGeometry(1,1,1,6)
  const group=(p,x=0,y=0,z=0)=>{const g=new T.Group();p.add(g);g.position.set(x,y,z);return g}
  function part(p,shape,mat,x=0,y=0,z=0){
    const o=new T.Mesh(shape,mat)
    p.add(o);o.position.set(x,y,z);return o
  }
  function box(p,mat,x,y,z,w,h,d){
    const o=part(p,cube,mat,x,y,z);o.scale.set(w,h,d);return o
  }
  function cyl(p,mat,x,y,z,r,h,shape=cylinder){
    const o=part(p,shape,mat,x,y,z);o.scale.set(r,h,r);return o
  }
  const ringCache=new Map()
  function sleeve(p,mat,x,y,z,r,h,bore=L.bore){
    const key=[r,h,bore].join('/')
    if(!ringCache.has(key)){
      const face=new T.Shape(),hole=new T.Path()
      face.absarc(0,0,r,0,2*pi,false);hole.absarc(0,0,bore,0,2*pi,true)
      face.holes.push(hole)
      const g=new T.ExtrudeGeometry(face,{depth:h,bevelEnabled:false,curveSegments:24})
      g.translate(0,0,-h/2).rotateX(-pi/2)
      g.userData.journal={r,h,bore}
      ringCache.set(key,g)
    }
    return part(p,ringCache.get(key),mat,x,y,z)
  }
  function bolt(p,x,y,z,r=1.25){
    cyl(p,aged,x,y,z,r*1.25,.5)
    cyl(p,edge,x,y+.62,z,r,1,boltShape)
    box(p,black,x,y+1.13,z,1.37*r,.06,.24).rotation.y=(x+z)%pi
  }
  function post(parent,x,z,height=147){
    cyl(parent,brass,x,height/2,z,1.85,height)
    for(const [y,r,d,m] of [[3,4.4,6,iron],[7,3.3,2,aged],[8.3,2.7,1,edge],
        [height-4,2.5,2,aged],[height-1,3.3,3,edge],[height+1.75,2.5,2.6,brass],[height+3,3.3,2,aged]]){
      cyl(parent,m,x,y,z,r,d)
    }
    bolt(parent,x,height+4,z,2)
  }
  // The crank pin is fixed to the wheel. Its bearing slides vertically
  // between the cheeks of the yoke. The crosshead takes up the end dwell.
  for(const [w,y,d,h,m] of [[246,-15,129,3,black],[244,-13,127,1,aged],
      [242,-9,125,7,walnut],[240,-5,123,1,edge],[237,-3,120,3,iron],[233,-.75,117,1.5,black]])
    box(root,m,-12,y,21,w,h,d)
  for(const x of [-120,96])for(const z of [-30,72]){
    cyl(root,iron,x,-17,z,6,5);cyl(root,aged,x,-19.2,z,5,1)
    bolt(root,x,0,z,1.9)
  }
  box(root,makeLabel('B A B B A G E   •   Nº  01'),-12,-9,83.8,66,6.5,.8)
  for(const x of [-47,23]) cyl(root,brass,x,-9,83.7,1.1,1).rotation.x=pi/2
  const drive=group(root,L.crankX,L.crankY,50)
  drive.name='shaft'
  drive.userData.motion='shaft'
  for(const [radius,tube,mat,z] of [[38,3.25,iron,0],[38,1.35,edge,2.45],[35,1,aged,1],[7,1.1,edge,3]])
    part(drive,new T.TorusGeometry(radius,tube,12,96),mat,0,0,z)
  for(let i=0;i<8;i++){
    const arm=group(drive);arm.rotation.z=i*pi/4
    box(arm,brass,0,21,0,3.7,30,3)
    box(arm,edge,0,21,1.6,1,30,.42)
    cyl(arm,aged,0,34,0,2.8,3)
    cyl(arm,edge,0,38,3.7,1.05,1.6).rotation.x=pi/2
  }
  for(const [r,d,z,m] of [[7,8,0,brass],[4,10,1,aged],[3,12,2,edge],[2.4,25,-9,steel]])
    cyl(drive,m,0,0,z,r,d).rotation.x=pi/2
  cyl(drive,brass,L.crank,0,6,2,11).rotation.x=pi/2
  cyl(drive,walnut,L.crank,0,14,2.65,11).rotation.x=pi/2
  box(root,iron,L.crankX,32,39,9,64,6)
  box(root,aged,L.crankX,2,39,18,4,9)
  sleeve(root,iron,L.crankX,L.crankY,39,6.5,7,2.6).rotation.x=pi/2
  sleeve(root,brass,L.crankX,L.crankY,43,5,1,2.6).rotation.x=pi/2
  box(drive,copper,L.crank/2,0,-19,L.crank+4,6,3).name='crank'
  cyl(drive,steel,L.crank,0,-23,2,8).rotation.x=pi/2
  const yoke=group(root,0,L.crankY,25.5)
  yoke.name='yoke'
  yoke.userData.motion='yoke'
  for(const side of [-1,1]){
    box(yoke,brass,side*3.1,0,0,2.2,122,4)
    box(yoke,aged,0,side*60,0,9,5,4)
    box(root,steel,-73,L.crankY+side*63.25,25.5,92,1.5,4)
  }
  const draw=group(root,0,0,20.5)
  draw.name='drawbar'
  draw.userData.motion='drawbar'
  box(draw,iron,-3.5,67,0,4,117,4)
  for(const y of [12,122])box(draw,copper,-2,y,2.5,11,4,1)
  for(const x of [-119,-28])post(root,x,25.5,133)
  // A bolt-on reversing pair is fitted at the input to the accumulator
  // for borrowing. The receiver and its carriage move back one pitch diameter.
  const receiver=group(root),reverser=group(root)
  const u=L.x
  for(const [parent,x,z] of [[root,-u,L.rearZ],[receiver,u,L.frontZ],[reverser,u,L.frontZ]]){
    cyl(parent,steel,x,72,z,L.shaft,144)
    cyl(parent,iron,x,2,z,12.2,4)
    cyl(parent,aged,x,5,z,9.5,2)
    if(parent===reverser){
      box(parent,iron,x,145,z+10,7,3,20)
      bolt(parent,x,146.5,z,2);continue
    }
    const offset=parent===receiver?21:-14
    for(const dx of [-16,16])post(parent,x+dx,z+offset)
    box(parent,iron,x,147,z+offset,39,4,8)
    box(parent,brass,x,149.2,z+offset,39,.6,8)
    box(parent,iron,x,145,z+offset/2,8,3,Math.abs(offset))
    for(const [y,r,d,m] of [[143.5,7,3,aged],[145.5,8,1,edge],[147.25,6,2.5,brass],[150,4,3,edge],[152,2,2,iron]])
      cyl(parent,m,x,y,z,r,d)
  }
  // Common lift and sector bail. Guided rods are in a different plane from
  // the sectors. Each interposing slug fills exactly 4 mm of vertical break.
  const wz=L.frontZ+L.wireZ,wx=u+L.wireX
  const bail=group(receiver,L.bailX,0,L.frontZ)
  bail.name='bail'
  bail.userData.motion='bail'
  cyl(bail,steel,0,74,0,1.4,148)
  const lift=group(receiver,L.liftX,0,wz)
  lift.name='lift'
  lift.userData.motion='lift'
  cyl(lift,copper,0,75,0,2,148)
  for(const y of [4,146]){
    for(const [x,z,r] of [[L.bailX,L.frontZ,1.6],[L.liftX,wz,2.2]]){
      sleeve(receiver,aged,x,y,z,3.8,3,r)
      box(receiver,iron,(x+3.4+78)/2,y,z,78-x-3.4,2,3)
    }
    box(receiver,iron,78,y,L.frontZ+8,3,2,16)
  }
  post(receiver,78,L.frontZ,147)
  // The two equal crank arms turn a sliding link on each tier.
  const jamStop=box(root,copper,0,0,0,2,1,2)
  jamStop.name='stop'
  const drawables=[], cages=[]
  const coil=springMaker(part,steel)
  const driveCams=camshaft({root,group,part,box,cyl,sleeve,bolt,coil,brass,steel,iron,copper,edge,aged})
  function register(body,i){
    const obj=group(root)
    obj.name=body.id
    const {name,r,h,bore,w,d}=body
    const owner={
      rearRack:'rack',frontRack:'rack',tail:'rack',lug:'rack',
      fork:'drawbar',hookGuide:'drawbar',hookKeeper:'drawbar',hookFoot:'drawbar',
      hook:'dog',hookArm:'dog',hookSlide:'dog',dropRod:'dog',
      zeroPin:'source',tripPin:'sleeve',ring:'sleeve',trunnion:'sector',crankPin:'sector',
      bridgeTongue:'bridge',bridgeGuide:'frame',guideFoot:'frame',ledge:'frame',springSeat:'frame',
      toeSlide:'lift',shoe:'wire',stem:'key',jaw:'carrier',socket:'carrier',
      comb:'selectorRod',striker:'selectorRod',combArm:'selectorRod',bailPin:'bail',
      dropHeel:'dropRail',dropStem:'dropRail',crankFoot:'plunger',pickup:'plunger',
      warningLink:'warningRod',warningFork:'warningRod',warningRight:'warningRod',warningLeft:'warningRod',stopRod:'stop',
      probeFork:'probeLink',slideFinger:'slideBar',bridgeFront:'slideBar',bridgeRear:'slideBar',bridgeYoke:'slideBar',
      sourceFork:'inputFork',sleeveFork:'outputFork'
    }[name]??name
    obj.userData.motion=['frame','bail','lift','drawbar','selectorRod','inputFork','outputFork'].includes(owner)?owner:owner+'.'+i
    let split=null
    if(['rear','front','idler','sector'].includes(name)){
      const shape=name==='sector'?quad:gear
      split=[-1,1].map(side=>part(obj,shape,side<0?aged:brass,0,side*(name==='sector'?.36:.76),0))
    }else if(name==='source'||name==='sleeve'){
      // Open-ended numeral surface over a bored hub with separate collars.
      part(obj,new T.CylinderGeometry(10.35,10.35,7,64,1,true),bone)
      sleeve(obj,aged,0,0,0,8,10)
      sleeve(obj,copper,0,-5.8,0,5,1.6)
      if(name==='sleeve')sleeve(obj,aged,0,5.075,0,6,.15)
      for(const side of [-1,1]){
        sleeve(obj,edge,0,side*3.87,0,10.85,.74)
        sleeve(obj,aged,0,side*4.62,0,9.75,.76)
      }
      // The two pins are separate registered solids on the flange below.
    }else if(name==='ring')part(obj,carryRing,aged)
    else if(name==='rearRack'||name==='frontRack'){
      const strip=part(obj,rack,name==='rearRack'?aged:brass)
      strip.position.z=name==='rearRack'?-1.25:1.25
      if(name==='frontRack')strip.rotation.y=pi
    }else if(name==='return'){
      coil(obj,.77,7,.135)
    }else if(['tripPin','zeroPin','probe','pawl','stop'].includes(name)){
      cyl(obj,name.endsWith('Pin')?copper:steel,0,0,0,r,h)
      cyl(obj,edge,0,h/2,0,.25,.22)
    }else if(bore)sleeve(obj,copper,0,0,0,r,h,5.04)
    else if(r)cyl(obj,name==='bridge'?edge:steel,0,0,0,r,h)
    else if(name==='link'){
      box(obj,brass,0,0,0,w,h,d)
      box(obj,copper,0,0,0,6,h+.4,d+.35)
    }
    else if(name==='shoe'||name==='toe')box(obj,brass,0,0,0,w,h,d)
    else if(name==='hookGuide'||name==='hookKeeper'||name==='hookFoot'){
      box(obj,name==='hookFoot'?brass:name==='hookGuide'?iron:aged,0,0,0,w,h,d)
    }else if(name==='bridgeGuide'||name==='guideFoot'){
      box(obj,iron,0,0,0,w,h,d)
      if(name==='bridgeGuide')for(const side of [-1,1])box(obj,brass,-.8,side*(h/2+.08),0,1.2,.16,d)
    }else box(obj,name.startsWith('hook')||name==='key'?copper:['fork','ledge','springSeat'].includes(name)?iron:aged,0,0,0,w,h,d)
    drawables.push({obj,i,name,split})
  }

  for(let i=0;i<6;i++){
    const y=L.base+i*L.spacing
    const selector=group(receiver,u+25,y+16.7,L.frontZ)
    box(selector,brass,0,0,-L.arm/2,2.2,1,L.arm+2)
    box(bail,aged,0,y+16.7,-L.arm/2,2.2,1,L.arm+2)
    const lever=cyl(receiver,copper,u+25,y+13.1,L.frontZ,1,1)
    lever.name='latch.'+i
    box(receiver,iron,46,y+8.6,L.frontZ+7,8.4,.8,1.4)
    box(receiver,iron,42,y+8.6,L.frontZ+14,1.4,1,14)
    box(receiver,iron,38.65,y+10,L.frontZ+7,1.1,2,1.4)
    box(receiver,iron,40.5,y+8.6,L.frontZ+7,4.6,.8,1.4)
    // Warning slide and toe are tied by a short-arm / long-arm rocker.
    // The rocker runs underneath both slides. Its vertical pins travel
    // in perpendicular slots, absorbing the cosine component of the arc.
    const rocker=group(receiver,52.75,y+2.12,L.frontZ+1.5)
    box(rocker,brass,0,0,.67,.6,.4,1.34)
    box(rocker,brass,3,0,0,6,.4,.6)
    cyl(rocker,copper,0,0,0,.68,.48)
    cyl(rocker,copper,6,.51,0,.24,1.02)
    cyl(rocker,copper,0,.51,1.34,.25,1.02)
    // The bearing stays on the frame even when the toe is off the shoe.
    box(receiver,steel,50.375,y+1.7,L.frontZ+1.5,5.75,.36,1.2)
    cyl(receiver,steel,48,y+5.15,L.frontZ+1.5,.52,6.9)
    box(receiver,iron,47.35,y+8.6,L.frontZ+1.5,11.5,.9,1.2)
    box(receiver,iron,42,y+8.6,L.frontZ+4.25,1,.9,5.5)
    box(receiver,iron,48,y+8.6,L.frontZ+.75,1,.9,1.5)
    box(receiver,iron,48,y+6.95,L.frontZ,.5,3.1,.9)
    const fork=group(receiver,58.75,y+2.8,L.frontZ+1.5)
    for(const side of [-1,1])box(fork,edge,-.4,0,side*.4,1.8,.6,.32)
    box(fork,aged,.66,0,0,.32,.6,1.12)
    // Spring and catch sit on the same slide as the release cam's comb.
    const spring=coil(receiver,.68,6,.09)
    spring.position.set(44,y+4.58,L.frontZ)
    const seat=cyl(receiver,aged,44,y+4.58,L.frontZ,1,.35)
    seat.rotation.z=Math.PI/2
    sleeve(receiver,iron,48,y+4.58,L.frontZ,1.1,.5,.5).rotation.z=Math.PI/2
    const sear=group(receiver,57,y+7.25,L.frontZ+23)
    box(sear,aged,-6.9,0,0,11.81,.65,.65)
    // The release follower travels 1.5 mm within the catch's fork.
    for(const side of [-1,1])box(sear,brass,.65,0,side*.8,3.3,.65,.4)
    for(const end of [-.8,2.3])box(sear,brass,end,0,0,.4,.65,1.6)
    box(sear,aged,-12.805,0,-11.35,.65,.65,22.7)
    const searTip=box(sear,copper,-12.805,-1.1,-23,.6,2.2,.6)
    const probeArm=group(receiver,u,y+4.58,L.frontZ)
    const tongue=box(probeArm,brass,13,0,0,2,.5,.6)
    const wrist=group(receiver,wx+1.2,y+4.58,L.frontZ+4.45)
    sleeve(wrist,aged,0,-1.68,0,.56,.3,.275)
    const probePin=cyl(wrist,steel,0,-1,0,.24,1.78)
    // Trip rail has a captive spring seat by the rear standard.
    const tripSpring=coil(root,.76,5,.105)
    tripSpring.position.set(-40.5,y-7.75,-9.75)
    tripSpring.rotation.z=Math.PI/2
    box(root,iron,-40.5,y-8.05,-16.8,1.8,.6,16)
    for(const side of [-1,1])box(root,aged,-40.5+.85*side,y+2,-9.75,.5,3.4,1.2)
    box(root,iron,-40.5,y+2,-16.9,2.2,1,13.1)
    const catchPin=box(root,copper,-40.5,y+3,-9.75,1.2,1.2,1.1)
    sleeve(receiver,aged,wx,y+10.8,wz,1.2,1.6,.7)
    box(receiver,iron,wx+2.4,y+10.8,wz,2.6,1,1.4)
    box(receiver,iron,wx+3.7,y+10.8,wz+2.5,1.4,1,5)
    // Front sight, locking pawl and zero trip have stationary brackets.
    box(receiver,iron,u-8,y+12.2,L.frontZ+13,17,1,1.5)
    box(receiver,iron,u-16,y+12.2,L.frontZ+17,1.5,1,8)
    const index=box(receiver,black,u,y+12.2,L.frontZ+11.6,1.6,1.1,1.3)
    const detent=box(receiver,brass,u-13,y+4,L.frontZ+1.8,4,1.1,1.4)
    for(const [id,node] of Object.entries({sector:selector,carrier:lever,detent,rocker,pusher:fork,
      warningSpring:spring,warningRod:seat,searTip,tripSpring,dropRail:catchPin,probe:tongue,probeLink:probePin})){
      node.userData.motion=id+'.'+i
      node.name||=id+'.'+i
    }
    box(receiver,iron,u-16,y+4,L.frontZ+11.75,1.8,1.8,18.5)
    for(const s of [-1,1])box(receiver,copper,u-15.3,y+4+s*.75,L.frontZ+1.8,2,.4,1.7)
    cages.push({selector,lever,index,detent,rocker,fork,spring,seat,sear,searTip,tripSpring,catchPin,probeArm,tongue,wrist,probePin})
  }
  return {root,update(t){
    const {reverse}=t
    receiver.position.z=reverse?20:0
    reverser.visible=reverse
    drive.rotation.z=t.angle
    driveCams(t)
    yoke.position.x=t.pinX
    draw.position.x=L.drawHome-t.pull
    lift.position.y=t.wires*L.lift
    bail.rotation.y=-t.bail
    jamStop.visible=!!t.jam
    if(t.jam){
      jamStop.scale.y=L.base+L.spacing*t.jam.cage-1.6
      jamStop.position.set(L.drawHome-t.jam.mm-2.5,jamStop.scale.y/2,3.5)
    }
    const bodies=t.rows.map((_,i)=>cageBodies(L,t,i))
    if(!drawables.length){
      for(const [i,parts] of bodies.entries()){
        for(const body of parts)register(body,i)
        if(!reverse)register({name:'idler',id:'idler.'+i},i)
      }
      root.traverse(o=>{if(o.isMesh){o.castShadow=true;o.receiveShadow=true}})
    }
    const byName=bodies.map(parts=>Object.fromEntries(parts.map(part=>[part.name,part])))
    for(const {obj,name,i,split} of drawables){
      const body=byName[i][name]
      const driveName=name==='sleevePlate'?'outputClutch':name==='sourcePlate'?'inputClutch':name==='bridgeTongue'?'bridge':name
      obj.visible=!!body&&!t.removed.includes(driveName+'.'+i)
      if(!body)continue
      obj.position.set(body.x,body.y,body.z)
      obj.rotation.y=body.angle??0
      if(split){
        const sector=name==='sector',row=t.rows[i]
        const offset=sector?row.sectorPreload:row.preload
        split[0].rotation.y=-offset;split[1].rotation.y=offset
        split[1].material=sector&&row.carry?lit:brass
      }
      if(name==='bridge')obj.children[0].material=t.rows[i].incoming&&t.rows[i].bridge?lit:edge
      if(name==='shoe')obj.children[0].material=t.rows[i].wire?lit:brass
      if(name==='link')obj.children[0].scale.x=body.w
      if(name==='probeLink')obj.children[0].scale.z=body.d
      if(name==='return'){
        obj.children[0].position.x=-body.w/2
        obj.children[0].setLength(body.w)
      }
      if(name==='key')obj.children[0].material=t.rows[i].latched?lit:copper
    }
    for(const [i,cage] of cages.entries()){
      const a=t.rows[i],{selector,index,lever,detent,rocker,fork,spring,seat,sear,tripSpring,catchPin}=cage
      rocker.rotation.y=Math.asin(.5*a.warning)
      fork.position.z=L.frontZ+1.5-3*a.warning
      seat.position.x=44+.67*a.warning
      spring.position.x=seat.position.x+.175
      spring.setLength(a.warningSpring.length)
      // A long slot allows the cam comb to lift the catch and release
      // its spring-loaded slide before the next stroke.
      const {searTip,probeArm,tongue,wrist,probePin}=cage
      searTip.position.y=a.warning===1?-1.1:-.34
      probeArm.rotation.y=(reverse?1:-1)*tooth/2
      tongue.position.x=13.13+.67*a.probe
      wrist.position.z=L.frontZ+(reverse?-1:1)*13.2*Math.tan(tooth/2)
      probePin.position.y=-1.19-1.3*a.probe
      tripSpring.setLength(a.tripSpring.length)
      catchPin.position.y=L.base+i*L.spacing+3-2*a.open
      selector.position.x=u+25-L.sectorReach*a.carry
      selector.rotation.y=-a.sectorTurn*tooth
      lever.position.x=selector.position.x
      lever.material=a.latched?lit:aged
      index.material=a.carry?lit:black
      detent.position.x=u-(a.locked?12.85:14.6)
    }
  }}
}
