// [CONCEIVED] Sixteen travelling keys, thirty-two fixed-height shoes.
// Each shoe is one rigid dogleg, fanning out to a rack's backing strip.
import {Mesh,BoxGeometry,CylinderGeometry} from 'three'
import {rackGeometry,gearGeometry} from './gears.js'
import {tooth,pitch,rackPreload} from '../core/contact.js'
import {selector as D} from '../core/decade.js'
import {height} from '../core/transmission.js'

export function buildDecade({root,instances,cube,iron,steel,brass,copper,rim,amber}){
  const parts=[]
  function batch(name,material,count){
    const put=instances(cube,material,count,'Decade '+name)
    parts.push(put.batch)
    const set=(i,x,y,z,w,h,d,shear=0)=>put(i,x,y,z,0,w,h,d,shear)
    set.highlight=(i,on)=>{put.batch.setColorAt(i,on?amber.color:steel.color);put.batch.instanceColor.needsUpdate=true}
    return set
  }
  function single(name,geometry,material,x,y,z){
    const obj=new Mesh(geometry,material)
    obj.name='Decade '+name
    obj.position.set(x,y,z)
    parts.push(obj)
    root.add(obj)
    return obj
  }
  // The gear plane is vertical. Local rack X is world Y, local Z is
  // world X and the pinion axle points out of the machine along Z.
  const rack=single('lift rack',rackGeometry({teeth:25}),brass,-21,84,74)
  rack.rotation.set(Math.PI/2,Math.PI/2,0)
  const axisY=84+10*pitch
  const gears=[-1,1].map(side=>single('pinion',gearGeometry({depth:1.48,bore:2}),
    side===1?rim:brass,-31,axisY,74+side*.76))
  const disc=(name,metal,r,z,h)=>{
    const mesh=single(name,new CylinderGeometry(r,r,h,40),metal,-31,axisY,z)
    mesh.rotation.x=Math.PI/2
    return mesh
  }
  const shaft=disc('spindle',steel,2,74.25,3.5)
  const output=disc('driven plate',copper,5,76.25,.5)
  const clutch=disc('driver',rim,5,77.75,.5)
  const hub=disc('input',steel,4,78.3,.6)
  single('bearing plate',new BoxGeometry(14,170,.4),iron,-31,85,78.8)
  const frame=batch('standards',iron,7)
  const guides=batch('shoe guides',steel,64)
  const keys=batch('keys',brass,16)
  const carriage=batch('carrier',copper,2)
  const slots=batch('key guides',rim,17)
  const comb=batch('index teeth',rim,18)
  const bolt=batch('bolt',amber,2)
  const shoes=batch('shoes',copper,32)
  const webs=batch('fans',brass,32)
  const rodFinish=steel.clone()
  rodFinish.color.setHex(0xffffff)
  const rods=batch('stop rods',rodFinish,32)
  const heels=batch('heels',steel,32)
  const bail=batch('return bail',rim,2)
  const teeth=batch('lock teeth',rim,320)
  const bars=batch('lock comb',brass,33)
  const rail=batch('zero rail',steel,1)
  frame(0,-37,144,71,4,288,1.8)
  frame(1,-37,131,75.25,1,6,6.7)
  frame(2,-37,163,75.25,1,6,6.7)
  frame(3,69,140,70,3,280,2)
  frame(4,69,274,68,3,4,2)
  frame(5,69,5,68,3,4,2)
  frame(6,-2,70.25,74,2,140.5,3)
  rail(0,3,134,70.5,2,268,1)
  for(let i=0;i<32;i++){
    const y=D.base+i*D.spacing
    for(const side of [-1,1])guides(2*i+(side+1)/2,35.75,y+side*1.4,70,63.5,.8,2)
  }
  return (t,s,hide)=>{
    for(const p of parts)p.visible=!hide
    if(hide)return
    const lift=t.selector?.lift??s.lift
    const travel=t.selector?.withdrawn??0
    const seat=t.selector?.clutch??0
    const bank=t.bank
    rack.position.y=84+lift
    for(const [i,gear] of gears.entries()){
      gear.rotation.set(Math.PI/2,tooth/2+lift/D.radius+(2*i-1)*rackPreload,0)
    }
    for(const part of [shaft,output])part.rotation.y=lift/D.radius
    for(const part of [clutch,hub])part.rotation.y=t.selector?.drive.angle??0
    clutch.position.z=77.75-seat
    hub.scale.y=1+seat/.6
    hub.position.z=78.3-seat/2
    carriage(0,-24,74+lift,71.25,22,132,2.5)
    carriage(1,-14.75,84+lift,74,3.5,25*pitch,3)
    for(let i=0;i<18;i++){
      const y=D.base+lift+i*D.spacing
      comb(i,-10.5,y-4,74,5,5,3)
      if(i<17)slots(i,-24,y-4,69,22,6.4,2)
      if(i<16)keys(i,-48.25+(bank?.keys[i]??0),y,69,104.5,1.6,2)
    }
    bolt(0,-6+travel,142,74,12,3,3)
    bolt(1,1+travel,142,74,2,5,3)
    const x=D.face+(bank?.bail??D.park)
    bail(0,x-1,139,71.5,2,266,1)
    bail(1,(x+69)/2,271,71.5,69-x,2,1)
    const release=2.5*(1-(bank?.lock??0))
    bars(32,68,136+release,67.5,2,258,1)
    for(let i=0;i<32;i++){
      const y=D.base+i*D.spacing,top=i>=16
      const start=D.face+(bank?.limits[i]??D.park)
      const end=start+D.ends[Number(top)]-D.face
      const h=height(i%16)
      shoes(i,start+1,y,69,2,2,6)
      // The sheared web stays parallel to X as its shoe moves. Its
      // end faces remain vertical and flush with the shoe and rod.
      webs(i,start+1,(y+h)/2,top?78.5:56.5,2,1.4,top?13:19,top?h-y:y-h)
      heels(i,start+1,h,top?85.5:44.25,2,1.4,top?1:5.5)
      rods(i,(start+2+end)/2,h,top?86.75:40.75,start+2-end,1.4,1.5)
      rods.highlight(i,bank?.lock===1&&bank.limits[i]>0)
      bars(i,36.5,y+1.75+release,67.5,61,1.5,1)
      for(let k=0;k<10;k++)teeth(10*i+k,6.75+k*pitch,y+release,67.5,1.5,2,1)
    }
  }
}
