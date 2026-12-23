// [CONCEIVED] All dimensions in mm. The flat facing +Z is read.
// The four cranked rods meet the end faces of the actual selector keys.
import * as T from 'three'
import {pitchAngle,position,rowY,lugY,studs,fingerLift} from '../core/barrel.js'
import {operationGrid} from '../core/operation.js'

export function buildBarrel({gold,brass,bronze,iron,steel,red}){
  const root=new T.Group(),parts=new Map(),cube=new T.BoxGeometry()
  root.position.set(138,0,55)
  root.userData.programmeBarrel=true
  const body=()=>{
    const g=new T.Group()
    root.add(g)
    return g
  }
  const rotor=body(),slide=body()
  function add(parent,name,geometry,mat,x,y,z){
    const o=new T.Mesh(geometry,mat)
    o.name=name
    o.position.set(x,y,z)
    parent.add(o)
    parts.set(name,o)
    return o
  }
  function box(parent,name,mat,x,y,z,w,h,d){
    const o=add(parent,name,cube,mat,x,y,z)
    o.scale.set(w,h,d)
    return o
  }
  function round(parent,name,mat,y,r,h){
    return add(parent,name,new T.CylinderGeometry(r,r,h,48),mat,0,y,0)
  }
  function radial(name,mat,a,y,r,w,h,d){
    const o=box(rotor,name,mat,r*Math.sin(a),y,r*Math.cos(a),w,h,d)
    o.rotation.y=a
    return o
  }
  box(root,'Foot',iron,0,3,11,94,6,98)
  const crown=new T.Shape(),bore=new T.Path()
  crown.moveTo(-47,-6);crown.lineTo(47,-6);crown.lineTo(47,6);crown.lineTo(-47,6);crown.closePath()
  bore.absarc(0,0,1.5,0,2*Math.PI,true)
  crown.holes.push(bore)
  add(root,'Crown',new T.ExtrudeGeometry(crown,{depth:6,bevelEnabled:false,curveSegments:40})
    .translate(0,0,-3).rotateX(-Math.PI/2),iron,0,179,0)
  for(const x of [-43,43]){
    add(root,'Column '+x,new T.CylinderGeometry(2.9,2.9,154,20),brass,x,91,0)
    for(const y of [10,172])add(root,'Shoe '+x+' '+y,new T.CylinderGeometry(4,4,8,20),bronze,x,y,0)
  }
  round(root,'Bearing',bronze,10,13,8)
  round(rotor,'Lower spindle',steel,16,6,4)
  round(rotor,'Wheel',iron,21,32,6)
  for(let i=0;i<32;i++)radial('Tooth '+i,brass,(i+.5)*pitchAngle,21,34,2.6,5,4)
  round(rotor,'Lower rim',bronze,26,34,4)
  const r=32/Math.cos(pitchAngle/2)
  add(rotor,'Drum',new T.CylinderGeometry(r,r,133,32,1,false,-pitchAngle/2),brass,0,94.5,0)
  round(rotor,'Upper rim',bronze,163,34,4)
  round(rotor,'Upper spindle',steel,170.5,7,11)
  for(const [id,bits] of studs.entries()){
    const a=pitchAngle*position(id)
    for(let i=0;i<16;i++)if(bits&(1<<i))radial('Stud '+id+' '+i,gold,a,rowY(i),33.5,2.4,2.4,3)
    if(id>=1&&id<=4)radial('Lug '+(id-1),red,a,lugY(id-1),33.5,2.4,2.8,3)
  }

  // Bearing ways for the radial bolt. Its tail cannot move out when
  // the comb's lower tongue occupies the space behind it.
  const bolt=box(root,'Bolt',steel,0,21,40,2.4,3,14)
  for(const x of [-2.2,2.2])box(root,'Cheek '+x,bronze,x,15,42,2,18,6)
  box(root,'Sill',iron,0,18.5,42,2.4,2,6)
  box(root,'Lintel',iron,0,23.5,42,2.4,2,6)
  box(slide,'Keeper',red,0,24,53,2.4,10,2)
  box(slide,'Yoke',bronze,0,30,51.5,10,2,11)

  // A collar rests against the inner guide. Each spring shortens
  // between this collar and the outer guide as its stud is touched.
  for(const side of [-1,1]){
    box(slide,'Slide '+side,bronze,side*4,81,51.5,2,100,11)
    box(root,'Stanchion '+side,iron,side*7,69,51,4,126,12)
    for(const y of [32,130]){
      box(root,'Way '+side+' '+y,brass,side*4,y,39.5,2,2,3)
      box(root,'Tab '+side+' '+y,iron,side*7,y,41.5,4,2,7)
    }
  }
  for(const z of [47,56]){
    for(const side of [-1,1])box(slide,'Rail '+z+' '+side,brass,side*2,81,z,2,100,2)
    for(let i=0;i<=16;i++){
      const y=i===0?32:i===16?130:rowY(i)-3
      box(slide,'Land '+z+' '+i,brass,0,y,z,2,i===0||i===16?2:4,2)
    }
  }
  const helix=Array.from({length:65},(_,i)=>{
    const a=i*Math.PI/8
    return new T.Vector3(1.45*Math.cos(a),1.45*Math.sin(a),i/64)
  })
  const wire=new T.TubeGeometry(new T.CatmullRomCurve3(helix),64,.115,6,false)
  // Ground ends bear on both faces even when the pitch changes.
  wire.computeBoundingBox()
  const {min,max}=wire.boundingBox
  wire.translate(0,0,-min.z).scale(1,1,1/(max.z-min.z))
  const fingers=Array.from({length:16},(_,i)=>{
    const y=rowY(i)
    const stem=box(slide,'Finger '+i,steel,0,y,42.75,1.8,1.8,10.5)
    const tail=box(slide,'Tail '+i,steel,0,y,54.75,1.8,1.8,11.5)
    const collar=box(slide,'Collar '+i,red,0,y,48.5,3.8,3.8,1)
    const spring=add(slide,'Spring '+i,wire,gold,0,y,49)
    return {stem,tail,collar,spring}
  })

  // Four separate levels avoid crossovers between the rising arms.
  box(root,'Guide pillar',iron,36,80,72,4,160,4)
  const links=operationGrid.slice(6).map(({x},i)=>{
    const rod=body(),k=221+x+3.1-138,y=lugY(i)
    box(rod,'Extension '+i,steel,k,130,74.65,1.8,1.8,8.9)
    box(rod,'Riser '+i,brass,k,(y+130)/2-.9,80,1.8,y-130,1.8)
    rod.bridge=box(rod,'Bridge '+i,brass,(k-2.1)/2,y,80,k+3.9,1.8,1.8)
    box(rod,'Stop '+i,steel,-2.1,y,57.8,1.8,1.8,42.6)
    for(const side of [-1,1])box(root,'Guide '+i+' '+side,bronze,36,y+side*1.65,78,4,1.5,8)
    return rod
  })
  const cutaway=[...parts].filter(([name])=>/^(Stanchion|Slide|Way|Tab) 1/.test(name))
  function update(f,keys,view){
    for(const [,o] of cutaway)o.visible=view!=='barrel'&&view!=='barrelRods'
    parts.get('Cheek 2.2').visible=view!=='barrelRods'
    rotor.rotation.y=-pitchAngle*f.position
    bolt.position.z=44-4*f.bolt
    slide.position.z=-5*f.seat
    fingers.forEach(({stem,tail,collar,spring},i)=>{
      const lift=fingerLift(f,i)
      stem.position.z=42.75+lift
      tail.position.z=54.75+lift
      collar.position.z=48.5+lift
      spring.position.z=49+lift
      spring.scale.z=6-lift
    })
    links.forEach((rod,i)=>{
      rod.position.z=-(keys?.[i]??0)
      rod.bridge.material=rod.position.z< -2.79?red:brass
    })
  }
  return {root,rotor,slide,links,parts,update}
}
