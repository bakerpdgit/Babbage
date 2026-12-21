// [CONCEIVED] Millimetres, radians at joints, degrees at the handwheel.
// All cams rotate on one keyed shaft. The base dimension is the pitch
// radius to the roller centre. Metal is the inward normal offset of that
// pitch curve, not a radial subtraction on the sloping parts of the cam.
import {tooth} from './kinematics.js'
import {MechanicalFault} from './fault.js'

export const rad=Math.PI/180
export const head={height:178, beltZ:44.9, pulley:8, radius:27, width:2.4,
  springSeat:46, springFree:13, springSolid:4, springRate:1.6, guide:33}
function track(name,z,stroke,angles,roller=.85){
  return {name,z,stroke,angles,roller}
}
export function cuts(reverse,restore){
  const d=reverse?20:0
  return [
    track('input',-10,.55,restore?[30,60,345,355]:[30,60,180,210]),
    track('output',19+d,.55,[30,60,180,210]),
    track('lift',35+d,2,[210,240,255,265]),
    track('selector',28+d,-5,[240,255,315,330]),
    track('bail',14+d,(reverse?-1:1)*5*Math.sin(tooth),[270,315,330,358]),
    track('insert',50+d,.75,[180,210,265,270],.45),
    track('release',42+d,1.5,[330,345,345,360])
  ]
}

// Cut a cubic rise and fall between two dwell arcs. Slope is dr/dθ.
export function surface(cut,degrees){
  const [a,b,c,d]=cut.angles
  let t=0,span=1
  if(degrees>=b&&degrees<=c)t=1
  else if(degrees>a&&degrees<b){span=b-a;t=(degrees-a)/span}
  else if(degrees>c&&degrees<d){span=c-d;t=(degrees-d)/span}
  const profile=t*t*(3-2*t)
  const rate=6*t*(1-t)/(span*rad)
  // Compensate the slotted bail arm so half stroke is exactly 18°.
  const rocker=cut.name==='bail'
  const radius=head.radius+cut.stroke*(rocker?Math.sin(tooth*profile)/Math.sin(tooth):profile)
  const slope=cut.stroke*rate*(rocker?tooth*Math.cos(tooth*profile)/Math.sin(tooth):1)
  const length=Math.hypot(radius,slope)
  const nx=radius/length,ny=slope/length
  return {x:radius-cut.roller*nx,y:-cut.roller*ny,nx,ny}
}

export function camRim(cut,step=.1){
  const rim=[]
  for(let i=0;i<Math.round(360/step);i++){
    const a=i*step, {x,y,nx,ny}=surface(cut,a)
    const c=Math.cos(a*rad),s=Math.sin(a*rad)
    // Mesh chords can cut across a concave flank by a fraction of a
    // micron. Relieve the displayed blank inward along the cutter normal.
    const tx=x-.00045*nx,ty=y-.00045*ny
    rim.push([tx*c+ty*s,ty*c-tx*s])
  }
  return rim
}

// The small disk on the lower collar is read with a radial roller. Its
// centre follows the outermost of the base circle and pin tangencies.
export const trip={base:10.85,arm:10.94,pin:.58,roller:.64,level:3.87}
export function feel(angle){
  const {base,arm,pin,roller}=trip
  const dx=arm*Math.cos(angle),dz=arm*Math.sin(angle)
  const reach=Math.sqrt(Math.max(0,(pin+roller)**2-dz*dz))
  const centre=Math.max(base+roller,dx+reach)
  const peak=arm+pin-base
  const rise=centre-base-roller
  return {centre,rise,stroke:rise/peak,atStop:rise>=peak-1e-10,
    gap:Math.hypot(centre-dx,dz)-pin-roller}
}

// Maximum follower excursion on the entire unwrapped rotation. The
// passage is bidirectional and cannot be skipped by a large time step.
export function sweepTrip(a,b){
  const turn=2*Math.PI
  const closest=Math.round((a+b)/(2*turn))*turn
  return feel(Math.min(Math.max(closest,Math.min(a,b)),Math.max(a,b)))
}

export function spring(id,phi,free,solid,length,rate){
  if(length<=solid || length>=free)throw new MechanicalFault(phi,id,'seat',
    length<=solid?'spring coil bind':'lost preload',length<=solid?'collision':'missing',length<=solid?length-solid:length-free)
  return {length,force:(free-length)*rate,clearance:length-solid}
}

export function follower(cut,degrees,phi=degrees){
  const {x,y,nx,ny}=surface(cut,degrees)
  // The translating guide constrains the roller to y=0. Solve contact
  // with the outer branch of the circle through the surface point.
  const centre=x+Math.sqrt(cut.roller**2-y*y)
  const travel=centre-head.radius
  const ratio=travel/cut.stroke
  const fraction=Math.round(ratio*1e12)/1e12
  // The selector follows a recessed cam. Its spring has to push against
  // all five possible return springs when the entire chain is selected.
  const preload=spring(cut.name+'Spring',phi,head.springFree,head.springSolid,
    head.springSeat-head.guide-travel-6,cut.name==='selector'?8:head.springRate)
  const gap=Math.hypot(centre-x,y)-cut.roller
  if(!Number.isFinite(fraction)||fraction<0||fraction>1||nx<=0||Math.abs(gap)>1e-8)
    throw new MechanicalFault(phi,cut.name+'Cam',cut.name+'Roller','follower lost contact','missing',gap)
  return {...cut,centre,travel:cut.stroke*fraction,fraction,gap,preload,pressure:Math.atan2(ny,nx)}
}

// A slotted right-angle crank. The two pins have a common angular
// displacement, but the slots absorb the other coordinate of each arc.
export function elbow(displacement,arm,other=arm){
  const angle=Math.asin(displacement/arm)
  return {angle,travel:other*Math.sin(angle),slip:arm*(1-Math.cos(angle))}
}

export function controlBank(crank,lead,phi,tracks,check){
  const shaft=crank.angle+lead*rad
  const beltTravel=head.pulley*shaft
  const phase=Math.max(0,Math.min(360,Math.round(beltTravel/head.pulley/rad*1e10)/1e10))
  check('belt','shaft');check('camshaft','belt')
  const cams={}
  for(const cut of tracks){
    const id=cut.name
    const f=follower(cut,phase,phi)
    if(phase>=cut.angles[0]){
      check(id+'Cam','camshaft')
      check(id+'Roller',id+'Cam')
      check(id+'Spring',id+'Roller','follower lost preload')
      check(id+'Rod',id+'Roller')
    }
    cams[id]=f
  }
  const full=(id)=>follower(cams[id],cams[id].angles[1]).travel
  const lift=elbow(cams.lift.travel,8).travel
  const selector=-cams.selector.travel
  const bail=Math.round(Math.asin(cams.bail.travel/5)/tooth*1e12)*tooth/1e12
  const bridge=elbow(cams.insert.travel,3,12).travel
  const peakLift=elbow(phase>=cams.lift.angles[1]?full('lift'):lift,8).travel
  const peakTurn=phase>=cams.bail.angles[1]?Math.asin(full('bail')/5):bail
  const reset=phase>=cams.release.angles[1]?1:cams.release.fraction
  return {phase,cams,beltTravel,lift,selector,bail,bridge,peakLift,peakTurn,reset}
}
