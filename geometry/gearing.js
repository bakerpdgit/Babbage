// [CONCEIVED] Open compound trains and two spur-planet differentials.
// Local tooth zero lies on +Y. All pinions use the same 30° cutter.
import {gearGeometry,rackGeometry} from './gears.js'
import {change,reelY,cageY,orbit,spread,mod,pinion} from '../core/gearing.js'
const pi=Math.PI
const blanks=new Map()
function gear(piece,name,metal,x,y,z,n,m,depth,axis=2,clock=0){
  const key=[n,m,depth].join('/')
  if(!blanks.has(key))blanks.set(key,gearGeometry({teeth:n,module:m,depth,bore:.22,segments:6}).rotateX(-pi/2))
  const o=piece('power',name,blanks.get(key),metal,x,y,z)
  if(axis===0){o.rotation.order='YXZ';o.rotation.y=pi/2}
  o.userData.wheel={n,m,depth,axis,clock}
  return (angle,dy=0,dx=0)=>{
    o.rotation.z=angle+clock
    o.position.set(x+dx,y+dy,z)
  }
}

export function winder({box,pin,piece,collar,conduit},{iron,rim,copper,brass,steel},c,i,route){
  const {id,x}=c
  const rack=piece('power','Rack '+id,rackGeometry({teeth:21,depth:7}),steel,x,311.2,90)
  rack.rotation.set(pi/2,-pi/2,0,'YXZ')
  rack.scale.setScalar(.05)
  const heel=box('Rack heel '+id,brass,x,311,0,.5,.5,.6)
  box('Rack bed '+id,iron,x,310.725,91.9,.48,.5,4.4)
  box('Rack leg '+id,iron,x,308.2375,91.9,.48,4.475,2)
  let y=312.2
  const stages=[]
  for(let j=0;j<4;j++){
    const a=x+j*.8,label=id+'.'+j
    const small=gear(piece,'Pinion '+label,rim,a,y,90,pinion,mod,.36,0,pi/pinion)
    const large=j===3?null:gear(piece,'Driver '+label,brass,a+.8,y,90,c.teeth[j],mod,.36,0)
    const shaft=pin('Arbor '+label,steel,a+(j===3?.2:.4),y,90,.22,j===3?.76:1.16,0)
    collar('power','Arbor bush '+label,copper,a+.4,y,90,.42,.22,.28,0)
    box('Arbor stay '+label,iron,a+.4,y,93.21,.28,.45,5.58)
    box('Arbor column '+label,iron,a+.4,(y+306)/2,96.2,.28,y-306,.4)
    box('Arbor foot '+label,iron,a+.4,305.5,94.95,.28,1,2.9)
    stages.push(t=>{
      shaft.rotation.y=t
      small(t)
      if(large)large(t)
    })
    if(large)y+=(c.teeth[j]+pinion)*mod/2
  }
  const drum=pin('Winder '+id,copper,x+3.45,y,90,.84,.94,0)
  const witness=box('Winder mark '+id,rim,x+4,y,90,.16,.16,.68)
  witness.userData.sweep={x:x+4,y,z:90,r:.84,axis:0,depth:.16}
  conduit('power','Cord '+id,[[x+3.45,y+1,90],[x+3.45,y+1,100],[x,y+1,100],[x,311,100],...route],.16,1.4)
  return d=>{
    const {turns,lift}=d.gear.trains[i]
    rack.position.z=90+lift
    heel.position.z=rack.position.z-1.05*pi-.3
    stages.forEach((set,k)=>set(turns[k]))
    const a=turns[3]
    drum.rotation.y=witness.rotation.x=a
    witness.position.set(x+4,y-.4*Math.sin(a),90+.4*Math.cos(a))
    return heel.position.z-.3
  }
}

