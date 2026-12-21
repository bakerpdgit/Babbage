// [CONCEIVED] The scene and contact checker consume the same rigid part
// descriptions. Positions are mm; a tube's bore is a real void. Only named
// mating pairs may occupy one another's conservative tooth envelopes.
import { pitch, tooth } from './kinematics.js'
import { rackContact, sectorPreload } from './contact.js'
import { feel, trip,head,surface } from './cams.js'

const eps=1e-7
import {MechanicalFault} from './fault.js'
export {MechanicalFault}

export function dimensions(l,reverse) {
  const z=reverse?l.reverseZ:l.frontZ
  return {z, wx:l.x+l.wireX, wz:z+l.wireZ}
}

// Separating distance for the prismatic and vertical journal envelopes.
// On a shared axis also consider the inner cylindrical face.
export function separation(a,b){
  const dy=Math.abs(a.y-b.y)-(a.h+b.h)/2
  const dx=Math.abs(a.x-b.x),dz=Math.abs(a.z-b.z)
  if(a.r && b.r){
    const d=Math.hypot(dx,dz)
    return Math.max(dy,d-a.r-b.r,a.bore-b.r-d,b.bore-a.r-d)
  }
  if(!a.r&&!b.r)return Math.max(dy,dx-(a.w+b.w)/2,dz-(a.d+b.d)/2)
  const c=a.r?a:b,box=a.r?b:a
  const x=dx-box.w/2,z=dz-box.d/2
  const distance=Math.hypot(Math.max(x,0),Math.max(z,0))+Math.min(0,Math.max(x,z))
  return Math.max(dy,distance-c.r)
}

