// [CONCEIVED] Measure the full engine, including parked reset gear.
// The reference dimensions and detents below are independent of resetPlan.
import {fixture,inventory} from './transmission.js'
import {candidates,gap} from './scene.js'
import {setStroke} from './mill.js'
import {stations} from '../core/transmission.js'
import {resetPlan} from '../core/reset.js'
import {comparison,compareStops} from '../core/comparator.js'
import {detectorPlan,testStops} from '../core/counter.js'
import {millStops} from '../core/mill.js'
import {readStops} from '../core/kinematics.js'
import {pitch,tooth,rackPreload} from '../core/contact.js'

const eps=.00005
function near(a,b,id){
  if(!(Math.abs(a-b)<eps))throw Error(id+' expected '+b+' got '+a)
}
export function inspectReset(engine,m,stats){
  const groups=new Map(),zone=[]
  for(const p of inventory(engine)){
    if(!groups.has(p.name))groups.set(p.name,[])
    groups.get(p.name)[p.k]=p
    if(p.motion==='reset'||p.x+p.a>=-250&&p.x-p.a<=-66&&p.z+p.c>=40&&p.z-p.c<=124)zone.push(p)
  }
  const at=(name,k=0)=>groups.get(name)[k]
  const get=(name,k)=>at('Reset '+name,k)
  const s=m.stroke,t=m.view,phi=m.phi
  if(s.reset){
    const station=stations.findIndex(p=>p.id===s.axis)
    const p=s.axis==='P',q=s.axis==='Q'
    const side=s.axis.startsWith('V')?1:-1
    const initial=s.start.concat(p||q?[]:[s.reset.origin[16]])
    for(const [i,d] of initial.entries()){
      const upper=p&&i>=16,row=upper?i-16:i
      const x=upper?-140:stations[station].x
      const z=upper?100:stations[station].z
      const slot=upper?373+row:q?356+row:station*17+row
      const pin=p?get('pins',i):q?at('Counter pins',i):at('Zero pins',slot)
      const blade=p?get('blades',i):q?get('tongues',i):at('Zero catches',slot)
      const rack=at((upper?'Product':side>0?'Store':'Mill')+' rack '+row)
      const displacement=rack.x-(upper?-140:side>0?0:-228)
      const plate=at('Clutch faces',slot)
      for(const k of [0,1]){
        const gear=at('Split pinions',2*slot+k)
        const expected=tooth/2+side*(rack.x-x)/10+(2*k-1)*rackPreload
        near(Math.cos(gear.angle-expected),1,gear.id)
        near(Math.sin(gear.angle-expected),0,gear.id)
      }
      if(gap(pin,blade)<-eps)throw Error('Pin through stop '+pin.id+' / '+blade.id)
      if(upper)near(at('Mill upper drive rack').x+140,t.drive.x,'upper crosshead')
      const value=i===16&&s.reset.signed?t.signSteps:t.dest[i]
      near(plate.y,12.1+16*row-.3*t.clutch,plate.id)
      near(Math.cos(plate.angle-value*tooth),1,plate.id)
      near(Math.sin(plate.angle-value*tooth),0,plate.id)
      near(pin.x,x-side*9.75*Math.sin((value+Number(q))*tooth),pin.id)
      near(pin.z,z-side*9.75*Math.cos((value+Number(q))*tooth),pin.id)
      near(pin.y,blade.y,blade.id)
      if(phi<=180)near(displacement,-side*(d-value)*pitch,rack.id)
      if(phi>=180)near(value,0,plate.id)
      if(phi>=315)near(displacement,0,rack.id)
      if(phi>=180&&phi<=210){
        near(blade.x-side*blade.a,pin.x+side*pin.r,blade.id)
        if(Math.abs(blade.z-pin.z)>blade.c)throw Error('Blade missed '+pin.id)
        stats.contacts++
      }
      if(phi>=255){
        near(t.clutch,0,'release')
        if(Math.abs(blade.z-z)-blade.c<=9.75+pin.r)throw Error('Unwithdrawn '+blade.id)
      }
      if(p){
        const rail=get('combs',Number(upper))
        near(blade.z+blade.c,rail.z-rail.c,blade.id)
      }else if(q){
        const post=get('Q links',0),pinLink=get('Q links',7+2*i),arm=get('Q links',8+2*i)
        near(post.z,blade.z,blade.id)
        near(blade.y+blade.b,pinLink.y-pinLink.b,blade.id)
        near(pinLink.y+pinLink.b,arm.y-arm.b,arm.id)
        near(arm.x+arm.a,post.x-post.a,arm.id)
      }
      if(!upper)near(at('Crossbars',2*i).x,-306+displacement,'crossbar')
    }
  }
  for(const [i,x] of [-238,-126].entries()){
    const cap=get('caps',i),stem=get('stems',i),flag=get('flags',i)
    const bolt=get('keepers',i),striker=get('strikers',i)
    const wire=at('Mill wires',i?50:16)
    near(cap.x,x,cap.id)
    near(cap.z,wire.z,cap.id)
    near(cap.y+cap.b,stem.y-stem.b,stem.id)
    near(stem.y+stem.b,flag.y-flag.b,flag.id)
    near(get('bushes',i).bore,stem.r,stem.id)
    const bottom=cap.y-cap.b
    const locked=bolt.x-bolt.a<cap.x+cap.a-eps
    if(locked)near(bottom,bolt.y+bolt.b,bolt.id)
    near(bottom,Math.max(wire.y+wire.b,striker.y+striker.b,locked?bolt.y+bolt.b:0),cap.id)
    if(!s.reset&&i===Number(s.axis==='P')&&phi>=255){
      if(!locked)throw Error('End latch failed to retain '+cap.id)
      near(bottom,277,'retention')
      stats.held++
    }
  }
  candidates(zone,(a,b)=>{
    if((a.motion==='reset'||b.motion==='reset')&&gap(a,b)<-eps)
      throw Error(a.id+' / '+b.id+' at '+phi+'° on '+s.axis+' gap '+gap(a,b))
  })
  stats.poses++
}

