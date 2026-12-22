// [CONCEIVED] Front engine bed, twin trunnion cylinders and line shaft.
// Dimensions in mm. The trunnion blocks contain ideal reversing ports.
import * as T from 'three'
import {bed,enginePose} from '../core/steam.js'
import {engraving} from './carriage.js'

const pi=Math.PI
const zAxis=[pi/2,0,0],xAxis=[0,0,-pi/2]
const metal=(color,roughness=.34)=>new T.MeshStandardMaterial({color,roughness,metalness:.72})
const iron=metal(0x18372f),gold=metal(0xe6b965),brass=metal(0xb68035)
const red=metal(0xa53a22),copper=metal(0xbd5c33),steel=metal(0x93a29f)
const enamel=new T.MeshStandardMaterial({color:0xffeac0,roughness:.56})
const dark=metal(0x18201f)
const cube=new T.BoxGeometry()
function place(p,o,id,x,y,z,rotation){
  p.add(o)
  o.name=id
  o.position.set(x,y,z)
  if(rotation)o.rotation.set(...rotation)
  return o
}
const group=(p,...args)=>place(p,new T.Group(),...args)
function box(p,id,m,x,y,z,w,h,d){
  const o=place(p,new T.Mesh(cube,m),id,x,y,z)
  o.scale.set(w,h,d)
  return o
}
function rod(p,id,m,x,y,z,r,len,axis,bore=0){
  let geo
  if(bore){
    const s=new T.Shape(),h=new T.Path()
    s.absarc(0,0,r,0,2*pi,false)
    h.absarc(0,0,bore,0,2*pi,true)
    s.holes.push(h)
    geo=new T.ExtrudeGeometry(s,{depth:len,bevelEnabled:false,curveSegments:32})
      .translate(0,0,-len/2).rotateX(-pi/2)
  }else geo=new T.CylinderGeometry(r,r,len,48)
  if(bore)geo.userData.journal={r,bore}
  return place(p,new T.Mesh(geo,m),id,x,y,z,axis)
}
function pipe(p,id,points,r=2.2){
  for(let i=1;i<points.length;i++){
    const a=new T.Vector3(...points[i-1]),b=new T.Vector3(...points[i])
    const d=b.clone().sub(a)
    const bar=rod(p,id,copper,...a.lerp(b,.5).toArray(),r,d.length())
    bar.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),d.normalize())
    if(i<points.length-1)place(p,new T.Mesh(new T.SphereGeometry(r+.35,16,12),brass),id,...points[i])
  }
}

function rotor(p){
  const wheel=group(p,'Steam flywheel',0,0,bed.wheel)
  rod(wheel,'Flywheel tyre',iron,0,0,0,bed.rim,13,zAxis,48)
  for(const side of [-1,1]){
    rod(wheel,'Bright tyre',gold,0,0,side*6.5,57,1,zAxis,54)
    rod(wheel,'Rim pinstripe',brass,0,0,side*6.5,50,1,zAxis,49)
    rod(wheel,'Boss shoulder',gold,0,0,side*8,9,2,zAxis,3)
  }
  rod(wheel,'Keyed boss',brass,0,0,0,11,14,zAxis,3)
  for(let i=0;i<8;i++){
    const ray=group(wheel,'Spoke',0,0,0)
    ray.rotation.z=i*pi/4
    const spoke=place(ray,new T.Mesh(new T.CylinderGeometry(2.4,3.8,38,12),iron),'Cast spoke',0,29,0)
    spoke.scale.z=1.35
    rod(ray,'Spoke ferrule',brass,0,45,0,3.6,6)
    rod(ray,'Spoke heel',brass,0,12,0,4.5,4)
    rod(ray,'Rivet',gold,0,52,6.8,1.4,1,zAxis)
  }
  for(let i=0;i<36;i++){
    const a=i*pi/18
    box(wheel,'Graduation',i!==27?enamel:red,52*Math.cos(a),52*Math.sin(a),6.65,i!==27?2:4,i!==27?.48:2,.3).rotation.z=a
  }
  return wheel
}

