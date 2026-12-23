// [CONCEIVED] Check the actual rear land, tip, shoulder and slide, plus
// the two stop faces on the common rack. All measurements in mm.
import {setOutputStroke} from './output-fixture.js'
import {Machine} from '../core/machine.js'
import {fixture,inventory} from './transmission.js'
import {candidates,gap} from './scene.js'
import {radii} from './comparator.js'
import {reading,readPhases} from '../core/finish.js'
import {millStops} from '../core/mill.js'
import {pitch,tooth} from '../core/contact.js'

const eps=.00005
function near(a,b,id){
  if(!(Math.abs(a-b)<eps))throw Error(id+' expected '+b+' got '+a)
}
export function inspectFinish(engine,m,stats,lands=radii(engine,'Finish collars')){
  const groups=new Map(),zone=[]
  for(const o of inventory(engine)){
    if(!groups.has(o.name))groups.set(o.name,[])
    groups.get(o.name)[o.k]=o
    if(o.motion==='finish'||o.x-o.a<=-68&&o.x+o.a>=-378&&
      (o.z+o.c>=23&&o.z-o.c<=68||o.z+o.c>=-62&&o.z-o.c<=-58))zone.push(o)
  }
  const at=(id,i=0)=>groups.get(id)[i]
  const part=(name,k)=>at('Finish '+name,k)
  const s=m.stroke,phi=m.phi,t=m.view
  const contacts=new Set()
  for(const [i,id] of ['I','J','P','Q'].entries()){
    const cam=i===2?at('Compare snails',44):part('collars',i===3?2:i)
    const probe=part('probes',i),heel=part('heels',i),latch=part('slides',i),clamp=part('clamps',i)
    const active=i<2?s.kind==='signs':s.reading?.which===id
    const digit=i<2?(m.axes[id].sign===1?0:5):m.axes[id].digits[i===2?12:0]
    near(cam.x,[-364,-308,-196,-84][i],cam.id)
    near(cam.y,[277.5,277.5,213.5,21.5][i],cam.id)
    near(cam.z,54,cam.id)
    near(Math.cos(cam.angle-digit*tooth),1,cam.id)
    near(Math.sin(cam.angle-digit*tooth),0,cam.id)
    near(probe.x-cam.x,i===3?-2:2,probe.id)
    near(probe.y,cam.y,probe.id)
    near(heel.y-heel.b,probe.y+probe.b,heel.id)
    near(heel.z-heel.c,probe.z-probe.c,heel.id)
    const tip=probe.z+probe.c
    const clearance=cam.z-lands[(digit+5)%10]-tip
    if(clearance < -eps)throw Error('Probe through collar '+id)
    if(active&&phi>=150&&phi<=180){
      near(clearance,0,probe.id)
      near(heel.z+heel.c,latch.z-latch.c,latch.id)
      stats.contacts++
    }
    if(!active||phi>=270||phi<=30){
      near(tip,40.6,probe.id)
      if(tip>=cam.z-cam.r)throw Error('Unwithdrawn probe '+id)
    }
    const held=active&&phi>=180&&phi<=300||phi<=300&&(i<2?s.choice:s.rounding?.which===id)
    if(held){
      near(clamp.y-clamp.b,latch.y+latch.b,clamp.id)
      near(latch.z-27.6,13.4-lands[(digit+5)%10],latch.id)
    }
    // The bounding cylinder overstates the flat just measured.
    contacts.add(Math.min(probe.index,cam.index)+':'+Math.max(probe.index,cam.index))
  }
  for(let i=0;i<16;i++){
    const finger=part('zero fingers',i),pin=at('Zero pins',19*17+i)
    near(finger.y,pin.y,finger.id)
    const tip=finger.x+finger.a
    if(s.kind==='zero'&&phi>=150&&phi<=180){
      if(s.start[i]===0){
        near(tip,pin.x-pin.r,pin.id)
        near(finger.z,pin.z,pin.id)
        stats.pins++
      }else near(tip,-252,finger.id)
    }
    if(s.kind!=='zero'||phi>=270||phi<=30)near(tip,-265,finger.id)
  }
  for(let i=0;i<=1;i++){
    const bolt=part('stops',i),bar=at('Crossbars',32*i)
    const live=i?s.stamp:s.rounding
    const steps=i?5:1
    near(bolt.x-bolt.a,-303+steps*pitch,bolt.id)
    if(!live||phi>=210||phi<=0){
      if(bolt.y+bolt.b>=bar.y-bar.b)throw Error('Stop not parked '+bolt.id)
    }else if(phi>=60+5*steps&&phi<=120){
      near(bar.x+bar.a,bolt.x-bolt.a,bolt.id)
      if(bolt.y+bolt.b<bar.y||Math.abs(bolt.z-bar.z)>bar.c-bolt.c)throw Error('Stop missed '+bar.id)
      stats.stops++
    }
  }
  if(s.stamp){
    const a=at('Sign A'),pin=at('Zero pins',19*17+16)
    const angle=(5*pitch-t.rows[16].dx)/10
    if(phi>=120)near(t.signSteps*tooth,angle,'signed turn')
    near(Math.sin(a.angle-t.signSteps*tooth),0,'sign engraving')
    near(Math.cos(a.angle-t.signSteps*tooth),1,'sign engraving')
    near(pin.x,-252+9.75*Math.sin(a.angle),pin.id)
    near(pin.z,54+9.75*Math.cos(a.angle),pin.id)
    near(at('Clutch faces',19*17+16).y,268.1-.3*t.targetPlate,'sign clutch')
    if(phi>=145)near(t.signSteps,5,'minus')
    for(const r of t.rows.slice(0,16))near(r.dx,0,'digit rack')
  }
  candidates(zone,(a,b)=>{
    if(a.motion!=='finish'&&b.motion!=='finish'||gap(a,b)>=-eps)return
    if(contacts.has(a.index+':'+b.index))return
    throw Error(a.id+' / '+b.id+' at '+phi+'° in '+s.kind+' gap '+gap(a,b))
  })
  stats.poses++
}