export function auditReset(step=.5){
  if(!(step>0&&step<=30))throw RangeError('Invalid sweep')
  const {engine,m}=fixture()
  const stats={step,poses:0,contacts:0,held:0,resets:0,trips:0}
  function run(stops,full,expected){
    const end=expected?(m.stroke.mill?315:270):360
    const angles=new Set(stops.filter(x=>x<=end))
    if(full)for(let p=0;p<end;p+=step)angles.add(p)
    for(const phi of [...angles].sort((a,b)=>a-b)){
      m.phi=phi
      try{
        if(phi&&phi<360)m.tick(phi)
      }catch(e){
        if(phi!==end||e.kind!=='limit'||e.part!==expected)throw e
        stats.trips++
      }
      engine.update(m,true,'engine')
      inspectReset(engine,m,stats)
    }
  }
  function select(s){
    m.lift=0
    m.sequence=[s].values()
    m.next()
  }
  for(const axis of ['I','J','V6','V7','V11','P','Q']){
    const wheel=m.axes[axis]
    wheel.digits=wheel.digits.map((_,i)=>(i*7+9)%10)
    if(axis!=='P'&&axis!=='Q')wheel.sign=-1
    select({kind:'clear',axis,direction:-1,reset:resetPlan(axis,wheel)})
    run(readStops,['J','V6','P','Q'].includes(axis))
    if(wheel.digits.some(Boolean)||wheel.sign!==1)throw Error('Reset incomplete '+axis)
    stats.resets++
  }
  for(const axis of ['A','P']){
    m.reset()
    setStroke(m,'9'.repeat(axis==='A'?16:32),'1',false,axis)
    run(millStops,true,'limit.'+axis)
  }
  m.reset()
  m.axes.P.digits[29]=1
  select({kind:'width',axis:'P',width:true,counts:Array(32).fill(0),direction:1,
    probe:comparison(m.axes,'P',29,0)})
  run(compareStops,true,'limit.width')
  m.reset()
  m.axes.Q.digits[16]=9
  select({kind:'sense',axis:'Q',counts:Array(17).fill(0),direction:1,
    counter:{...detectorPlan('Q',16,9),trial:true}})
  m.lift=m.stroke.lift=128
  m.stroke.offset=16
  run(testStops,true,'limit.quotient')
  if(stats.trips!==4)throw Error('Missing limit trip')
  return stats
}
