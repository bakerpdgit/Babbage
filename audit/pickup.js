import {fixture,inventory} from './transmission.js'
import {seating} from '../core/pack.js'
import {probeStops} from '../core/pickup.js'
import {setStroke,countStroke} from './mill.js'
import {separate} from './decade.js'
import {candidates,gap} from './scene.js'
import {cams} from '../core/selector-drive.js'
import {pitch} from '../core/contact.js'
import {checkRig,rigJoint} from './rigging.js'

const eps=.00005
const near=(a,b,part)=>{
  if(!(Math.abs(a-b)<eps))throw Error(part+' expected '+b+' got '+a)
}

// Intersect a radial plane with the rendered cam's outer rim. The
// measured edge comes from BufferGeometry, independently of camAt().
function height(mesh,angle){
  const points=mesh.geometry.attributes.position
  const theta=(angle+2*Math.PI)%(2*Math.PI)
  const k=Math.min(719,Math.floor(theta*360/Math.PI))
  const a=4*k+2,b=a+4
  const distance=j=>points.getZ(j)*Math.cos(theta)-points.getX(j)*Math.sin(theta)
  const t=distance(a)/(distance(a)-distance(b))
  return mesh.position.y+points.getY(a)*(1-t)+points.getY(b)*t
}

export function inspectPickup(engine,m,stats){
  const t=m.view,parts=inventory(engine),groups=new Map()
  const active=p=>p.motion==='control'||p.name.startsWith('Pickup ')
  const zone=[]
  for(const p of parts){
    if(!groups.has(p.name))groups.set(p.name,[])
    groups.get(p.name).push(p)
    if(active(p)||p.y+p.b>=270||p.z+p.c>=39&&p.x-p.a<=90)zone.push(p)
  }
  const at=(name,i=0)=>groups.get(name)[i]
  // The Q guide is full height. Even when a pushrod is forward of it
  // in X, its complete draw must still have a free lane in Z.
  const guide=at('Reset standard')
  for(const rod of groups.get('Pickup pushrods')){
    const clearance=rod.z-rod.c-guide.z-guide.c
    if(clearance<.3-eps)throw Error(guide.id+' / '+rod.id+' lane gap '+clearance)
    stats.guideGap=Math.min(stats.guideGap??Infinity,clearance)
  }
  checkRig(groups,t,stats)
  const meshes=engine.root.children.filter(o=>o.name.startsWith('Control cam '))
  for(const [i,c] of cams.entries()){
    const part=at('Control cam '+c.id),knife=at('Control knife '+c.id)
    const arm=at('Control arms',i)
    const angle=((c.shift?t.selector:t.bank)?.cam.drive.phase??0)*Math.PI/180
    near(Math.sin(part.angle-angle),0,part.id)
    near(Math.cos(part.angle-angle),1,part.id)
    near(knife.y-knife.b,height(meshes[i],part.angle),knife.id)
    near(knife.x-part.x,17,knife.id)
    near(knife.z,part.z,knife.id)
    near(arm.y-arm.b,knife.y+knife.b,arm.id)
    // Entire arm footprint subtends less than 1.75 degrees. Bound the
    // adjacent surface by the local rim vertices including both ends.
    const points=meshes[i].geometry.attributes.position
    for(let j=-4;j<=4;j++){
      const q=(Math.round(angle*360/Math.PI)+720+j)%720
      if(points.getY(4*q+2)+part.datum>arm.y-arm.b+eps)
        throw Error(arm.id+' overlaps cam '+c.id)
    }
    stats.contacts++
  }
  const p=t.bank?.probe
  for(let i=0;i<16;i++){
    const rack=at('Mill rack '+i),pin=at('Pickup studs',i),dog=at('Pickup dogs',i)
    const tab=at('Pickup tangs',i),fan=at('Pickup fans',i),heel=at('Pickup heels',i)
    const tongue=at('Pickup tongues',i),rod=at('Pickup pushrods',i)
    const elbow=at('Pickup elbows',i),key=at('Decade keys',i)
    near(pin.x+pin.a,rack.x+67.5,pin.id)
    near(dog.x-dog.a,-160.5+(p?.dx[i]??0),dog.id)
    near(dog.z,tab.z,tab.id)
    near(at('Pickup gate',2*i).z+.25,tab.z-tab.c,tab.id)
    near(at('Pickup gate',2*i+1).z-.25,tab.z+tab.c,tab.id)
    near(dog.x+dog.a,at('Pickup dog guides',i).x-.3,dog.id)
    near(fan.x+fan.a,at('Pickup dog guides',i).x+.3,fan.id)
    if(fan.x-fan.a>=heel.x+heel.a)throw Error('Pickup heel detached '+fan.id)
    near(fan.y+fan.shear/2,heel.y,fan.id)
    near(heel.z+heel.c,tongue.z-tongue.c,heel.id)
    near(heel.x,tongue.x,heel.id)
    near(rod.y,key.y,rod.id)
    near(rod.z,tongue.z,rod.id)
    near(rod.x+rod.a,elbow.x-elbow.a,rod.id)
    near(elbow.x+elbow.a,key.x-key.a,elbow.id)
    if(p?.gate===1&&i<p.dx.length){
      near(pin.x+pin.a,dog.x-dog.a,dog.id)
      if(t.phi<=21){
        near(tongue.x+tongue.a,rod.x-rod.a,tongue.id)
        if(p.port){
          const d=m.stroke.mill.plan.keys[i]/pitch
          near(t.source[i]+p.dx[i]/pitch,d,p.port+' '+i)
          const x=p.port==='I'?-364:-308
          const zero=at('Zero pins',(p.port==='I'?17:18)*17+i)
          near(zero.x,x+9.75*Math.sin(t.source[i]*Math.PI/5),zero.id)
          near(zero.z,54+9.75*Math.cos(t.source[i]*Math.PI/5),zero.id)
          stats.wheels++
        }
      }
      stats.dogs++
    }
    if(p?.clamp===1)near(at('Pickup clamp',i).z+.5,key.z-key.c,key.id)
  }
  const input=at('Decade input'),drum=at('Control drum')
  near(Math.sin(input.angle-(t.selector?.drive.angle??0)),0,input.id)
  near(Math.sin(drum.angle-(t.drive?.angle??0)),0,drum.id)
  candidates(zone,(a,b)=>{
    if(!active(a)&&!active(b)||gap(a,b)>=-eps)return
    if((a.shear||b.shear)&&separate(a,b)||rigJoint(a,b))return
    // Only the measured follower and its own arm can enter the
    // circumferential envelope of a face cam.
    const face=a.name.startsWith('Control cam ')?a:b
    const mate=face===a?b:a
    if(face.name.startsWith('Control cam ')){
      const id=face.name.slice(12)
      if(mate.name==='Control knife '+id||mate.name==='Control arms'&&cams[mate.k]?.id===id)return
    }
    throw Error(a.id+' / '+b.id+' at '+m.phi+'° gap '+gap(a,b))
  })
  stats.poses++
}

