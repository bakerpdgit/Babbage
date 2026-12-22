import {gearGeometry,sectorGeometry,sectorPreload,rackGeometry,rackPreload} from './gears.js'
import {carriage as C,follower} from '../core/mill.js'
import {height,stations} from '../core/transmission.js'
import {tooth} from '../core/contact.js'

// [CONCEIVED] Compact carriage alongside the accumulator. The follower
// arms pass above both collar pins and below the next transfer pinion.
export function buildMill({instances,cube,round,sleeve,iron,brass,rim,steel,copper,amber}){
  const banks=[stations.find(s=>s.id==='A'),stations.find(s=>s.id==='P'),{id:'P',x:-140,z:100,offset:16}]
  const sets=[]
  function batch(name,metal,count,geometry=cube){
    const put=instances(geometry,metal,count*3,'Mill '+name)
    const set={put,count:0}
    sets.push(set)
    return (...args)=>put(set.count++,...args)
  }
  const ring=batch('carry rings',brass,16,gearGeometry({depth:1,segments:12}))
  const sector=batch('split sectors',rim,32,sectorGeometry({depth:.48}))
  const pins=batch('warning pins',copper,16,round)
  const rollers=batch('followers',steel,48,round)
  const stems=batch('feeler arms',brass,48)
  const guides=batch('guides',iron,288)
  const flags=batch('warnings',amber,16)
  const carriers=batch('carriers',brass,64)
  const pivot=batch('journals',steel,16,round)
  const crank=batch('cranks',copper,32)
  const wrist=batch('crank pins',rim,32,round)
  const links=batch('couplers',steel,16)
  const sliders=batch('coupler sleeves',brass,80)
  const wires=batch('wires',steel,17,round)
  const bridges=batch('bridges',rim,16,round)
  const shoes=batch('lifting pieces',brass,64)
  const keys=batch('keys',copper,16)
  const rail=batch('uprights',iron,2,round)
  const bush=batch('wire bushes',brass,16,sleeve(.7,1.05,1))
  const bail=batch('bail',brass,1,round)
  const bearings=batch('bushes',rim,16,sleeve(1.1,2,1.6))
  const lights=batch('key caps',amber,16)
  const relay=batch('relay',copper,4)
  const upperRack=batch('upper drive rack',brass,1,rackGeometry({teeth:25}))
  const gear=batch('upper pinion',rim,1,gearGeometry({depth:1.48,segments:12,bore:2.2}))
  const upperBars=batch('upper bars',steel,6)
  const upperSeats=batch('upper shoes',copper,32)
  const journal=batch('upper shaft',steel,1,round)
  const backbone=batch('upper spine',iron,1)
  function product(t,displacement,isolated){
    const lift=t?.rows[15].wire??0
    // Translate the wire position around the split bank, retaining its
    // sense of lift. Both ends move vertically by the same amount.
    relay(-182,278+lift,71,0,1.3,6,1.3)
    relay(-166,281.75+lift,71,0,33.5,1.5,1.5)
    relay(-150,281.75+lift,98.75,0,1.5,1.5,54)
    relay(-150,142+lift,125,0,1.5,278,1.5)
    relay(-140,2.25+lift,125,0,21.5,1.5,1.5)
    relay(-130,2.25+lift,121,0,1.5,1.5,6.5)
    relay(-128,2.25+lift,117,0,5.5,1.5,1.5)
    if(isolated)return
    // Second phase-locked takeoff behind the upper bank.
    const dx=t?.drive.x??0
    const cx=-140+dx
    upperRack(cx,308,81)
    // Keep the spine left of the P-low feelers even at full draw.
    const reach=120
    backbone(cx-reach,161,81,0,2.9,297,5)
    upperBars(cx-(reach+1.5+25*Math.PI)/2,308,84.5,0,reach+1.5-25*Math.PI,3,2)
    journal(-140,301,71,2,15,2)
    for(const side of [-1,1])gear(-140,308+side*.76,71,tooth/2+dx/10+side*rackPreload)
    for(let i=0;i<16;i++){
      const y=height(i),sx=-140+displacement(16+i)
      upperBars(cx-(reach-80)/2,y+6,81,0,157.1+reach-80,3,4)
      upperSeats(sx,y,83.25,0,7,3,4.5)
      upperSeats(sx,y+3,81,0,8,3,7)
      upperSeats(sx,y+8,81,0,8,1,7)
      for(const side of [-1,1])upperSeats(sx,y+6,81+2.75*side,0,8,3,1.5)
    }
  }
  return function update(t,values,cut,only,axis,displacement){
    for(const s of sets)s.count=0
    if(!cut&&only!=='A')product(axis==='P'&&(t.mechanism||t.resetting)?t:null,displacement,only==='P')
    for(const {x,z,id,offset=0} of banks){
      if(cut||only&&id!==only)continue
      const frame=axis===id&&t.mechanism?t.rows:null
      const turn=frame?t.mechanism.bail:0
      const ax=x+33,wx=x+14,wz=z+17
      bail(ax,143,z,turn,1.25,286)
      rail(x+32,143,z+21,0,1.25,286)
      rail(x+14,143,z+21,0,1.25,286)
      // Foot of the first rod is held at its lower detent.
      wires(wx,offset?11+(frame?.[16].incoming??0):9.5,wz,0,.65,offset?16:19)
      for(let i=0;i<16;i++){
        const r=frame?.[i+offset],y=height(i),angle=values[id][i+offset]*tooth
        const travel=C.throw*(r?.mesh??0),cx=x+25-travel
        const pinAngle=angle+tooth/2
        ring(x,y+4.8,z,angle+tooth/2)
        pins(x+C.orbit*Math.cos(pinAngle),y+12.65,z-C.orbit*Math.sin(pinAngle),0,C.pin,.9)
        for(const side of [-1,0,1]){
          const theta=side*tooth/2
          const reach=follower(pinAngle-theta)
          const c=Math.cos(theta),s=Math.sin(theta)
          rollers(x+c*reach,y+13,z-s*reach,0,C.roller,1.6)
          stems(x+c*(reach+4.5),y+13.99,z-s*(reach+4.5),theta+Math.PI/2,.7,.38,9)
          guides(x+16*c,y+13.5,z-16*s,theta+Math.PI/2,1.15,.6,2)
        }
        guides(x+16,y+12.95,z,0,1.3,.5,12)
        guides(x+16,y+12.95,z+11,0,1.3,.5,10)
        guides(x+18.3,y+12.95,z+10,0,3.3,.5,1.3)
        guides(x+20.6,y+12.95,z+15,0,1.3,.5,11.3)
        // When the latch is released a returning pin can still displace
        // the warning shoe without initiating a second carriage.
        const warning=Math.max(follower(pinAngle)-C.rest,.65*(r?.warning??0))
        flags(x+16.75+warning,y+14,z,0,1,.4,1)
        // A wire reaches to the next gap. A transverse bridge closes
        // that gap only while the propagation probe bears on its pin.
        const wire=r?.wire??0,lift=r?.incoming??0
        wires(wx,y+19+wire,wz,0,.65,12)
        bridges(wx+3*(1-(r?.bridge??0)),y+11+(r?.aligned?lift:0),wz,0,.65,4)
        bush(wx,y+1,wz)
        guides(x+23,y+.8,z+21,0,15.5,1.1,1.6)
        guides(wx,y+1,z+18.9,0,1.6,1,1.7)
        guides(x+17,y+11,z+19.6,0,1.2,5,1.8)
        guides(x+15.5,y+10,z+18,0,4,.8,.7)
        shoes(wx,y+13.4+wire,z+15.55,0,1,.8,1.6)
        shoes(wx,y+12.5+(r?.tripped?wire:0),z+15.1,0,.9,1,1)
        shoes(x+19.825,y+2.6+lift,wz,0,10.35,.8,1.2)
        shoes(x+25,y+3.75+lift,wz,0,1.2,1.5,1.2)
        keys(cx,y+5.5+(r?.key??0),wz,0,1.2,2,1.2)
        lights(cx,y+6.7+(r?.key??0),wz,0,1.2,.4,1.2)
        guides(x+21.8,y+6.05,wz,0,5,.9,1.5)
        guides(x+21.8,y+6.05,z+19.1,0,1.4,.9,2.7)
        // Journal and crank form a parallel pair with the common bail.
        // Each telescoping link changes length only on the dwell.
        for(const side of [-1,1])
          sector(cx,y+4.8+side*.26,z,turn+side*sectorPreload)
        pivot(cx,y+7,z,turn,1,3.4)
        bearings(cx,y+7.5,z)
        carriers(cx,y+7.5,z+9.2,0,1.8,1.6,14.4)
        carriers(cx+4.5,y+7.5,z+14,0,7.2,1.6,1.5)
        for(const top of [6.35,8.65]){
          guides(x+32,y+top,z+16.875,0,1.8,.7,5.75)
          guides(x+27.55,y+top,z+14,0,7.1,.7,1.5)
        }
        const dx=4*Math.sin(turn),dz=4*Math.cos(turn)
        for(const centre of [cx,ax]){
          crank(centre+dx/2,y+9.1,z+dz/2,turn,1.5,.8,4)
          wrist(centre+dx,y+10,z+dz,0,.6,1)
        }
        links(cx+3.5+dx,y+11,z+dz,0,7,1,.9)
        for(const side of [-1,1]){
          sliders(ax+dx-4,y+11+side*.6,z+dz,0,6,.2,1.3)
          sliders(ax+dx-4,y+11,z+dz+side*.55,0,6,1,.2)
        }
        sliders(ax+dx-.25,y+11,z+dz,0,1.5,1,1.3)
      }
    }
    for(const s of sets)s.put.batch.count=s.count
  }
}
