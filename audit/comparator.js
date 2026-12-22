// [CONCEIVED] Mounted comparator. Measure the actual collar facets,
// slot walls, bridges and return clearances independently of the solver.
import {fixture,inventory} from './transmission.js'
import {candidates,gap} from './scene.js'
import {banks,comparison,compareStops} from '../core/comparator.js'
import {tooth} from '../core/contact.js'
import {selector} from '../core/decade.js'

const eps=.00005
function near(a,b,name){
  if(!(Math.abs(a-b)<eps))throw Error(name+' expected '+b+', measured '+a)
}

// Find the flat facing the plunger by rotating the rendered vertices.
// Both ends must span the entire tip. Reject an incorrectly clocked ring.
export function radii(engine,name='Compare snails'){
  const vertices=engine.root.getObjectByName(name).geometry.attributes.position
  return Array.from({length:10},(_,digit)=>{
    let left=0,right=0
    const a=digit*tooth,c=Math.cos(a),s=Math.sin(a)
    for(let i=0;i<vertices.count;i++){
      const x=c*vertices.getX(i)+s*vertices.getZ(i)
      const z=c*vertices.getZ(i)-s*vertices.getX(i)
      if(z>11&&Math.abs(Math.abs(x)-z*Math.tan(tooth/2))<eps){
        // A radial riser shares this end. The aligned face has the
        // same tangent radius on both edges.
        if(x< -2.25&&Math.abs(z-(11.1+.15*digit))<eps)left=z
        if(x>2.25&&Math.abs(z-(11.1+.15*digit))<eps)right=z
      }
    }
    if(!left||!right)throw Error('Missing land '+digit)
    near(left,right,'snail face')
    return (left+right)/2
  })
}

function joint(a,b){
  const pair=a.name.slice(8)+' / '+b.name.slice(8)
  // These three parts are one brazed rocker. The walls only share
  // a bounding box with each other when tilted.
  if(['hub / slot','hub / pointer','slot / slot'].includes(pair))return true
  if(pair==='snails / feelers'&&a.k===b.k)return true // actual land measured below
  if(pair==='pin / slot'&&b.k<2){
    const d=(a.x-b.x)*Math.sin(b.angle)+(a.z-b.z)*Math.cos(b.angle)
    near(Math.abs(d),a.r+.4,'pin to slot')
    return true
  }
  return false
}