export function auditPickup(step=.5){
  if(!Number.isFinite(step)||step<=0||step>30)throw RangeError('Invalid audit step')
  const {engine,m}=fixture()
  const stats={step,poses:0,dogs:0,wheels:0,contacts:0,strokes:0}
  const angles=new Set([0,2,4,5,5.75,seating.home,...probeStops,7.25,13,15.25,18,21,26,30,33,36,45,60,105,165,180,195,202.5,210,270,315,330,360])
  for(let i=0;i<360;i+=step)angles.add(i)
  const full=[...angles].sort((a,b)=>a-b)
  function run(list=full){
    for(const phi of list){
      m.phi=phi
      engine.update(m,true,'engine')
      inspectPickup(engine,m,stats)
    }
    stats.strokes++
  }
  for(const lift of [0,128]){
    m.lift=lift
    m.sequence=[{kind:'shift',axis:'P',shift:lift?0:16,direction:1,counts:Array(32).fill(0)}].values()
    m.next()
    run()
  }
  for(let i=0;i<=16;i++){
    const right=i===7?'9876543210987654':'9'.repeat(16)
    const reverse=i%2===1
    setStroke(m,reverse?'9'.repeat(32):'0',right,reverse,'P',i)
    if(reverse){
      m.axes.J.digits=m.axes.I.digits.slice()
      m.sequence=[{...m.stroke,driver:'J'}].values()
      m.next()
    }
    // Include the retained test head while the full pickup sweeps past.
    // Use Q for the top offset, which J cannot reach.
    const axis=reverse||i===16?'Q':'J'
    if(axis==='J')m.axes.J.digits[i]=9
    m.stroke.counter=countStroke(m,axis,i).counter
    run(i===0||i===7||i===16?full:[4,8,13,18,26,45,105,202.5])
  }
  m.lift=104
  m.sequence=[countStroke(m,'Q',13)].values()
  m.next()
  run()
  return stats
}