export function cageBodies(l,frame,i) {
  const a=frame.rows[i], {z,wx,wz}=dimensions(l,frame.reverse)
  const bodies=[]
  const y=l.base+i*l.spacing
  const id=name=>name+'.'+i
  const tube=(name,owner,x,dy,z,r,h,bore=0,angle=0)=>{
    bodies.push({id:id(name),name,owner:id(owner),x,y:y+dy,z,r,h,bore,angle})
  }
  const box=(name,owner,x,dy,z,w,h,d)=>{
    bodies.push({id:id(name),name,owner:id(owner),x,y:y+dy,z,w,h,d})
  }
  const span=13*pitch
  box('rearRack','rack',a.travel,0,1.25,span,3,6.5)
  box('frontRack','rack',a.travel+8*pitch,0,7.75,span,3,6.5)
  const tail=l.drawHome+a.travel, nose=l.drawHome-frame.pull
  box('tail','rack',(tail-1.5+a.travel-span/2)/2,0,3.5,span/-2-l.drawHome+1.5,3,2)
  box('lug','rack',tail,-2.25,3.5,3,1.5,2)
  box('fork','drawbar',nose-3.5,0,12.75,4,3,20.5)
  // Dropping the draw dog releases the lug. Its slide still bears on
  // the fork guide, on the far side of the rack, throughout the return.
  const dogY=-2.25-2*a.open
  box('hook','dog',nose+2.1,dogY,3.5,1.2,1.5,2)
  box('hookArm','dog',nose+2.1,dogY,5.25,1.2,1.2,1.5)
  box('hookSlide','dog',nose-1.35,dogY,6.6,8.1,1.2,1.2)
  box('hookGuide','drawbar',nose-3.5,-3.25,7.9,2.6,3.5,1.4)
  box('hookKeeper','drawbar',nose-3.5,-3.25,5.75,2.6,3.5,.5)
  box('hookFoot','drawbar',nose-3.5,-5.15,7.2,2.6,.3,3.8)
  for(const input of [true,false]){
    const x=input?-l.x:l.x, az=input?l.rearZ:z, group=input?'source':'sleeve'
    const name=input?'rear':frame.reverse?'idler':'front'
    const theta=input?a.input:a.output
    const clutch=input?frame.inputClutch:frame.outputClutch
    tube(name,name,x,0,az,12,3,l.bore,input?a.pinion:frame.reverse?a.idler:a.front)
    tube(group+'Plate',group,x,l.gearHalf+l.faceThickness/2+l.faceLift*(1-clutch),az,7.3,l.faceThickness,l.bore,theta)
    tube(group,group,x,8.45,az,10.85,10,l.bore,theta)
    // The pin is pressed into the lower brass flange. Both waiting
    // rollers see the same pin, at different azimuths. Nothing is fixed
    // to the enamel or depends on which numeral faces the visitor.
    const phase=theta+(input?Math.PI:tooth/2)
    const pin=input?'zeroPin':'tripPin'
    tube(pin,group,x+trip.arm*Math.cos(phase),8.45-trip.level,
      az-trip.arm*Math.sin(phase),trip.pin,.72,0,phase)
    function roller(name,azimuth){
      const {centre}=feel(phase-azimuth)
      tube(name,name,x+centre*Math.cos(azimuth),8.45-trip.level,
        az-centre*Math.sin(azimuth),trip.roller,.72,0,azimuth)
    }
    roller(input?'stop':'pawl',input?Math.PI:0)
    if(!input)roller('probe',frame.reverse?tooth/2:-tooth/2)
    const side=input?1:-1
    const length=input?14:15
    const tip=6.4
    box(group+'Fork',group,x+side*(length+tip)/2,2.65+l.faceLift*(1-clutch),
      az,length-tip,.3,1)
  }
  if(frame.reverse)tube('front','front',l.x,0,l.frontZ,12,3,l.bore,a.front)
  tube('ring','sleeve',l.x,14.3,z,12,1.4,l.bore,a.output+tooth/2)
  const pivot=l.x+20+l.sectorReach*(1-a.carry)
  tube('sector','sector',pivot,14.3,z,12,1.4,0,-a.sectorTurn*tooth)
  tube('trunnion','sector',pivot,15.6,z,1.25,1.2)
  // Equal arms and a telescoping link. Only the radial selection stroke
  // changes the distance between pins. Rotation preserves that distance.
  const dx=l.arm*Math.sin(frame.bail), dz=-l.arm*Math.cos(frame.bail)
  tube('crankPin','sector',pivot+l.arm*Math.sin(a.sectorTurn*tooth),17.9,
    z-l.arm*Math.cos(a.sectorTurn*tooth),.85,1.4)
  tube('bailPin','bail',l.bailX+dx,17.9,z+dz,.85,1.4)
  box('link','link',(pivot+l.bailX)/2+dx,19.1,z+dz,l.bailX-pivot+2,1,2.3)
  tube('wire','wire',wx,9+a.wire,wz,l.wireRadius,18)
  tube('bridge','bridge',wx,-2+a.incoming,wz+a.bridgeOffset,l.wireRadius,4)
  // The loose interposer has two freedoms: slide it across the break,
  // then lift it. It is always captive against the outboard cheek.
  box('bridgeTongue','bridge',wx+1.2,-2+a.incoming,wz+a.bridgeOffset,1.1,1.1,1)
  box('bridgeGuide','guide',wx+2.1,-1,wz+1.4,.7,3.4,3.8)
  box('guideFoot','guide',wx+3.65,-1,wz+1.325,2.4,1.4,3.65)
  // Leave a quarter millimetre between the shoe end and the moving
  // guide. Only the warning toe may touch the underside of this shoe.
  const shoeEnd=l.liftX-2.75
  box('shoe','wire',(shoeEnd+wx+l.wireRadius)/2,4+a.wire,wz,
    shoeEnd-wx-l.wireRadius,1.4,1.4)
  // Only a tripped finger places a toe beneath the shoe. Propagated
  // lifts travel through the wire, with the toe parked on the far side.
  const toeY=2.8+l.lift*frame.wires
  box('toe','toe',l.liftX-3.25,toeY,wz+3*(1-a.warning),1.5,1,1.4)
  box('toeSlide','lift',l.liftX-2.25,toeY,wz+1.5,.5,1.1,4.5)
  // The lower rod drives a plunger alongside the bridge. A fixed ledge
  // takes the underside of the sliding key as the plunger withdraws.
  const home=l.x+25, keyX=pivot+5.5, lane=z+7
  if(i){
    const x=home+5.5
    box('pickup','plunger',(wx+l.wireRadius+x)/2,-5.4+a.plunger,wz,x-wx-l.wireRadius,.8,1)
    box('crankFoot','plunger',x,-5.4+a.plunger,(lane+wz)/2,1,.8,wz-lane)
    box('plunger','plunger',x,1+a.plunger,lane,1,12,1)
  }
  box('key','key',keyX,8+a.keyLift,lane,1,2,1)
  box('stem','key',keyX,10+a.keyLift,lane+.9,.55,3,.8)
  box('socket','carrier',keyX,12,lane+.25,1,1.2,.5)
  box('ledge','ledge',home+2.5,8.6,lane,5,.8,1.4)
  box('striker','selector',home+6.5-frame.control.selector,9.8,lane,1,1.2,1)
  const barX=72-frame.control.selector
  box('comb','selector',(home+7-frame.control.selector+barX)/2,9.8,lane,72-home-7,1,1)
  box('combArm','selector',barX,9.8,z+8,1.2,1,2)
  box('carrier','carrier',pivot,12,z+3.5,2,1.2,8)
  box('jaw','carrier',pivot+3,12,lane,4,1.2,1.2)
  box('return','return',pivot-1-a.returnSpring.length/2,12,lane,a.returnSpring.length,2,2)
  box('springSeat','springSeat',home-11.5,12,lane,1,2.4,2.4)
  // The zero feeler releases a common-height trip rail. The travelling
  // hook pin runs along it, below the rack teeth, even at full throw.
  const zero=feel(a.input)
  box('stopRod','stop',-l.x-zero.centre-trip.roller-2,4.58,l.rearZ,4,.6,.7)
  box('dropRod','dog',nose+2.1,dogY,-1.5,1,1,8)
  box('dropRail','drop',-75,dogY,-6.25,70,1.1,1.5)
  box('dropHeel','drop',-40.5,dogY,-8.8,1.8,1,3.6)
  box('dropStem','drop',-40.5,dogY+2.9,-9.75,.9,4.8,1)
  // Rollover roller drives a latching slide. The 1.34:6 bell crank
  // trades 0.67 mm of travel for a full 3 mm at the lifting toe.
  const offset=.67*a.warning
  const end=52.75+offset
  const start=l.x+trip.base+2*trip.roller+offset
  box('warningRod','warning', (start+end)/2,4.58,z,end-start,.6,.6)
  box('warningLink','warning',end,3.64,z,.6,1.88,.6)
  box('warningFork','warning',end,2.8,z+1.1,1.14,.65,2.2)
  for(const s of [-1,1])box(s>0?'warningRight':'warningLeft','warning',end+s*.41,2.8,z+2.75,.32,.65,1.1)
  const pusherZ=wz+3*(1-a.warning)-.7
  const forkZ=z+1.74-3*a.warning
  box('pusher','pusher',l.liftX-3.25,2.8,(forkZ+pusherZ)/2,.65,.65,pusherZ-forkZ)
  // Bridge lever runs outside the front post. Its key only enters the
  // tongue's plane if the index probe sees the pin at the end of feed.
  const insertZ=wz+12-frame.control.bridge
  const gateY=-.7-1.3*a.probe
  // The index roller lifts the opposite end of a slotted lever. Its
  // fork rides over the sliding finger and remains free in Z.
  const probeZ=z+(frame.reverse?-1:1)*13.2*Math.tan(tooth/2)
  const level=2.55-1.3*a.probe
  box('probeLink','gate',wx+1.2,level-.05,(probeZ+z+22)/2,.52,.5,z+22-probeZ)
  box('probeFork','gate',wx+1.2,(level+gateY)/2,z+22,.5,level-gateY-.6,.6)
  box('slideBar','bridgeDrive',(45.35+wx+1.2)/2,gateY,insertZ,45.35-wx-1.2,.6,.6)
  for(const s of [-1,1])box(s>0?'bridgeFront':'bridgeRear','bridgeDrive',45.65,gateY,insertZ+s*.9,2,.6,.5)
  box('bridgeYoke','bridgeDrive',44.95,gateY,insertZ,.6,.6,1.8)
  box('slideFinger','bridgeDrive',wx+1.2,gateY,insertZ-4.25,.6,.6,8.5)
  return bodies
}