export function inspectComparator(engine,m,stats,lands=radii(engine)){
  const parts=inventory(engine),groups=new Map(),zone=[]
  for(const p of parts){
    if(p.motion==='compare'){
      if(!groups.has(p.name))groups.set(p.name,[])
      groups.get(p.name).push(p)
      zone.push(p)
    }else if(p.x+p.a>=-380&&p.x-p.a<=-120&&p.z+p.c>=40&&p.z-p.c<=161&&p.y-p.b<281)zone.push(p)
  }
  const at=(id,k=0)=>groups.get('Compare '+id)[k]
  const p=m.stroke.probe,b=m.view.beam
  const left=at('bails'),right=at('bails',1)
  const pivot=at('pivot'),pin=at('pin'),lever=at('pointer')
  near(pivot.z,left.z+6,'left input')
  near(pin.z,right.z+6,'right input')
  near(pin.x,pivot.x-12,'pivot spacing')
  const clamped=at('clamp').y-at('clamp').b
  if(m.phi>=180&&m.phi<=300)near(clamped,lever.y+lever.b,'clamp')
  if(m.phi>=210&&m.phi<=345&&pin.y+pin.b>=lever.y-lever.b)throw Error('Pin still engaged')
  const angle=-lever.angle
  near(lever.x,pivot.x+17.5*Math.cos(angle),'rocker X')
  near(lever.z,pivot.z+17.5*Math.sin(angle),'rocker Z')
  near(at('index').z,pivot.z+32*Math.sin(angle),'indicator')
  if(m.phi<=180||m.phi>=345)
    near(pivot.z-pin.z,12*Math.tan(angle),'slot registration')
  let minGap=Infinity
  for(const [k,bank] of banks.entries()){
    const bar=at('bails',k),nose=at('shoes',2*k),heel=at('shoes',2*k+1)
    const tip=k===1?p.b:p.a
    near(bar.z,k===1?right.z:left.z,'bail')
    near(nose.x,bank.x+2,'shoe centre')
    near(nose.z+nose.c,heel.z-heel.c,'heel')
    near(heel.z+heel.c,bar.z-bar.c,'slide')
    if(k===1&&tip.blank&&m.phi>=150&&m.phi<=210){
      near(nose.z-nose.c,at('zero stop').z+at('zero stop').c,'blank stop')
      near(nose.y,at('zero stop').y,'blank height')
    }
    for(let i=0;i<16;i++){
      const index=16*k+i
      const cam=at('snails',index),wire=at('feelers',index)
      const digit=m.axes[bank.id].digits[bank.offset+i]
      near(cam.x,bank.x,cam.id);near(cam.z,bank.z,cam.id)
      near(cam.y,21.5+16*i,cam.id)
      near(Math.cos(cam.angle),Math.cos(digit*tooth),cam.id)
      near(Math.sin(cam.angle),Math.sin(digit*tooth),cam.id)
      near(wire.x,cam.x+2,wire.id);near(wire.y,cam.y,wire.id)
      const gap=wire.z-wire.c-cam.z-lands[digit]
      if(gap< -eps)throw Error('Feeler penetration '+wire.id)
      const chosen=tip.bank===k&&tip.row===i
      if(chosen&&m.phi>=150&&m.phi<=210){
        near(gap,0,wire.id)
        near(nose.y,wire.y,'selected height')
        near(nose.z-nose.c,wire.z+wire.c,'shoe contact')
        stats.contacts++
      }
      if(!chosen||m.phi<=90||m.phi>=270){
        near(wire.z+wire.c,139,'withdrawal')
        minGap=Math.min(minGap,wire.z-wire.c-cam.z-cam.r)
      }
    }
  }
  if(minGap<=0)throw Error('Feeler fouls revolving collar')
  stats.clearance=Math.min(stats.clearance,minGap)
  if(m.phi>=180&&m.phi<=300){
    const diff=m.axes[m.stroke.axis].digits[p.place]-(p.b.blank?0:m.axes.J.digits[p.b.row])
    near(32*Math.tan(angle),.4*diff,'reading')
    near(b.decision,Math.sign(diff),'decision')
  }
  candidates(zone,(a,b)=>{
    if(a.motion!=='compare'&&b.motion!=='compare'||gap(a,b)>=-eps)return
    if(a.motion==='compare'&&b.motion==='compare'&&joint(a,b))return
    throw Error(a.id+' / '+b.id+' at '+m.phi+'°')
  })
  stats.poses++
}

// Exercises a full-height seek, the split product, maximum beam tilt
// in both directions, an equal pair and the fixed zero stop.
export function setComparison(m,left,offset,place,x,y,previous=null){
  m.lift=offset*selector.spacing
  m.axes[left].digits[place]=x
  if(place>=offset&&place<offset+16)m.axes.J.digits[place-offset]=y
  const probe=comparison(m.axes,left,place,offset,previous)
  m.sequence=[{kind:'compare',probe,axis:left,direction:1,counts:m.axes[left].digits.map(()=>0)}].values()
  m.next()
}

export function auditComparator(step=.5){
  if(!(step>0&&step<=30))throw RangeError('Invalid comparator step')
  const {engine,m}=fixture(),lands=radii(engine)
  const stats={step,strokes:0,poses:0,contacts:0,clearance:Infinity}
  const angles=new Set(compareStops)
  for(let i=0;i<360;i+=step)angles.add(i)
  const full=[...angles].sort((a,b)=>a-b)
  function run(stops){
    for(const phi of stops){
      // Hold the final pose for inspection before issuing the next stroke.
      for(const stop of compareStops)if(stop>m.phi&&stop<=phi&&stop<360)m.tick(stop)
      m.phi=phi
      engine.update(m,true,'engine')
      inspectComparator(engine,m,stats,lands)
    }
    stats.strokes++
  }
  for(const row of [
    ['I',0,15,9,0],['P',16,31,0,9],['P',7,15,5,5,[13.5,165.5,13.5,21.5]],
    ['P',5,0,9,0],['P',1,16,1,0]
  ]){
    setComparison(m,...row)
    run(full)
  }
  for(let offset=0;offset<=16;offset++)for(let i=0;i<32;i++){
    setComparison(m,'P',offset,i,i%10,(i+offset)%10)
    run([180])
  }
  for(let i=0;i<16;i++){
    setComparison(m,'I',0,i,i%10,(19-i)%10)
    run([180])
  }
  return stats
}
