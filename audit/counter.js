// [CONCEIVED] Inspect the mounted counter using actual world transforms.
// The independent reference uses known test digits only in this audit.
import {fixture,inventory} from './transmission.js'
import {candidates,gap} from './scene.js'
import {detectorPlan,testStops} from '../core/counter.js'
import {selector} from '../core/decade.js'
import {millStops} from '../core/mill.js'
import {read} from '../core/pickup.js'
import {pitch,tooth} from '../core/contact.js'

const eps=.00005
function near(a,b,name){
  if(!(Math.abs(a-b)<eps))throw Error(name+' expected '+b+', measured '+a)
}
function mate(a,b){
  // The cast standards share material with their own feet.
  if(a.name==='Counter rails'&&b.name===a.name)
    return (a.k===0||a.k===2)&&b.k===a.k+1
  if(a.name==='Sliding hubs'&&['Counter caps','Counter necks'].includes(b.name)){
    near(a.x,b.x,b.id);near(a.z,b.z,b.id)
    near(Math.sin(3*(a.angle-b.angle)),0,b.id)
    near(a.r*Math.cos(Math.PI/6),b.bore,b.id)
    return true
  }
  return false
}

export function inspectCounters(engine,m,stats){
  const s=m.stroke,p=s.counter,phi=m.phi
  const groups=new Map(),zone=[]
  for(const o of inventory(engine)){
    if(!groups.has(o.name))groups.set(o.name,[])
    groups.get(o.name)[o.k]=o
    if(o.motion==='counter'||o.z+o.c>=42&&o.z-o.c<=66&&o.x+o.a>=-350&&o.x-o.a<=-45)zone.push(o)
  }
  const at=(name,i=0)=>groups.get(name)[i]
  const get=(name,i)=>at('Counter '+name,i)
  const j=p.axis==='J',head=j?0:1,phase=m.view
  const row=p.row,pin=j?at('Zero pins',18*17+row):get('pins',row)
  const x=j?-308:-84
  const moving=s.kind==='count'
  const turn=moving?phase.rows[row].moved:0
  const angle=(p.digit+(j?-turn:turn))*tooth
  const pinAngle=angle+(j?0:tooth)
  near(pin.x,x+9.75*Math.sin(pinAngle),pin.id)
  near(pin.z,54+9.75*Math.cos(pinAngle),pin.id)
  near(pin.y,22.8+16*row,pin.id)
  const seat=moving?phase.targetPlate:0
  const plate=at('Clutch faces',(j?306:356)+row)
  near(plate.y,10+16*row+2.1-.3*seat,plate.id)
  near(Math.sin(plate.angle-angle),0,plate.id)
  near(Math.cos(plate.angle-angle),1,plate.id)
  if(!j){
    const neck=get('necks',row),back=get('backs',2*row+1),shaft=get('rod')
    near(neck.y,plate.y+.775,neck.id)
    near(back.x-back.a,shaft.x+shaft.a,shaft.id)
    near(back.y,neck.y,back.id)
    near(shaft.y,145-.3*seat,shaft.id)
    for(let i=0;i<2;i++){
      const tine=get('forks',2*row+i)
      near(tine.y,neck.y,tine.id)
      near(tine.x-tine.a,get('backs',2*row).x+.4,tine.id)
      near(Math.abs(tine.z-neck.z)-tine.c,5.15,tine.id)
    }
  }
  for(let k=0;k<2;k++){
    const i=2*head+k
    const rod=get('feelers',i),lug=get('shoulders',i),slide=get('slides',i)
    const side=j?1:-1,lane=j?k:1-k
    near(rod.x-side*rod.a,lug.x-side*lug.a,rod.id)
    near(lug.y-lug.b,rod.y+rod.b,lug.id)
    near(rod.z,54+9.75*Math.cos(lane*tooth),rod.id)
    if(!moving&&phi>=150&&phi<=180){
      near(rod.y,pin.y,rod.id)
      const hit=p.digit===(k?9:0)
      const tangent=x-side*(9.75*Math.sin(lane*tooth)+.65)
      near(rod.x+side*rod.a,tangent+side*(hit?0:1.2),rod.id)
      if(hit){
        near(rod.x+side*rod.a,pin.x-side*pin.r,pin.id)
        near(rod.z,pin.z,pin.id)
        stats.contacts++
      }else near(lug.x+side*lug.a,slide.x-side*slide.a,slide.id)
    }
    if(moving||phi<=90||phi>=240)near(rod.x+side*rod.a,x-side*16,'withdrawal')
    if((moving&&phi<=210)||(!moving&&phi>=180&&phi<=270)){
      near(slide.y+slide.b,get('clamps',head).y-.3,'held slide')
      const free=p.digit===(k?9:0)?0:1.2
      near(slide.x-side*slide.a,x-side*(9.75*Math.sin(lane*tooth)+.65+20-free),'retained stroke')
    }
  }
  if(moving){
    const stop=get('bolt'),dog=at('Pickup dogs')
    if(phi>=read&&phi<=21){
      near(stop.x-stop.a,dog.x+dog.a,'dog stop')
      if(stop.y+stop.b<dog.y||Math.abs(stop.z-dog.z)>dog.c)throw Error('Bolt misses dog')
      stats.bolts++
    }
    if(phi>=60&&phi<=165){
      const key=at('Decade keys'),shoe=at('Decade shoes',row)
      near(key.x+key.a,4+pitch,'single tooth')
      near(key.y,shoe.y,'selected counter')
      near(shoe.x-shoe.a,key.x+key.a,'counter seat')
    }
    if(phi>=165)near(turn,1,'counter advance')
    for(const [i,r] of phase.rows.entries())if(i!==row)near(r.moved,0,'unselected wheel')
  }
  candidates(zone,(a,b)=>{
    if(a.motion!=='counter'&&b.motion!=='counter'||gap(a,b)>=-eps||mate(a,b))return
    throw Error(a.id+' / '+b.id+' at '+phi+'° on '+p.axis+'['+row+']')
  })
  stats.poses++
}