export function auditFinish(step=.5){
  if(!Number.isFinite(step)||step<=0||step>30)throw RangeError('Invalid finish step')
  const {engine}=fixture(),m=new Machine()
  const lands=radii(engine,'Finish collars')
  const stats={step,poses:0,contacts:0,pins:0,stops:0,strokes:0}
  function run(stroke,full=false){
    setOutputStroke(m,stroke)
    const stops=stroke.reading?readPhases:millStops
    const phases=new Set(stops)
    if(full)for(let i=0;i<360;i+=step)phases.add(i)
    for(const phi of [...phases].sort((a,b)=>a-b)){
      m.phi=phi
      if(phi&&phi<360)m.tick(phi)
      if(!full&&![0,150,180,270,360].includes(phi))continue
      engine.update(m,true,'engine')
      inspectFinish(engine,m,stats,lands)
    }
    m.tick(360)
    stats.strokes++
  }
  function probe(which,full,choice){
    const axis=which==='signs'?'I':which==='zero'?'A':which
    const p=reading(m.axes,which,[],'*')
    const kind=which==='P'||which==='Q'?'guard':which
    run({kind,axis,reading:p,choice,signRequest:-1,direction:1,counts:m.axes[axis].digits.map(()=>0)},full)
    return p
  }
  m.axes.I.digits[13]=1
  m.axes.J.digits[13]=2
  let choice
  for(const i of [1,-1])for(const j of [-1,1]){
    m.axes.I.sign=i
    m.axes.J.sign=j
    choice=probe('signs',i===-1&&j===1)
  }
  for(const id of ['P','Q'])for(let d=0;d<=9;d++){
    m.axes[id].digits[id==='P'?12:0]=d
    const p=probe(id,d===(id==='P'?4:5),choice)
    if(p.raise!==(d>=5))throw Error('Wrong guard selection')
    if(id==='Q'&&d===5){
      m.axes.A.digits.fill(9)
      m.axes.A.digits[15]=0
      run({kind:'add',axis:'A',direction:1,rounding:p,choice},true)
      if(m.axes.A.digits[15]!==1||m.axes.A.digits.slice(0,15).some(Boolean))throw Error('Missed rounding carry')
    }
  }
  const result=probe('zero',true,choice)
  run({kind:'stamp',axis:'A',direction:1,result,choice},true)
  if(m.axes.A.sign!==-1)throw Error('Missing minus')
  return stats
}