function unit(p,z){
  const crank=group(p,'Steam crank '+z,0,0,z)
  for(const side of [-8,8]){
    box(crank,'Web',brass,7,0,side,22,8,4)
    rod(crank,'Crank heel',brass,0,0,side,6,4,zAxis)
    rod(crank,'Pin end',brass,16,0,side,4.5,4,zAxis)
  }
  rod(crank,'Wrist pin',steel,16,0,0,2.5,12,zAxis)
  rod(crank,'Wrist nut',gold,16,0,11,3,2,zAxis)
  const line=group(p,'Steam cylinder '+z,bed.span,0,z)
  const piston=group(line,'Slide',0,0,0)
  rod(piston,'Big end',gold,0,0,0,5,9,zAxis,2.5)
  rod(piston,'Piston rod',steel,39.5,0,0,2,71,xAxis)
  rod(piston,'Piston',brass,77,0,0,8,4,xAxis)
  rod(line,'Bore',iron,-37,0,0,10,50,xAxis,8)
  rod(line,'Gland',brass,-63,0,0,11,4,xAxis,2)
  rod(line,'Packing',gold,-66.5,0,0,5,3,xAxis,2)
  rod(line,'Cylinder head',brass,-10,0,0,11,4,xAxis)
  for(const x of [-56,-18])rod(line,'Band',gold,x,0,0,10.5,2,xAxis,10)
  box(line,'Pivot block',iron,-3,0,0,10,12,12)
  rod(line,'Trunnion',steel,0,0,0,3,33,zAxis)
  for(const side of [-1,1]){
    const t=z+side*17
    box(p,'Standard',iron,bed.span,-35,t,8,58,6)
    box(p,'Standard foot',brass,bed.span,-61,t,16,6,10)
    rod(p,'Port block',brass,bed.span,0,t,6,6,zAxis,3)
    if(side>0){
      pipe(p,'Exhaust',[[112,5,t],[112,52,t]])
      rod(p,'Exhaust rim',gold,112,52,t,3.4,3,undefined,2)
    }else pipe(p,'Feed',[[117,0,t],[142,0,t]])
  }
  return {crank,line,piston}
}

function gauge(p){
  const g=group(p,'Steam gauge',223,0,291)
  rod(g,'Gauge case',brass,0,0,-2,15,10,zAxis)
  rod(g,'Bezel',gold,0,0,4,15,2,zAxis,13)
  rod(g,'Porcelain',enamel,0,0,3.1,13,.3,zAxis)
  for(let i=0;i<=20;i++){
    const ray=group(g,'Gauge scale',0,0,3.4)
    ray.rotation.z=(.75-1.5*i/20)*pi
    box(ray,'Gauge tick',i>=18?red:dark,0,10.7,0,.52,i%5?1.5:3,.22)
  }
  const pointer=group(g,'Steam needle',0,0,4)
  box(pointer,'Hand',red,0,4,0,.9,13,.5)
  rod(pointer,'Cap',dark,0,0,.6,1.7,1,zAxis)
  return pointer
}
function supply(p){
  const b=group(p,'Steam supply',0,0,0)
  rod(b,'Boiler shoe',iron,223,-110,252,38,12)
  rod(b,'Copper shell',copper,223,-45,252,33,118)
  for(const y of [-102,-82,-26,12]){
    rod(b,'Boiler hoop',brass,223,y,252,34,5,undefined,33)
    rod(b,'Boiler trim',gold,223,y,252,34.3,1,undefined,34)
  }
  rod(b,'Crown',iron,223,15,252,34,2)
  rod(b,'Dome seat',gold,223,17,252,17,2)
  place(b,new T.Mesh(new T.SphereGeometry(16,36,16,0,pi*2,0,pi/2),copper),'Steam dome',223,18,252)
  for(let i=0;i<12;i++)rod(b,'Crown stud',gold,223+30*Math.cos(i*pi/6),17,252+30*Math.sin(i*pi/6),1.4,2)
  const needle=gauge(b)
  pipe(b,'Steam pipe',[[211,24,252],[166,24,252],[166,-52,252]])
  pipe(b,'Branch',[[166,-52,201],[166,-52,269]])
  rod(b,'Regulator body',brass,187,24,252,6,13,xAxis,2.2)
  const throttle=group(b,'Steam throttle',187,24,252)
  rod(throttle,'Plug',steel,0,0,8,2,4,zAxis)
  box(throttle,'Lever',gold,0,6,11,2.7,14,2)
  rod(throttle,'Grip',red,0,13,13,2,5,zAxis)
  const relief=group(b,'Steam relief',244,16,258)
  rod(relief,'Valve seat',brass,0,3,0,4,6)
  rod(relief,'Valve guide',gold,0,17,0,4,2,undefined,1.2)
  for(const z of [-3.5,3.5])rod(relief,'Guide post',steel,0,11,z,.45,10)
  const stem=group(relief,'Valve lift',0,6,0)
  rod(stem,'Valve disc',red,0,.5,0,3,1)
  rod(stem,'Valve stem',brass,0,8,0,1,15)
  rod(stem,'Valve button',gold,0,16,0,2.5,2)
  const helix=Array.from({length:121},(_,i)=>new T.Vector3(2.1*Math.cos(i*pi/10),.25+8.5*i/120,2.1*Math.sin(i*pi/10)))
  const spring=place(relief,new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(helix),120,.24,6),steel),'Relief spring',0,7,0)
  return {throttle,needle,stem,spring}
}

