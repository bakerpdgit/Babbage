import {profiles} from '../core/decoder-power.js'
// [CONCEIVED] Register-shaft extension, graduated pilot rack and fork train.
// The lever rollers use exact cylindrical contact in the narrow phase.
import * as T from 'three'
import {selectorCuts} from '../core/actuator.js'
import {pilots} from '../core/decision.js'
import {cageY} from '../core/gearing.js'
const pi=Math.PI

function springBlank(){
  const path=new T.CatmullRomCurve3(Array.from({length:97},(_,i)=>
    new T.Vector3(.47*Math.cos(i*pi/8),i/96,.47*Math.sin(i*pi/8))))
  const g=new T.TubeGeometry(path,96,.055,6)
  g.computeBoundingBox()
  const {min,max}=g.boundingBox
  return g.translate(0,-min.y,0).scale(1,1/(max.y-min.y),1)
}

export function buildActuator({box,pin,piece,collar,conduit},{iron,steel,brass,copper,amber,rim},annularCam){
  const line=(name,points)=>conduit('power',name,points,.16,.8)
  const bush=(...args)=>collar('power',...args)
  const coil=springBlank()
  function spring(name,x,y,z,axis=1,r=1){
    const o=piece('power',name,coil,copper,x,y,z)
    if(axis===2)o.rotation.x=pi/2
    o.scale.set(r,1,r)
    o.userData.returnSpring=axis
    return (a,b)=>{
      o.position.setComponent(axis,a)
      o.scale.y=b-a
    }
  }
  function rod(o,a,b,axis=2){
    o.position.setComponent(axis,(a+b)/2)
    o.scale.y=b-a
  }

  // Four narrow discs sit in the gaps between the winding cams. A
  // withdrawn spacer clears even the crest of its unselected cam.
  const cams=selectorCuts.map((c,i)=>{
    const {id,x}=c
    const disk=piece('power','Pilot cam '+id,annularCam(c),c.bank?copper:brass,x,311,55)
    const nose=piece('power','Pilot knife '+id,new T.ConeGeometry(.25,1.5,12),steel,x,0,55)
    nose.rotation.z=pi
    const stem=pin('Pilot stem '+id,rim,x,0,55,.18,1.5)
    // Gravity keeps even an unloaded knife against the cam. Locate it
    // in a separate bush below the lowest position of the moving gate.
    bush('Knife guide '+id,brass,x,337.5,55,.47,.18,.6,1)
    box('Knife tie '+id,iron,x,337.5,54.19,.45,.4,.68)
    const block=box('Pilot gate '+id,copper,x,339,0,.9,2,.9)
    const core=pin('Gate pull '+id,steel,x,339,0,.14,1,2)
    bush('Gate gland '+id,brass,x,339,62,.5,.14,1)
    box('Gate support '+id,iron,x,342.5,62,.5,6,.6)
    const h=c.bank?334:323,z=c.bank?137:116.5,u=111+4*i
    const tail=pin('Gate tail '+id,steel,u,0,z,.13,1)
    line('Gate cable '+id,[[x,339,62.5],[x,339,68+i*2],[x,352+i*2,68+i*2],
      [u,352+i*2,68+i*2],[u,352+i*2,z],[u,h+6,z]])
    return d=>{
      const lift=d.gear.auxiliary[i],t=d.rails[c.bank]
      disk.rotation.x=d.angle-pi/2
      nose.position.y=335.75+lift
      stem.position.y=337.25+lift
      block.position.set(x,339+d.valve.power.cross[i],59-t)
      block.material=t===4?amber:copper
      rod(core,block.position.z+.45,61.5)
      rod(tail,h+.5-t,h+6,1)
    }
  })
  box('Knife rail',iron,8.25,337.5,53.5,20.5,.7,.7)
  box('Knife post',iron,-1.5,341.675,53.5,.7,7.65,.7)
  box('Knife hanger',iron,-1.5,346,57.075,.7,1,7.85)
  box('Actuator lintel',iron,9,346,62,20,1,2)
  box('Actuator leg',iron,-1.5,342,62,1,9,1)
  box('Actuator strut',iron,-4.25,337,62,6.5,1,1)
  box('Actuator pillar',iron,-7,320,62,1,33,1)
  box('Actuator sill',iron,-7,303,59.25,1,1,5.5)
  // The second strand leaves the underside of each winding drum.
  // Spring compression increases with payout, biasing every mesh in
  // the train even while the receiver is disconnected.
  const tensioners=profiles.map((c,i)=>{
    const x=c.x+3.45,y=311.2+c.teeth.reduce((h,n)=>h+(20+n)*.05,0)
    const name=c.id
    const tube=pin('Bias strand '+name,steel,x,y,0,.16,1,2)
    const button=pin('Bias stop '+name,rim,x,y,0,.64,.5,2)
    const coil=spring('Bias coil '+name,x,y,105,2)
    bush('Bias bush '+name,brass,x,y,104.5,.74,.16,1)
    box('Bias support '+name,iron,x,(y-.74+306)/2,104.5,.45,y-.74-306,.6)
    box('Bias foot '+name,iron,x,305.5,99,.45,1,11)
    return d=>{
      const end=110+c.stroke-d.gear.throws[i]
      rod(tube,90,end)
      button.position.z=end+.25
      coil(105,end)
    }
  })

  const strokes=['press','tap'].map((name,i)=>{
    const x=i?15:3
    const head=box('Actuator head '+name,brass,x,340.5,55,7,1,1.6)
    const core=pin('Actuator core '+name,steel,x,0,55,.15,1)
    const back=spring('Actuator spring '+name,x,341,55)
    bush('Actuator guide '+name,iron,x,346,55,.8,.15,1,1)
    box('Actuator tie '+name,iron,x,346,58.4,.7,.7,5.2)
    return d=>{
      const u=d.valve.power[name]
      head.position.y=340.5+u
      rod(core,341+u,345.5,1)
      back(341+u,345.5)
    }
  })
  line('Distributor drive',[[3,346.5,55],[3,364,55],[3,364,174],[194,364,174],[194,187,174],[194,187,203]])
  line('Bail drive',[[15,346.5,55],[15,361,55],[15,361,176],[231,361,176],[231,207,176],[231.65,207,178.5],[231.65,196,178.5]])

  // Each pair of lips straddles a 0.3 mm roller. They are solidly
  // joined by the end cap, clear of the maximum slot coordinate.
  function slot(name,x,y,z,start,end,horizontal=false){
    const mid=(start+end)/2
    const lips=[-1,1].map(j=>box(name+' lip '+j,brass,x,y,z,.36,
      horizontal?.3:end-start,horizontal?end-start:.3))
    const bridge=box(name+' cap',copper,x,y,z,.36,horizontal?.9:.3,horizontal?.3:.9)
    return angle=>{
      const s=Math.sin(angle),c=Math.cos(angle)
      for(const [i,o] of [...lips,bridge].entries()){
        const along=i===2?end+.15:mid,across=i===2?0:(2*i-1)*.3
        const u=horizontal?across:along,v=horizontal?along:across
        o.position.set(x,y+u*c-v*s,z+u*s+v*c)
        o.rotation.x=angle
      }
    }
  }
  const cross=box('Rocker drawbar',steel,209,187,216,31,.6,.6)
  const cord=pin('Rocker cord',brass,194,187,0,.14,1,2)
  box('Rocker pedestal',iron,194,187,203.5,1,1,1)
  box('Rocker post',iron,194,93.25,203.5,1,186.5,1)
  box('Rocker bearing rail',iron,211,190,217,28,.5,.6)
  box('Rocker upright',iron,197,185.375,217,1,8.75,.32)
  box('Rocker sole',iron,196.5,180,206.5,1,2,22)
  box('Pilot line rack',iron,211,220,218,28,1,1)
  box('Pilot line rise',iron,197,205,218,1,29,1)
  box('Pilot line foot',iron,197,190.25,217.4,1,.5,.2)
  box('Amplifier rail',iron,211,235,190.75,28,1,1)
  box('Amplifier lintel',iron,211,242,191,28,1,2)
  box('Amplifier post',iron,197.5,210.75,190.75,1,47.5,1)
  box('Amplifier rise',iron,197.5,238.5,190.75,1,6,1)
  const levers=pilots.map((name,i)=>{
    const x=199.5+2.6*i,a=x-.73
    const turn=slot('Reducer '+name,a,190,213,-1.35,27.4)
    // A blind trunnion on the outer cheek leaves the zero setting free.
    const cheek=box('Reducer cheek '+name,copper,a-.28,190,213,.2,.9,.9)
    pin('Reducer pivot '+name,steel,a-.52,190,213,.16,.28,0)
    box('Reducer stay '+name,iron,a-.76,190,214.85,.2,.5,3.7)
    const foot=box('Heel '+name,brass,a+.32,0,0,.22,1.7,.42)
    const ankle=box('Ankle '+name,brass,a+.32,187.3,0,.22,.4,2.49)
    const lower=pin('Heel pin '+name,rim,a+.02,189,0,.15,.38,0)
    const upper=pin('Ratio pin '+name,steel,a+.15,190,213,.15,.66,0)
    const guide=box('Slider '+name,copper,x,198.5,213,.5,31.5,.5)
    const stud=pin('Setting pin '+name,rim,x+.55,190,213,.15,.6,0)
    const lips=[-1,1].map(j=>box('Setting lip '+name+' '+j,brass,x+.65,190+j*.3,208.25,.35,.3,14.5))
    const cap=box('Setting cap '+name,brass,x+.65,190,215.75,.35,.9,.5)
    const lift=pin('Setting rod '+name,steel,x+.65,0,215.75,.12,1)
    bush('Setting bush '+name,brass,x+.65,220,215.75,.4,.12,1,1)
    box('Setting tie '+name,iron,x+.65,220,216.825,.5,.6,1.35)
    // A 3 mm input arm and a 24 mm output arm share a captive
    // transverse slot. Pins run on opposite sides of the same lever.
    const b=x+1.18
    const amplify=slot('Amplifier '+name,b,235,191.75,-.2,34.5,true)
    pin('Amplifier pivot '+name,steel,b,235,191.75,.15,1.2,0)
    box('Amplifier cheek '+name,iron,b-.77,235,191.75,.34,.7,1)
    const pickup=pin('Amplifier in '+name,steel,b-.24,0,194.75,.15,1,0)
    const rodIn=pin('Amplifier rod '+name,brass,x+.65,0,194.75,.12,1)
    const output=pin('Amplifier out '+name,rim,b-.24,0,215.75,.15,1,0)
    const extension=pin('Amplifier tail '+name,steel,x+.65,0,215.75,.12,1)
    bush('Amplifier guide '+name,brass,x+.65,242,194.75,.4,.12,1,1)
    box('Amplifier strut '+name,iron,x+.65,242,193.175,.4,.6,2.35)
    return v=>{
      const r=v.source===i?v.radius:0,u=v.plungers[i]
      const stroke=v.source===i?v.signal:0
      amplify(v.source===i?v.arm:0)
      pickup.position.y=235+stroke
      rod(rodIn,pickup.position.y+.15,241.5,1)
      output.position.y=235+r
      rod(extension,220.5,output.position.y-.15,1)
      turn(v.power.rock)
      cheek.rotation.x=v.power.rock
      lower.position.z=foot.position.z=213+v.power.press
      foot.position.y=188.15
      ankle.position.z=214.455+v.power.press
      guide.position.z=upper.position.z=stud.position.z=213-u
      upper.position.y=stud.position.y=cap.position.y=190+r
      for(const [k,o] of lips.entries())o.position.y=190+r+(2*k-1)*.3
      rod(lift,cap.position.y+.45,219.5,1)
    }
  })
  const turn=slot('Bail rocker',231,190,177,-.5,12.7,true)
  pin('Bail pivot',steel,231,190,177,.15,2,0)
  box('Bail support',iron,232.5,190,177,1,1,1)
  box('Bail post',iron,232.5,184.75,177,1,9.5,1)
  box('Bail mounting',iron,228.5,179.5,177,9,1,1)
  box('Bail brace',iron,224.5,179.5,178.25,1,1,1.5)
  const stem=pin('Bail line',steel,231.65,0,178.5,.13,1)
  const input=pin('Bail follower',rim,231.35,0,178.5,.15,1.1,0)
  const output=pin('Bail roller',rim,230.55,0,189,.15,1.3,0)
  const stake=box('Bail stake',brass,229.6,0,189,.6,6.6,.6)
  const strip=box('Bail sole',brass,226.6,0,187,1.1,.7,14)
  const tie=box('Bail strap',brass,228.225,0,189,2.15,.7,.6)
  const returns=[0,1,2,3].map(j=>spring('Rod spring '+j,226.6,174,190-j*3,1,.94))
  const springs=[203,220].map(x=>{
    box('Fence abutment '+x,iron,x,183,176,1.6,2,1)
    box('Fence foot '+x,iron,x,180,177.25,1.6,2,3.5)
    box('Fence neck '+x,iron,x,181.5,176,1.6,1,1)
    return spring('Fence spring '+x,x,183,176.5,2)
  })
  const forks=changeForks()
  return d=>{
    const v=d.valve,u=v.power
    for(const set of cams)set(d)
    for(const set of tensioners)set(d)
    for(const set of strokes)set(d)
    for(const set of levers)set(v)
    cross.position.z=216+u.press
    rod(cord,204,cross.position.z-.3)
    turn(u.pitch)
    input.position.y=190-u.tap
    rod(stem,input.position.y+.15,196,1)
    output.position.y=190-u.lift
    strip.position.y=tie.position.y=183.85-u.lift
    stake.position.y=186.7-u.lift
    for(const set of springs)set(176.5,189.5-v.travel)
    returns.forEach((set,j)=>set(174,179-d.dogs[j]))
    forks(d)
  }

  function changeForks(){
    const y=420
    // One captured, non-rotating ring per sun sleeve. A single rigid
    // bridge links the four arms to a 40:3 reducing beam.
    const arms=[]
    for(const [i,h] of cageY.entries())for(const [j,z] of [84,64].entries()){
      const id=(i?'shoe':'datum')+'.'+j
      const ring=bush('Fork ring '+id,brass,250,h,z,1.3,.7,.2)
      const arm=box('Fork bar '+id,steel,255.9,h,z,9.2,.48,.18)
      arms.push([ring,arm,z])
    }
    const cheeks=cageY.map(h=>box('Clutch cheek '+h,copper,261,h,74,1,.7,21))
    const bridge=box('Clutch bridge',brass,261,420,70,.6,16.1,.6)
    const shoe=pin('Clutch stud',rim,261,422,74,.15,1.4,1)
    const dog=box('Clutch dog',brass,261,421,72.3,.4,.6,4)
    const base=pin('Clutch pivot',steel,258,422,74,.15,3,1)
    const long=pin('Clutch input',rim,298,422,74,.15,1,1)
    const lips=[-1,1].map(j=>box('Clutch lip '+j,brass,278,422,74,42,.4,.3))
    const end=box('Clutch end',brass,299,422,74,.5,.4,.9)
    box('Clutch standard',iron,258,418,74,1,5,1)
    box('Clutch foot',iron,258,414.75,68.25,1,1.5,12.5)
    box('Clutch tie',iron,255.5,414.75,61.5,5,1,1)
    const lines=[0,1].map(i=>{
      const x=151+5*i,h=i?334:323,z=i?137:116.5,q=i?82:66
      const draw=pin('Bank pick '+i,steel,x,0,z,.16,1)
      const tail=pin('Bank end '+i,steel,298,421.5,0,.15,1,2)
      line('Bank cable '+i,[[x,h+7,z],[x,355+i*2,z],[x,355+i*2,146+i*3],
        [310-i*2,355+i*2,146+i*3],[310-i*2,421.5,146+i*3],[310-i*2,421.5,q+(i?5:-5)],
        [298,421.5,q+(i?5:-5)],[298,421.5,q]])
      return d=>{
        rod(draw,h+.5-d.rails[i],h+7,1)
        const a=74+d.valve.power.clutch.pull
        rod(tail,i?a+.15:q,i?q:a-.15)
      }
    })
    return d=>{
      const {shift,pull,angle}=d.valve.power.clutch,s=Math.sin(angle),c=Math.cos(angle)
      for(const [ring,arm,z] of arms)ring.position.z=arm.position.z=z+shift
      for(const o of [...cheeks,shoe])o.position.z=74+shift
      dog.position.z=72.3+shift
      bridge.position.z=70+shift
      long.position.z=74+pull
      for(const [j,o] of [...lips,end].entries()){
        const a=j===2?41.25:20,b=j===2?0:(2*j-1)*.3
        o.position.set(base.position.x+a*c-b*s,422,74+a*s+b*c)
        o.rotation.y=-angle
      }
      for(const move of lines)move(d)
    }
  }
}
