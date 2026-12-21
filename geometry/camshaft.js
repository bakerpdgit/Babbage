import * as T from 'three'
import {camRim,elbow,head,rad} from '../core/cams.js'
import {layout as l} from '../core/bench.js'

// [CONCEIVED] Left end of a compression spring is the local origin.
// Alter axial pitch only. Scaling the whole mesh would also flatten the
// wire section and falsely make adjacent turns intersect.
export function springMaker(part,steel){
  const cache=new Map()
  return (parent,r,turns,wire)=>{
    const id=[r,turns,wire].join('/')
    if(!cache.has(id)){
      const path=[]
      for(let i=0;i<=turns*16;i++){
        const theta=i*Math.PI/8
        path.push(new T.Vector3(wire+(7-2*wire)*i/(turns*16),r*Math.cos(theta),r*Math.sin(theta)))
      }
      cache.set(id,new T.TubeGeometry(new T.CatmullRomCurve3(path),turns*16,wire,6,false))
    }
    const template=cache.get(id)
    const mesh=part(parent,template.clone(),steel)
    mesh.setLength=length=>{
      if(length===mesh.userData.length)return
      mesh.userData.length=length
      const pos=mesh.geometry.attributes.position,original=template.attributes.position
      for(let i=0;i<pos.count;i++){
        const section=Math.floor(i/7)
        pos.setX(i,section===0?0:section===turns*16?length:original.getX(i)+(length-7)*section/(turns*16))
      }
      pos.needsUpdate=true
      mesh.geometry.computeBoundingBox()
      mesh.geometry.computeBoundingSphere()
    }
    return mesh
  }
}

