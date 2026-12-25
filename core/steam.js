// [CONCEIVED] Two double-acting oscillating cylinders. Looking from +Z,
// the crankshaft turns clockwise and drives the vertical spindle through
// equal pitch cones. Pressure is a dimensionless exhibit variable.
import {MechanicalFault} from './fault.js'

export const bed={x:24,y:-52,z:125,wheel:252,rim:58,throw:16,span:112,
  lanes:[218,286],pitch:16}
const rad=Math.PI/180
export const crankAngle=phi=>-phi*rad
export function enginePose(phi){
  const cylinders=bed.lanes.map((z,i)=>{
    const angle=-phi*rad+i*Math.PI/2
    const x=bed.throw*Math.cos(angle),y=bed.throw*Math.sin(angle)
    const length=Math.hypot(bed.span-x,y)
    // Perpendicular distance from shaft to line of action. At each
    // dead centre the port reverses and the other cylinder carries it.
    const arm=-bed.span*y/length
    return {z,angle,x,y,length,tilt:Math.atan2(-y,bed.span-x),arm}
  })
  return {cylinders,shaft:crankAngle(phi),spindle:phi*rad,
    leverage:Math.abs(cylinders[0].arm)+Math.abs(cylinders[1].arm)}
}

// A missing pipe, or a cylinder open at one end, lets the pressure go. Any
// other missing link leaves the spindle at rest.
const steamway=['regulator','manifold','rearRod','frontRod'],train=['crank','bearings','shaft','cones','spindle','indexer']
export class SteamDrive {
  constructor(remove=[]){
    this.remove=remove
    this.pressure=.72
    this.valve=0
    this.lift=0
    this.tripped=false
    this.coast=0 // degrees which the flywheel has still to carry
    this.firing=false
    this.venting=false
    this.elapsed=0
  }
  get active(){return this.firing||this.venting||this.lift>0}
  close(){this.valve=0}
  // The series trip remains seated even when the operator calls for
  // admission. Manual barring and pin release are in limits.js.
  // The pin behind the stem holds the valve shut. The flywheel then carries
  // the shaft on to its rest.
  trip(stroke,coast=0){
    const holds=!['tripPin','pinGuide','pinSpring'].some(k=>this.remove.includes('train.'+k))
    if(stroke>=2&&holds){
      this.tripped=true
      this.coast=this.remove.includes('steam.flywheel')?0:coast
      this.close()
    }
    return this.tripped
  }
  // The damper banks the fire after blowdown. Idle time can move
  // the gauge and safety valve, never the locked crankshaft.
  update(seconds,admit){
    if(this.tripped)admit=false
    if(admit)this.firing=true
    else this.close()
    if(!this.active)return 0
    const initial=this.valve
    this.elapsed+=seconds
    for(let t=seconds;t>0;t-=.02){
      const dt=Math.min(t,.02)
      if(admit)this.valve=Math.min(1,this.valve+dt*4)
      const heat=this.firing ? .105 : 0
      const draw=this.valve*this.pressure*.16
      this.pressure+=dt*(heat-draw-this.lift*.32)
      if(this.pressure>=.9)this.venting=true
      if(this.venting&&this.pressure<=.74){
        this.venting=false
        this.firing=admit
      }
      const target=this.venting?1:0
      this.lift+=Math.max(-dt*5,Math.min(dt*5,target-this.lift))
    }
    // Average admission during opening, including the fully open
    // part of a frame that straddles the stop.
    if(!admit||!seconds)return 0
    const rise=Math.min(seconds,(1-initial)/4)
    return (rise*(initial+2*rise)+(seconds-rise))/seconds
  }
  // What is left of a step when the valve shuts in the middle of it.
  carry(degrees){
    const angle=Math.min(degrees,this.coast)
    this.coast-=angle
    return angle
  }
  // Continuous running uses regulated admission. Manual steps, replay
  // and Turbo use a metered pulse with an exact stop at the requested
  // detent. No wall time passes in those modes.
  transmit(phi,degrees,pulse,opening=this.valve){
    if(!degrees)return 0
    if(this.coast)return this.carry(degrees)
    if(this.tripped)throw new MechanicalFault(phi,'steam supply','engine','Trip valve shut','interlock')
    const admission=pulse?1:Math.min(this.valve,opening)
    if(!admission)return 0
    const lost=list=>list.some(part=>this.remove.includes('steam.'+part))
    const effort=lost(steamway)?0:enginePose(phi).leverage*this.pressure*admission
    if(!(effort>0))throw new MechanicalFault(phi,'steam pressure','crank','No driving effort','interlock')
    if(lost(train))throw new MechanicalFault(phi,'input spindle','engine','The engine turns nothing','interlock')
    const crank=-degrees*admission
    // A friction pair, with no slip at the common generator.
    return -(crank*bed.pitch)/bed.pitch
  }
}