export function auditCounters(step=.5){
  if(!(step>0&&step<=30))throw RangeError('Invalid counter sweep')
  const {engine,m}=fixture()
  const stats={step,poses:0,contacts:0,bolts:0,tests:0,counts:0}
  function inspect(stops,full){
    const phases=new Set(full?stops:m.stroke.kind==='sense'?[90,150,180,240,360]:[read,65,125,165,360])
    if(full)for(let i=0;i<360;i+=step)phases.add(i)
    for(const phi of [...phases].sort((a,b)=>a-b)){
      for(const hit of stops)if(hit>m.phi&&hit<=phi&&hit<360)m.tick(hit)
      m.phi=phi
      engine.update(m,true,'engine')
      inspectCounters(engine,m,stats)
    }
    m.tick(360)
  }
  for(const axis of ['J','Q']){
    const j=axis==='J',n=j?16:17
    for(let i=0;i<=n;i++){
      const row=i%n
      const digit=i===n-1?(j?9:8):i===0?(j?0:9):i===1?(j?1:0):(i%8)+1
      m.lift=row*selector.spacing
      m.axes[axis].digits[row]=digit
      const counter=detectorPlan(axis,row,digit)
      m.done=false
      m.sequence=[{kind:'sense',axis,direction:1,counts:Array(n).fill(0),counter},
        {kind:'count',axis,counter,direction:j?-1:1}].slice(0,i===0?1:2).values()
      m.next()
      inspect(testStops,i===n-1)
      stats.tests++
      if(i===0){
        if(!counter.blocked)throw Error('End stop missed')
        continue
      }
      inspect(millStops,i===n-1)
      stats.counts++
    }
  }
  return stats
}
