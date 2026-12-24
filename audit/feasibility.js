// [CONCEIVED] Kinematic screening, no force or material assumptions.
// Dimensions are mm and degrees. rpm is independent of UI time scaling.
import {flankRelief} from '../core/contact.js'
import {drivers,pinion,mod,slideLoss} from '../core/gearing.js'
import {slot,blade,leverage} from '../core/pitch-lock.js'
import {sequencing,selectorCuts} from '../core/actuator.js'
import {profiles,nose,park,baseCircle,buffer,searchStroke} from '../core/decoder-power.js'
import {cams} from '../core/barrel-drive.js'

export function motion(travel,span,rpm){
  if(![travel,span,rpm].every(v=>Number.isFinite(v)&&v>0))throw RangeError('Positive travel, span and rpm required')
  // d/L = 3u² - 2u³. Derivative extrema at u=.5 and u=0,1.
  const seconds=span/(6*rpm)
  return {travel,span,seconds,peakMmSec:1.5*travel/seconds,peakMS2:.006*travel/seconds**2}
}
export function lostMotion(teeth){
  // Rack has no relief. Each pinion loses one relief on each
  // flank. All later meshes have relief on BOTH members.
  const h=flankRelief(mod)
  return teeth.reduce((gap,n)=>gap*n/pinion+4*h,2*h)
}
function slope(c){
  const radii=c.cut??c.radii,da=2*Math.PI/(radii.length-1)
  let worst=0
  for(let i=1;i<radii.length;i++){
    const a=Math.max(radii[i],radii[i-1]),b=Math.min(radii[i],radii[i-1])
    if(a!==b)worst=Math.max(worst,(a-b*Math.cos(da))/(b*Math.sin(da)))
  }
  return Math.atan(worst)*180/Math.PI
}
// One-sided derivative of the actual cam chord at the instant the sprung
// nose of a searching gauge first meets a stationary address pin.
// Peak deceleration on the cushion. The crossbar follows 3u² - 2u³ and
// travels 2b while the gauge closes b, at a speed falling evenly to rest.
function arrest(contact,stroke,seconds){
  let worst=0
  for(let u=0;u<=1;u+=1/4096){
    const over=stroke*u*u*(3-2*u)-contact
    if(over<0||over>2*buffer)continue
    const v=6*stroke*u*(1-u)/seconds,a=6*stroke*(1-2*u)/seconds**2
    worst=Math.max(worst,(v*v/(2*buffer)-a*(1-over/(2*buffer)))/1000)
  }
  return worst
}
function approaches(bank,rpm){
  const c=profiles[3+bank],{cut,gain,count}=c
  const [start,end]=sequencing[bank].search,step=2*Math.PI/count
  const results=[]
  for(let address=0;address<=28;address++){
    const mm=park-nose(address)-buffer
    const r=baseCircle+mm/gain
    let i=start*count/360
    while(i<end*count/360&&cut[i+1]<r)i++
    if(i>=end*count/360)throw Error('Gauge out of range')
    const a=cut[i],b=cut[i+1]
    // 1/r = cos(t)/a + q sin(t), t measured from the lower vertex.
    const q=(1/b-Math.cos(step)/a)/Math.sin(step)
    let lo=0,hi=step
    for(let k=0;k<40;k++){
      const t=(lo+hi)/2
      if(Math.cos(t)/a+q*Math.sin(t)>1/r)lo=t
      else hi=t
    }
    const rate=gain*r*r*(Math.sin(hi)/a-q*Math.cos(hi))
    const mmSec=rate*rpm*Math.PI/30
    const stopMS2=arrest(mm,searchStroke,(end-start)/(6*rpm))
    results.push({address,mm,degrees:360*i/count+hi*180/Math.PI,mmSec,stopMS2})
  }
  const most=k=>results.reduce((p,v)=>p[k]>v[k]?p:v)
  return {id:c.id,fastest:most('mmSec'),hardest:most('stopMS2'),results}
}
export function review(rpm=1){
  const [early,late]=sequencing
  const moves=[
    ['entry key setting',24,early.signal],['early fence',12,early.press],['early tappet',2,early.tap],
    ['early search',searchStroke,early.search],['late pilot setting',18,late.signal],['late fence',9,late.press],
    ['late tappet',2,late.tap],['late search',searchStroke,late.search],['fork input',2,cams[1].timing],
    ['slide reset',2.5,[357.125,357.5,357.125,357.5]],
    ['clamp',1,[356.75,357.125,359,359.375]],['tray',5,[0,5,357.5,359]],
    ['bail',2,[0,5,355,356]],['bail release',2,[356,356.75,359.375,360]],
    ['early lock',.07*leverage,early.lock],['late lock',.07*leverage,late.lock]
  ]
  const strokes=moves.map(([name,mm,[a,b,c,d]])=>({name,...motion(mm,Math.min(b-a,d-c),rpm)}))
  const winders=profiles.map(({id,stroke,gain},i)=>{
    const lost=lostMotion(drivers[i])
    return {id,gain,lift:stroke/gain,lost,freeStroke:stroke-lost,lossPercent:100*lost/stroke}
  })
  // The shoe is held to the scale and the scale to the frame, so the lower
  // blade can meet the free play of both slides in opposite senses.
  const slides=[0,1].map(i=>{
    const lost=slideLoss(i),pitch=i?1.25:.46875
    return {bank:i,lost,pitch,slot,tip:2*blade.tip,captureMargin:slot/2-blade.tip-2*lost,
      registrationDegrees:lost*11.25/pitch}
  })
  return {rpm,strokes,winders,slides,approaches:[0,1].map(k=>approaches(k,rpm)),
    pressureDegrees:Object.fromEntries([...profiles,...selectorCuts,...cams].map(c=>[c.name??c.id,slope(c)])),
    previous:{lateFence:motion(9,.125,rpm),sign:motion(3,.0625,rpm),
      clamp:lostMotion([80,80,40]),conditional:lostMotion([80,80,90])}}
}