export function bearings(l,reverse,control){
  const {z,wz}=dimensions(l,reverse)
  const axes=[['inputAxle',-l.x,l.rearZ],['outputAxle',l.x,z]]
  if(reverse)axes.push(['idlerAxle',l.x,l.frontZ])
  axes.push(['bail',l.bailX,z,1.4],['lift',l.liftX,wz,2])
  for(const dx of [-16,16]){
    axes.push(['rearPost'+dx,-l.x+dx,l.rearZ-14,1.85],['frontPost'+dx,l.x+dx,z+21,1.85])
  }
  for(const x of [-119,-28])axes.push(['guide'+x,x,25.5,1.85])
  const result=axes.map(([id,x,z,r=l.shaft])=>({id,name:id,owner:id,x,y:72,z,r,bore:0,h:144}))
  if(control){
    const column=(id,x,z,r,owner=id)=>result.push({id,name:id,owner,x,y:93,z,r,bore:0,h:170})
    column('inputRod',-l.x+14,l.rearZ,.68,'source')
    column('outputRod',l.x-15,z,.68,'sleeve')
    column('selectorRod',72-control.selector,z+9,1,'selector')
    column('insertRod',46,z+28-control.bridge,.65,'bridgeDrive')
    column('releaseRod',57+control.cams.release.travel,z+23,.6)
    for(const x of [l.crankX,l.crankX+head.springSeat])
      for(const z of [-29,75])column('upright.'+x+'.'+z,x,z,1.7)
  }
  return result
}

