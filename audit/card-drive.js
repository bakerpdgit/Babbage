// Installed clearance of the card camshaft, and proof that each lever
// arrives where the solver says.
import {Box3,Raycaster,Vector3} from 'three'
import {fixture} from './transmission.js'
import {collect,clashes,loose} from './install.js'
import {Machine} from '../core/machine.js'
import {layout,banks} from '../geometry/card-drive.js'

const trainCount=Object.keys(layout).length,leverCount=Object.keys(layout).filter(id=>!/Trip$/.test(id)).length
// Faces which are meant to run against each other: [one part, the other].
export const joints=[
  [/^Web /,/^Tappet /],[/^Cam /,/^Knife /],[/^Pivot bush /,/^Pivot /],[/^(Pivot|Hub) num/,/^Hub (rail|.*Trip)/],
  [/^Sprocket (\S+) /,/^Ladder link (\S+) /],[/^Rack tooth (\S+) /,/^Pinion (\S+)$/],[/^Pawl (\S+)$/,/^Ratchet (\S+)$/],
[/^Journal /,/^Card (flexible )?shaft$/],
  [/^Card spur 0$/,/^(Card spur 1|Head flexible shaft|Control extension)$/],
  [/^Prism coupling/,/^(Variable axle|Lip 134|Bearing 134|Ladder link)/],[/^Rail rod|^Rail foot/,/^(Lift rail|Rail spring)/]
]
// Bodies which are bolted to a moving part of the readers.
export const bolted=/^(press|operation|number|reverse\.groove)\.?/
export const joint=(a,b)=>joints.some(([p,q])=>{
  const pair=(x,y)=>{
    const u=x.name.match(p),v=y.name.match(q)
    return u&&v&&(!u[1]||!v[1]||u[1]===v[1])
  }
  return pair(a,b)||pair(b,a)
})
const near=(a,b,id,tolerance=1e-6)=>{if(Math.abs(a-b)>tolerance)throw Error(id+' stands '+(a-b).toFixed(4)+' mm out of place')}
const v=new Vector3(),up=new Vector3(0,1,0),box=new Box3()
const sight=new Raycaster()
// Look up from each knife: the drawn cam must stand on its edge.
function contact(cam,knife,id){
  sight.set(v.set(knife.position.x,225,77),up)
  const [hit]=sight.intersectObject(cam,false)
  if(!hit)throw Error('No cam above knife '+id)
  near(hit.point.y,knife.position.y+.75,'Knife '+id,.05)
}
// Each index axle must run right through both of its bushes.
function journals(drive){
  for(const [id,bushes] of [['index','ab'],['numIndex','cd']])for(const n of bushes){
    const a=new Box3().setFromObject(drive.parts.get('Index axle '+id)),b=box.setFromObject(drive.parts.get('Index bush '+n))
    if(a.min.x>b.min.x+1e-6||a.max.x<b.max.x-1e-6||a.max.y-a.min.y>3.5||a.max.z-a.min.z>3.5)throw Error('Index axle '+id+' is out of bush '+n)
  }
}
// The slotted levers must pass through both of their pins.
export function inspectCardDrive(drive,s,t,stats){
  const p=n=>drive.parts.get(n)
  for(const [id,{x,pz,ends,out,push,line}] of Object.entries(layout)){
    if(/Trip$/.test(id))continue
    const input=p('Input pin '+id),hub=p('Hub '+id)
    const angle=hub.parent.rotation.x,a=input.position.z-pz
    near(input.position.y,217-Math.tan(angle)*a,'Input pin '+id)
    const bank={op:'operation',va:'variable',nu:'number'}[id.slice(0,2)]
    if(out==='down'&&/Detent$/.test(id))near(p('Detent pin '+bank).position.z,pz-Math.tan(angle)*(217-p('Detent pin '+bank).position.y),'Detent pin '+bank)
    if(ends)for(const e of ends)near(p('Press pin '+e).position.z,pz-Math.tan(angle)*(217-p('Press pin '+e).position.y),'Press pin '+e)
    if(/ndex$/.test(id)){const q=p('Crosshead pin '+id);near(q.position.y,217-Math.tan(angle)*(q.position.z-pz),'Crosshead pin '+id)}
    if(line){const q=p('Line pin '+id);near(q.position.z,pz-Math.tan(angle)*(217-q.position.y),'Line pin '+id)}
    if(push){const q=p('Rail pin '+id);if(q.position.y>217-Math.tan(angle)*(q.position.z-pz)+1e-6)throw Error('Rail above lever '+id)}
    stats.pins=(stats.pins??0)+1
  }
  for(const id of Object.keys(layout))contact(p('Cam '+id),p('Knife '+id),id)
  journals(drive)
  stats.cams=(stats.cams??0)+trainCount
  // Each rod meets the reader part it moves.
  const reader=drive.readers
  for(const [bank,x0] of Object.entries(banks)){
    const press=reader[bank],lock=press.parts.get('Detent crosshead'),slide=press.parts.get('Slide 1')
    near(p('Detent pin '+bank).position.z,lock.getWorldPosition(v).z,'Detent '+bank)
    near(p('Press post '+layout[{operation:'opPress',variable:'varPress',number:'numPress'}[bank]].ends[1]).position.z,slide.getWorldPosition(v).z,'Press '+bank)
    stats.rods=(stats.rods??0)+2
  }
  near(p('Release rod').position.y-173.7,reader.operation.selector.parts.get('Latch bar').getWorldPosition(v).y-131.7,'Latch bar')
  near(p('Reset arm').position.z+2,reader.operation.selector.parts.get('Return comb').getWorldPosition(v).z,'Return comb')
  near(p('Rail foot railUp').position.y,reader.number.bankStops.parts.get('Lift rail').getWorldPosition(v).y,'Lift rail')
}
export function auditCardDrive(step=.5,only){
  const {engine}=fixture(),m=new Machine(),drive=engine.cardDrive
  const set=collect(engine,drive.root),found=new Map(),stats={step,poses:0}
  // Number card, its load stroke, a card read forwards and one passed
  // backwards, an address, both ways of the Store, and the judging of a card.
  const back=()=>{while(!(m.stroke.reader?.step<0))m.step('cycle');return m.cycle}
  const kind=id=>()=>{while(m.stroke.kind!==id&&m.stroke.route?.store?.kind!==id)m.step('cycle');return m.cycle}
  const starts=[()=>0,()=>1,()=>12,back,kind('address'),kind('read'),kind('write'),kind('judge')].filter((_,i)=>only===undefined||i===only)
  for(const find of starts){
    const cycle=find()
    m.seek(cycle*360)
    for(let phi=0;phi<360;phi+=step){
      m.seek(cycle*360+phi)
      const t=m.view
      // Its neighbours move with it, or their shared parts would not meet.
      drive.update(m.stroke,t);engine.backing.update(m,t)
      engine.address.update(m,t,drive.trip,engine.backing.pawls);engine.readers.update(m,'engine');engine.supervisor.update(m,t)
      engine.root.updateMatrixWorld(true)
      inspectCardDrive(drive,m.stroke,t,stats)
      if(phi%Math.max(step,2.5)===0)clashes(set,joint,found,cycle+'@'+phi)
      if(phi%30===0){
        const rest=loose(set,bolted)
        if(rest.length)throw Error('Unsupported parts at '+cycle+'@'+phi+': '+rest.join('; '))
      }
      stats.poses++
    }
  }
  if(found.size)throw Error('Card drive fouls:\n'+[...found].map(([k,f])=>k+' at '+f.label+' '+f.at).join('\n'))
  return {...stats,solids:set.own.length,neighbours:set.others.length,tested:set.tested}
}
export const shares=[0,1,2,3,4,5,6,7]
export function mergeCardDrive(parts){
  const total={...parts[0]}
  for(const p of parts.slice(1))for(const k of ['poses','pins','rods','cams','tested'])total[k]+=p[k]
  if(parts.length!==shares.length||total.pins!==leverCount*total.poses||total.rods!==6*total.poses||total.cams!==trainCount*total.poses)throw Error('Incomplete card-drive sweep')
  return total
}