// Valve discharge and spent steam are visual tracers, never solids.
function mist(p,x,y,z){
  const particles=[]
  for(let i=0;i<9;i++){
    const mat=new T.MeshBasicMaterial({color:0xeaf6ef,transparent:true,depthWrite:false})
    const puff=place(p,new T.Mesh(new T.SphereGeometry(1,10,8),mat),'Vapour',x,y,z)
    puff.userData.tracer=true
    particles.push(puff)
  }
  return (time,strength)=>particles.forEach((o,i)=>{
    const t=(time*.92+i/particles.length)%1
    o.visible=strength>0
    o.position.set(x+10*t*t+Math.sin(i*17)*t*4,y+30*t,z+t*4*Math.sin(i*11))
    o.scale.setScalar(1+5*t)
    o.material.opacity=.23*strength*(1-t)
  })
}

export function buildSteam(){
  const root=new T.Group()
  root.name='Steam plant'
  root.userData.steamPlant=true
  box(root,'Foundation',iron,0,-130,0,904,10,356)
  box(root,'Front bed',iron,96,-130,252,360,10,148)
  box(root,'Edge',gold,96,-130,326,360,2,1)
  box(root,'Engine sole',brass,96,-120.5,214,356,9,218)
  for(const x of [-394,394])for(const z of [-130,130]){
    rod(root,'Stanchion',iron,x,-76,z,9,98)
    for(const y of [-121,-31])rod(root,'Stanchion base',brass,x,y,z,15,8)
  }
  box(root,'Plate',engraving('S T E A M   D R I V E',640,88),138,-103,310,96,12,2)
  box(root,'Plate support',iron,138,-109,306,100,14,6)
  const p=group(root,'Crank centre',bed.x,bed.y,0)
  const wheel=rotor(p)
  const units=bed.lanes.map(z=>unit(p,z))
  const shaft=group(p,'Steam shaft',0,0,0)
  for(const [start,end] of [[133,208],[228,276],[296,311]]){
    rod(shaft,'Journal',steel,0,0,(start+end)/2,3,end-start,zAxis)
  }
  rod(shaft,'Lock nut',gold,0,0,313,5,4,zAxis)
  for(const z of [161,196,236,268,303]){
    box(p,'Bearing foot',brass,0,-61,z,23,6,10)
    box(p,'Bearing pedestal',iron,0,-33,z,12,50,7)
    rod(p,'Main bearing',brass,0,0,z,8,8,zAxis,3)
    rod(p,'Bearing lip',gold,0,0,z+4.4,5,.8,zAxis,3)
  }
  box(p,'Index foot',gold,0,-55,262,4,4,5)
  box(p,'Index mark',red,0,-51,260.5,2,6,1)
  // Equal 45 degree friction cones, apex at (24,-52,125).
  const cone=new T.CylinderGeometry(16,8,8,64)
  place(shaft,new T.Mesh(cone,brass),'Drive cone',0,0,137,zAxis)
  const spindle=group(root,'Steam spindle',bed.x,bed.y,bed.z)
  place(spindle,new T.Mesh(cone,brass),'Driven cone',0,12,0)
  rod(spindle,'Output quill',steel,0,31.5,0,2,31)
  // The last five millimetres contain the ideal dwell coupling.
  rod(root,'Index case',iron,bed.x,-2.5,125,4,5,undefined,1.3)
  const output=rod(root,'Index output',steel,bed.x,-2.5,125,1.3,5)
  rod(root,'Deck bearing',brass,bed.x,-16.75,125,4,23.5,undefined,2)
  rod(root,'Bearing flange',gold,bed.x,-29,125,6,2,undefined,2)
  const {throttle,needle,stem,spring}=supply(root)
  const vent=mist(root,248,23,258)
  const exhaust=bed.lanes.map(z=>mist(root,136,2,z+17))
  return {root,update(m,frame){
    const t=enginePose(m.phi),s=m.steam
    wheel.rotation.z=shaft.rotation.z=t.shaft
    spindle.rotation.y=t.spindle
    const cam=frame?.selector?.cam??frame?.bank?.cam
    output.rotation.y=(cam?.drive?.phase??m.phi)*pi/180
    for(const [i,u] of units.entries()){
      const c=t.cylinders[i]
      u.crank.rotation.z=c.angle
      u.line.rotation.z=c.tilt
      u.piston.position.x=-c.length
      exhaust[i](s.elapsed+i/2,s.valve*Math.abs(c.arm)/bed.throw)
    }
    throttle.rotation.z=(1-s.valve)*pi/2
    needle.rotation.z=(.75-1.5*s.pressure)*pi
    stem.position.y=6+3*s.lift
    spring.position.y=7+3*s.lift
    spring.scale.y=1-s.lift/3
    vent(s.elapsed,s.lift)
  }}
}