export function audit(l,frame,bodies=frame.rows.map((_,i)=>cageBodies(l,frame,i))){
  let minimum=Infinity, closest, contacts=0
  const {phi}=frame
  const axes=bearings(l,frame.reverse,frame.control)
  const post=axes.find(a=>a.id==='frontPost16')
  function check(a,b,gap,contact=false){
    if(!Number.isFinite(gap)||gap < -eps || (contact && gap>eps))
      throw new MechanicalFault(phi,a.id,b.id,(gap<0?'overlap ':'lost contact ')+Math.abs(gap).toFixed(4)+' mm',
        gap<0?'collision':'missing',gap)
    if(contact)contacts++
    else if(gap>eps && gap<minimum){minimum=gap;closest=[a.id,b.id]}
  }
  const {cams,phase,beltTravel}=frame.control
  const link=(id,mate,gap,contact=false)=>check({id},{id:mate},gap,contact)
  link('belt','shaft',Math.abs(beltTravel-head.pulley*phi*Math.PI/180),true)
  link('camshaft','belt',Math.abs(head.pulley*phase*Math.PI/180-beltTravel),true)
  const cuts=Object.values(cams)
  for(const [i,c] of cuts.entries()){
    const name=c.name+'Cam'
    const point=surface(c,phase)
    link(name,c.name+'Roller',Math.hypot(c.centre-point.x,point.y)-c.roller,true)
    link(name,'belt',Math.abs(c.z-head.beltZ)-1.16-1.6)
    for(const other of cuts.slice(i+1))
      link(name,other.name+'Cam',Math.abs(c.z-other.z)-3.6)
    link(c.name+'Rod','guide',32.1-c.centre-1.95)
    link(c.name+'Spring','guide',c.preload.length-head.springSolid)
    link(c.name+'Spring','seat',Math.abs(39+c.travel+c.preload.length-head.springSeat),true)
    link(c.name+'Roller','clevis',Math.abs(c.centre-head.radius-c.travel),true)
  }
  link('liftRod','lift',Math.abs(cams.lift.travel-frame.control.lift),true)
  link('bailRod','bail',Math.abs(cams.bail.travel-5*Math.sin(frame.bail)),true)
  link('selectorRod','striker',Math.abs(cams.selector.travel+frame.control.selector),true)
  link('insertRod','bridge',Math.abs(4*cams.insert.travel-frame.control.bridge),true)
  const load=frame.rows.reduce((sum,r)=>sum+(r.latched?r.returnSpring.force:0),0)
  const reserve=cams.selector.preload.force-load
  if(reserve<=0)throw new MechanicalFault(phi,'selectorSpring','striker','insufficient static preload','limit')
  for(const [i,cage] of bodies.entries()){
    const row=frame.rows[i]
    const noBridge=frame.removed.includes('bridge.'+i)
    const byName=Object.fromEntries(cage.map(part=>[part.name,part]))
    const {rear,front,idler,rearRack,frontRack,ring,sector,sourcePlate,sleevePlate,fork,tail,hook,lug,wire,bridge,
      toe,shoe,bailPin,crankPin,link}=byName
    for(const [wheel,rack,side,origin] of [[rear,rearRack,1,0],[front,frontRack,-1,8*pitch]]){
      const distance=side*(rack.z-wheel.z)-1.25
      const gap=rackContact(side*wheel.angle,rack.x-origin,distance,row.preload)
      check(wheel,rack,gap.positive,true)
      check(wheel,rack,gap.negative,true)
      check(wheel,rack,rack.w/2-Math.abs(wheel.x-rack.x)-pitch)
    }
    const gearPair=(a,b,preload)=>{
      const phase=(a.angle+b.angle-tooth/2)/tooth
      const slip=(phase-Math.round(phase))*pitch
      const gap=(Math.hypot(a.x-b.x,a.z-b.z)-20)*.5+(sectorPreload-preload)*l.radius*Math.cos(Math.PI/6)
      check(a,b,gap+slip*Math.cos(Math.PI/6),true)
      check(a,b,gap-slip*Math.cos(Math.PI/6),true)
    }
    if(idler)gearPair(front,idler,2*row.preload)
    if(row.carry===1)gearPair(ring,sector,row.sectorPreload)
    else if(row.carry>0){
      // Entry is radial at a registered tooth gap. The independent profile
      // sweep covers this whole approach, including the final withdrawal.
      const phase=(ring.angle+sector.angle-tooth/2)/tooth
      check(ring,sector,-Math.abs(phase-Math.round(phase))*pitch)
      check(ring,sector,sector.x-ring.x-20)
    }
    function clutch(gear,plate,engagement){
      check(gear,plate,separation(gear,plate),engagement===1)
      if(engagement===1){
        const rotation=(gear.angle-plate.angle-(gear===idler?0:tooth/2))/tooth
        const slip=Math.abs(rotation-Math.round(rotation))*pitch
        check(gear,plate,slip,true)
      }
    }
    clutch(rear,sourcePlate,frame.inputClutch)
    clutch(idler||front,sleevePlate,frame.outputClutch)
    if(!row.stopped&&frame.engaged)check(lug,hook,separation(lug,hook),true)
    if(phi>=225 && frame.pull<row.used)check(fork,tail,separation(fork,tail),true)
    if(row.bridge && row.incoming>0)check(wire,bridge,separation(wire,bridge),true)
    if(row.warning===1)check(toe,shoe,separation(toe,shoe),true)
    // Support is mandatory even while a driven contact is intentionally open.
    const support=(a,b)=>check(a,b,separation(a,b),true)
    for(const [pin,roller,base] of [['zeroPin','stop','source'],['tripPin','pawl','sleeve'],['tripPin','probe','sleeve']]){
      const p=byName[pin],r=byName[roller],b=byName[base]
      // Prioritise a fouled journal over a secondary lost follower.
      check(b,axes[base==='source'?0:1],separation(b,axes[base==='source'?0:1]))
      const contact=separation(p,r)<=separation(r,b)?p:b
      check(contact,r,separation(contact,r),true)
    }
    support(byName.stop,byName.stopRod)
    support(hook,byName.hookArm)
    support(byName.hook,byName.dropRod)
    support(byName.dropRod,byName.dropRail)
    support(byName.dropRail,byName.dropHeel)
    support(byName.dropHeel,byName.dropStem)
    support(byName.sourceFork,sourcePlate)
    support(byName.sleeveFork,sleevePlate)
    if(!noBridge&&row.probe>1-1e-8&&row.incoming===0)support(byName.slideFinger,byName.bridgeTongue)
    support(byName.probeLink,byName.probeFork)
    support(byName.probeFork,byName.slideFinger)
    if(frame.wires===0)support(byName.pusher,toe)
    support(byName.return,byName.springSeat)
    support(byName.return,byName.carrier)
    support(byName.striker,byName.comb)
    if(row.latched){
      support(byName.key,byName.striker)
      support(byName.key,row.carry?byName.ledge:byName.plunger)
    }
    if(i){
      support(byName.plunger,byName.crankFoot)
      support(byName.pickup,bodies[i-1].find(p=>p.name==='wire'))
    }
    support(byName.hookArm,byName.hookSlide)
    support(byName.hookSlide,byName.hookGuide)
    support(byName.hookSlide,byName.hookKeeper)
    support(byName.hookKeeper,byName.hookFoot)
    support(byName.hookFoot,byName.hookGuide)
    support(byName.hookGuide,fork)
    if(!noBridge){
      support(bridge,byName.bridgeTongue)
      support(byName.bridgeTongue,byName.bridgeGuide)
    }
    support(byName.bridgeGuide,byName.guideFoot)
    support(byName.guideFoot,post)
    support(toe,byName.toeSlide)
    support(byName.toeSlide,axes.find(a=>a.id==='lift'))
    support(shoe,wire)
    for(const pin of [crankPin,bailPin])check(pin,link,separation(pin,link),true)
    check(crankPin,bailPin,-Math.hypot(crankPin.z-bailPin.z,bailPin.x-crankPin.x-l.bailX+sector.x))
    for(let j=0;j<cage.length;j++){
      const a=cage[j]
      if(noBridge&&a.owner===bridge.owner)continue
      for(const shaft of axes){
        if(a.owner===shaft.owner+'.'+i)continue
        if(Math.abs(a.x-shaft.x)>(a.r||a.w/2)+shaft.r+minimum)continue
        check(a,shaft,separation(a,shaft))
      }
      for(let k=j+1;k<cage.length;k++){
        const b=cage[k]
        if(noBridge&&b.owner===bridge.owner)continue
        if(a.owner===b.owner)continue
        if((a===rearRack&&b===rear)||(a===frontRack&&b===front)||
           (a===idler&&b===front)||(a===ring&&b===sector&&row.carry>0))continue
        check(a,b,separation(a,b))
      }
    }
    if(i){
      for(const a of cage)for(const b of bodies[i-1]){
        if(noBridge&&a.owner===bridge.owner)continue
        const mating=a===bridge&&b.name==='wire'
        if(!mating && a.y-a.h/2>b.y+b.h/2+eps)continue
        check(a,b,separation(a,b),mating&&row.bridge&&row.incoming>0)
      }
    }
  }
  return {minimum,closest,contacts,reserve}
}