export function camshaft({root,group,part,box,cyl,sleeve,bolt,coil,brass,steel,iron,copper,edge,aged}){
  const x=l.crankX,y=head.height,Z=head.beltZ,R=head.pulley
  const stand=group(root,x,y,0)
  stand.name='camshaft'
  function spindle(p,mat,x,y,z,r,h){
    const a=cyl(p,mat,x,y,z,r,h)
    a.rotation.x=Math.PI/2
    return a
  }
  const axle=group(stand)
  axle.userData.motion='camshaft'
  spindle(axle,steel,0,0,23,2,112)
  const guide= head.springSeat
  for(const z of [-29,75]){
    for(const u of [0,guide]){
      cyl(stand,brass,u,-y/2-1.5,z,1.7,y-3)
      cyl(stand,iron,u,3-y,z,3.6,6)
      cyl(stand,aged,u,7-y,z,2.45,2)
      for(const [r,h,m] of [[4,4,iron],[3,5,edge]])
        sleeve(stand,m,u,0,z,r,h,2.15).rotation.x=Math.PI/2
      bolt(stand,u,4,z,1.8)
    }
    box(stand,iron,guide/2+1.5,0,z,guide-3,2.8,3)
  }
  for(const u of [32.8,guide+.7]){
    box(stand,iron,u,2.55,23,2,1.4,104)
    box(stand,aged,u,3.38,23,2,.32,104)
  }
  // Equal pitch pulleys, open belt. Keep both straight runs tangent.
  const belt=group(stand,0,0,Z)
  belt.name='belt'
  // The belt circulates through a fixed envelope. It is a moving
  // surface even though its unmarked geometry has a constant transform.
  belt.userData.motion='belt'
  const pulleys=[]
  for(const h of [0,l.crankY-y]){
    const p=group(belt,0,h,0)
    p.userData.motion=h?'shaft':'camshaft'
    p.name=h?'lowerPulley':'upperPulley'
    pulleys.push(p)
    spindle(p,aged,0,0,0,R,1.65)
    for(const s of [-1,1])spindle(p,edge,0,0,s*.98,R+.5,.3)
    box(p,copper,0,4,1.18,.6,6,.2)
    part(belt,new T.TorusGeometry(R+.263,.26,8,144,Math.PI),iron,0,h,0).rotation.z=h?Math.PI:0
  }
  for(const s of [-1,1])box(belt,iron,s*(R+.26),(l.crankY-y)/2,0,.52,y-l.crankY,1.3)

  const shapes=new Map(),tracks=new Map()
  function blank(c){
    const id=[c.name,c.stroke,...c.angles].join('/')
    if(!shapes.has(id)){
      const shape=new T.Shape(camRim(c).map(([x,y])=>new T.Vector2(x,y)))
      for(const [r,n,dist] of [[2,1,0],[4.9,6,13.2]]){
        for(let j=0;j<n;j++){
          const hole=new T.Path(),a=j*2*Math.PI/n
          hole.absarc(dist*Math.cos(a),dist*Math.sin(a),r,0,Math.PI*2,false)
          shape.holes.push(hole)
        }
      }
      const blank=new T.ExtrudeGeometry(shape,{depth:head.width,bevelEnabled:false,curveSegments:12})
      shapes.set(id,blank.translate(0,0,-head.width/2))
    }
    return shapes.get(id)
  }
  const ends={input:-l.x+14,output:l.x-15,lift:l.liftX,bail:l.bailX,selector:72,insert:34,release:57}
  function build(c,index){
    const id=c.name
    const lane=group(stand)
    lane.name=id+'Drive'
    const wheel=group(lane),slide=group(lane)
    wheel.userData.motion='camshaft'
    slide.userData.motion=id+'Rod'
    wheel.name=id+'Cam';slide.name=id+'Rod'
    const rim=part(wheel,blank(c),index%2?aged:brass)
    spindle(wheel,edge,0,0,0,5.5,3.2)
    spindle(wheel,copper,19,0,1.2,.82,.45)
    const roller=spindle(slide,steel,head.radius,0,0,c.roller,1.8)
    roller.name=id+'Roller'
    spindle(slide,copper,head.radius,0,0,.31,3.6)
    for(const s of [-1,1])box(slide,aged,head.radius+.7,0,1.55*s,2.1,1,.5)
    box(slide,brass,head.radius+1.6,0,0,.7,1.1,3.4)
    for(const a of [32.8,guide+.7]){
      sleeve(lane,iron,a,0,0,1.95,1.4,.69).rotation.z=Math.PI/2
    }
    cyl(slide,copper,38.8,0,0,1.7,.4).rotation.z=Math.PI/2
    const spring=coil(lane,1.2,8,.13)
    spring.userData.motion=id+'Spring'
    spring.name=id+'Spring'
    const isCrank=['input','output','lift'].includes(id)
    const dir=id==='lift'?1:-1
    const column=ends[id]-x
    const end=column-(isCrank?8*dir:0)
    const start=head.radius+1.6
    const pin=id==='bail'?.64:id==='insert'?.55:isCrank?.65:0
    const shoulder=end-(pin?pin+.4:0)
    cyl(slide,steel,(start+shoulder)/2,0,0,.6,shoulder-start).rotation.z=Math.PI/2
    // Two prongs on either side of each transverse pin. Leave the slot
    // open along the arc's minor displacement. Solid blocks foul the pin.
    if(isCrank){
      for(const s of [-1,1])box(slide,brass,end+s*(pin+.3),0,0,.6,3,1.4)
      box(slide,aged,end,-1.7,0,2.5,.4,1.4)
    }else if(pin){
      const sign=id==='bail'?1:-1
      for(const s of [-1,1])box(slide,brass,end+s*(pin+.3),0,.45*sign,.6,1.4,3.1)
      box(slide,aged,end,0,-1.3*sign,2*pin+1.2,1.4,.4)
    }else box(slide,brass,end,0,0,1.4,3.4,1.6)
    let crank,rod
    if(isCrank){
      crank=group(lane,end,8,0)
      crank.userData.motion=id+'Elbow'
      spindle(crank,iron,0,0,0,1.65,4)
      box(crank,aged,0,-4,1.35,1.6,8,1)
      box(crank,aged,dir*4,0,1.35,8,1.6,1)
      spindle(crank,edge,0,-8,0,.65,4)
      spindle(crank,edge,dir*8,0,0,.65,4)
      box(lane,iron,end,5,-2.7,1.6,7,1.4)
      box(lane,iron,(guide+end)/2,3,-1.5,end-guide+1,1.5,1.4)
      rod=group(lane,column,8,0)
      rod.userData.motion=id==='lift'?'lift':id+'Fork'
      for(const s of [-1,1])box(rod,brass,0,s*.95,0,3,.6,1.4)
      box(rod,aged,dir*1.7,0,0,.4,2.5,1.4)
      const bottom=id==='lift'?149:l.base+3.2
      const vertical=(a,b,z)=>cyl(rod,steel,0,(a+b)/2,z,.68,b-a)
      if(dir>0)vertical(bottom-y-8,-1.2,0)
      else {
        // Offset the descending rod around the horizontal pushrod.
        vertical(-5,-1.2,0)
        vertical(-11,-5,3)
        vertical(bottom-y-8,-11,0)
        for(const h of [-11,-5])box(rod,aged,0,h,1.5,1.5,1.2,4.4)
      }
    }
    if(id==='selector')cyl(slide,steel,end,-(y-5)/2,0,1,y-5)
    if(id==='bail'){
      const rotor=group(lane,end,0,5)
      rotor.userData.motion='bail'
      cyl(rotor,steel,0,(148-y)/2,0,1.4,y-148)
      box(rotor,brass,0,1.3,-2.5,1.7,1,5.5)
      cyl(rotor,copper,0,0,-5,.64,4)
      crank=rotor
    }
    if(id==='insert'){
      // A 4:1 angle lever converts short axial movement to bridge travel.
      crank=group(lane,end,0,-3)
      crank.userData.motion='insertElbow'
      cyl(crank,iron,0,0,0,.9,4)
      box(crank,brass,0,1.25,1.5,1.4,1,3)
      box(crank,brass,6,1.25,0,12,1,1.3)
      cyl(crank,copper,0,0,3,.55,3.5)
      cyl(crank,copper,12,0,0,.55,3.5)
      rod=group(lane,end+12,0,-3)
      rod.userData.motion='insertFork'
      for(const sign of [-1,1])box(rod,aged,0,-.8,sign*.85,2.6,3,.6)
      box(rod,brass,0,-2.5,0,2.6,.4,2.3)
      cyl(rod,brass,0,-(y-8+2.5)/2,0,.65,y-8-2.5)
    }
    if(id==='release')cyl(slide,brass,end,-(y-8)/2,0,.6,y-8)
    return (c,t)=>{
      lane.position.z=c.z
      rim.geometry=blank(c)
      wheel.rotation.z=t.control.phase*rad
      wheel.visible=!t.removed.includes(wheel.name)
      roller.visible=!t.removed.includes(roller.name)
      slide.visible=!t.removed.includes(slide.name)
      spring.visible=!t.removed.includes(spring.name)
      spring.position.x=39+c.travel
      spring.setLength(c.preload.length)
      slide.position.x=c.travel
      if(isCrank){
        const a=elbow(c.travel,8)
        crank.rotation.z=a.angle
        rod.position.y=8+dir*a.travel
      }
      if(id==='bail')crank.rotation.y=-t.control.bail
      if(id==='insert'){
        crank.rotation.y=elbow(c.travel,3).angle
        rod.position.z=-3-t.control.bridge
      }
    }
  }
  return t=>{
    const {control}=t
    axle.rotation.z=control.phase*rad
    for(const p of pulleys)p.rotation.z=t.angle
    belt.visible=!t.removed.includes('belt')
    axle.visible=!t.removed.includes('camshaft')
    for(const [index,c] of Object.values(control.cams).entries()){
      if(!tracks.has(c.name))tracks.set(c.name,build(c,index))
      tracks.get(c.name)(c,t)
    }
  }
}