// Two axially staggered planets mesh each other across the central
// seam. Solve the three mesh phases in sequence in the carrier frame.
const a=-spread/2,b=spread/2
const p0=(48*a+pi)/16,p1=(32*pi/2+pi-16*p0)/16
const s1=(48*b+pi-16*p1)/32
export function differentialCase({box,pin,piece,collar,conduit},{iron,copper,brass,rim,steel,amber}){
  const wheel=(...args)=>gear(piece,...args)
  const tube=(n,path)=>conduit('power','Cord '+n,path,.25,1)
  const inputs=['origin','selected','zero'].map((id,i)=>{
    const y=reelY[i],z=i?63:83
    const shaft=pin('Input spindle '+id,steel,250,y,74.5,.22,27,2)
    const gears=change.map(([n],k)=>wheel('Winding gear '+i+'.'+k,k?copper:brass,250,y,z+2*k,n,.2,.8))
    const reel=pin('Reel '+id,i===1?copper:brass,250,y,89,1.55,2,2)
    const spot=pin('Reel stud '+id,rim,250,y,90.1,.28,.2,2)
    collar('power','Reel bush '+id,iron,250,y,61.5,.8,.22,1)
    return g=>{
      const t=g.reels[i]
      for(const set of gears)set(t)
      shaft.rotation.y=reel.rotation.y=t
      spot.position.set(250+Math.cos(t),y+Math.sin(t),90.1)
    }
  })
  box('Differential',iron,250,418,60,6,44,2)
  box('Case extension',iron,240,398,66.75,28,2,2.5)
  box('Case upright',iron,250,396.7,63.25,3,1.4,4.5)
  // The front sun shafts have their own outboard bearings. The
  // projecting input capstans run through the same bridge.
  box('Headstock',iron,246,420,86.8,1,36,1)
  box('Headstock leg',iron,246,397.5,77.65,1,1,19.3)
  box('Headstock rise',iron,246,400,86.8,1,4,1)
  for(const [j,h] of [...reelY,...cageY].entries()){
    collar('power','Front bush '+j,brass,250,h,86.8,.8,.22,.4)
    box('Front stay '+j,iron,247.85,h,86.8,2.7,.5,.4)
  }
  const stages=cageY.map((y,i)=>{
    const id=i?'shoe':'datum'
    const inputs=[0,i?1:2].map((index,j)=>{
      const label=id+'.'+j,z=j?63:83
      const bearing=pin('Sun shaft '+label,steel,250,y,j?66.15:79.85,.22,j?10.3:14.3,2)
      const sun=wheel('Sun '+label,brass,250,y,j?70.8:73.2,32,.15,1,2,j?s1:0)
      const gears=change.map(([,n],k)=>wheel('Change '+label+'.'+k,k?brass:copper,250,y,z+2*k,n,.2,.8,2,pi/n))
      const sleeve=collar('power','Clutch '+label,rim,250,y,z+1,.7,.22,.6)
      const faces=[-1,1].map(j=>collar('power','Clutch flange '+label+' '+j,copper,250,y,z+1+j*.2,.95,.7,.2))
      if(j)collar('power','Sun bush '+id,iron,250,y,61.5,.8,.22,1)
      return (g,bank,seat)=>{
        const t=g.stages[i].suns[j]
        bearing.rotation.y=t
        sun(t)
        gears.forEach((set,k)=>set(g.free[index][k]))
        sleeve.position.z=z+1+seat
        for(const [k,o] of faces.entries()){
          o.position.z=sleeve.position.z+(k? .2:-.2)
          o.rotation.z=t
        }
        sleeve.rotation.z=t
        sleeve.material=Math.abs(seat)>.299?amber:steel
      }
    })
    const planets=[a,b].map((angle,j)=>{
      const label=id+'.'+j
      const planet=wheel('Planet '+label,rim,250,y,j?71.4:72.6,16,.15,2.25,2,j?p1:p0)
      const stud=pin('Planet pin '+label,steel,250,y,j?72.6375:73.2375,.22,j?4.725:3.525,2)
      const arm=box('Carrier arm '+label,copper,250,y,75.25,.5,.5,.5)
      arm.scale.y=orbit-.9
      for(const o of [arm,stud])o.userData.sweep={x:250,y,z:o.position.z,r:orbit+.26,axis:2,depth:o===arm?.5:stud.scale.y}
      return stage=>{
        const v=angle+stage.carrier,x=-Math.sin(v),h=Math.cos(v)
        planet(stage.planets[j],orbit*h,orbit*x)
        stud.position.set(250+orbit*x,y+orbit*h,stud.position.z)
        arm.position.set(250+(orbit+.9)*x/2,y+(orbit+.9)*h/2,75.25)
        arm.rotation.z=v
      }
    })
    const hub=collar('power','Carrier '+id,brass,250,y,76,.9,.22,2.5)
    const drum=collar('power','Payout '+id,copper,250,y,78.25,1.55,.22,2)
    const mark=pin('Carrier mark '+id,rim,250,y,79.35,.25,.2,2)
    const lane=i?241:237,h=i?394:396
    tube('out '+id,[[233,h,66.75],[lane,h,66.75],[lane,h,78.25],[lane,y+1.8,78.25],[250,y+1.8,78.25]])
    return d=>{
      const stage=d.gearing.stages[i]
      for(const set of inputs)set(d.gearing,d.bank,d.valve.power.clutch.shift)
      for(const set of planets)set(stage)
      const t=stage.carrier
      hub.rotation.z=drum.rotation.z=t
      mark.position.set(250+Math.cos(t),y+Math.sin(t),79.35)
    }
  })
  return d=>{
    for(const set of inputs)set(d.gearing)
    for(const set of stages)set(d)
  }
}
