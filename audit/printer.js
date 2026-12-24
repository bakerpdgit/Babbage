// Installed clearance of the printer, and proof that the drawn types, paper
// and pawls stand where the solver says.
import {Box3,Matrix4,Raycaster,Vector3} from 'three'
import {fixture} from './transmission.js'
import {collect,clashes,loose} from './install.js'
import {decks} from './decks.js'
import {Machine} from '../core/machine.js'
import {press,types,slack} from '../core/printer.js'
import {pitch,tooth} from '../core/contact.js'
import {drive as D} from '../core/transfer-drive.js'
import {stations} from '../core/transmission.js'
import {platen,face} from '../geometry/printer.js'

const v=new Vector3(),pose=new Matrix4(),north=new Vector3(0,0,-1),sight=new Raycaster()
const near=(a,b,id,tolerance=1e-6)=>{if(!(Math.abs(a-b)<=tolerance))throw Error(id+' stands '+(a-b).toFixed(4)+' mm out of place')}
// Faces which are meant to run or lie against each other.
const joints=[
  [/^Paper$/,/^(Platen|Paper roll|Paper spool)$/],[/^Inked cloth$/,/^(Cloth roll|Cloth spool|Paper|Paper roll)$/],
  [/^Paper (cord)$/,/pulley/],[/^Cloth (cord)$/,/pulley/],
  [/^Paper (pawl|detent)$/,/^Paper ratchet$/],[/^Pawl shoulder$/,/^Pawl spring$/],[/^Detent shoulder$/,/^Detent spring$/],
  [/^Order lug printer$/,/^Order wire printer/]
]
export const joint=(a,b)=>joints.some(([p,q])=>p.test(a.name)&&q.test(b.name)||p.test(b.name)&&q.test(a.name))
export function inspectPrinter(engine,m,t,stats){
  const p=n=>engine.printer.parts.get(n),box=n=>new Box3().setFromObject(p(n),true),f=t.printer,u=f?.near??0
  // The carriage hangs on its line, and the line on its lever.
  near(p('Paper carriage')?.position.z??engine.printer.carriage.position.z,-u,'Carriage')
  const lug=box('Carriage lug'),core=box('Carriage core'),lever=engine.cardDrive.parts.get('Line pin prPress')
  near(core.max.z,lug.min.z,'Carriage line',.01)
  near(69.5-lever.position.z,u,'Lever of the printer')
  // While the racks stand, the type of every figure is before the platen.
  if(f&&t.phi>=180&&t.phi<=255)for(const [i,r] of t.rows.entries()){
    const die=box('Types '+i),d=r.moved
    if(types(i)[d]===undefined)throw Error('Row '+i+' stands between two types')
    near(p('Types '+i).position.x-d*pitch,platen.x,'Type '+i,1e-6)
    near(die.max.z,face,'Type face '+i,.001)
    stats.types=(stats.types??0)+1
  }
  // The accumulator is read like a Store column: its fork, the rod above the
  // fork, its zero stop and its sign wheel all follow the solver.
  if(f){
    const at=(name,x,z,wide)=>{
      const o=engine.root.getObjectByName(name),b=new Box3()
      if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,pose);b.copy(o.geometry.boundingBox).applyMatrix4(pose)
        if(Math.abs((b.min.x+b.max.x)/2-x)<wide&&Math.abs((b.min.z+b.max.z)/2-z)<wide)return b
      }
      throw Error('No '+name+' at the accumulator')
    }
    const head=at('Selector heads',-252,68,4),rod=engine.routing.parts.get('A clutch core')
    near(head.max.y,297-D.clutchGap*t.sourcePlate,'Fork of the accumulator',1e-4)
    near(rod.position.y-rod.scale.y/2,head.max.y,'Rod of the accumulator',1e-4)
    const {x,z,bank}=stations.find(p=>p.id==='A'),e=-bank.side
    at('Catch rails',x-e*2,z+e*(t.drive.tip+8.6),.02)
    near(engine.accumulator.sign.rotation.y,t.signSteps*tooth,'Sign wheel of the accumulator')
    stats.read=(stats.read??0)+1
  }
  // Paper and cloth fill the gap at the impression, and nothing else does.
  const gap=box('Platen').min.z-face
  near(gap,.3+press.travel-u,'Platen',.03)
  if(u===press.travel){
    near(box('Paper').min.z-face,.18,'Paper',.02);near(box('Inked cloth').min.z-face,.03,'Inked cloth',.02)
    stats.pressed=(stats.pressed??0)+1
  }
  // The pawl stands against the tooth which it holds, and the wheel turns
  // only while it does.
  const wheel=p('Paper ratchet'),pawl=box('Paper pawl')
  if(f&&f.wound>.02&&f.wound<1){
    if(press.travel-u<=slack)throw Error('The paper moves before the types are free')
    sight.set(v.set(pawl.min.x+.02,276.5,pawl.min.z+.5),north)
    const [hit]=sight.intersectObject(wheel,false)
    near(hit?hit.distance:NaN,.5,'Paper pawl',.03)
    stats.wound=(stats.wound??0)+1
  }
  if(u===0)near(pawl.min.x,platen.x+press.edge,'Pawl at rest',.02)
}
// The print stroke of three cards, the turn which follows each, and a turn
// in which the racks bring figures from a wheel to the arithmetic part.
export const cases=['first','second','third','after','read','write']
export function find(id){
  const m=new Machine(decks.print()),nth={first:1,second:2,third:3,after:1}[id]
  let seen=0
  while(!m.done){
    if(m.stroke.kind==='print'&&++seen===nth){
      if(id==='after')m.step('cycle')
      return [m,m.cycle]
    }
    if(!nth&&m.stroke.route?.store?.kind===id)return [m,m.cycle]
    m.step('cycle')
  }
  throw Error('No stroke of the kind '+id)
}
export const shares=cases
export function auditPrinter(step=.5,only){
  const {engine}=fixture(),set=collect(engine,engine.printer.root),found=new Map()
  const stats={step,poses:0,clear:0,strokes:[]}
  for(const id of only===undefined?shares:[only]){
    const [m,cycle]=find(id)
    for(let phi=0;phi<360;phi+=step){
      m.seek(cycle*360+phi);engine.update(m,true,'engine');engine.root.updateMatrixWorld(true)
      try{inspectPrinter(engine,m,m.view,stats)}catch(e){throw Error(id+' '+phi+'°: '+e.message)}
      if(phi%Math.max(step,2.5)===0){clashes(set,joint,found,id+'@'+phi);stats.clear++}
      if(phi%60===0){
        const adrift=loose(set,/^type\.\d+$/)
        if(adrift.length)throw Error('Unsupported at '+id+' '+phi+'°: '+adrift.slice(0,6).join(' · '))
      }
      stats.poses++
    }
    stats.strokes.push(id+' '+cycle)
  }
  if(found.size)throw Error('Printer fouls:\n'+[...found].slice(0,30).map(([k,f])=>k+' at '+f.label+' '+f.at).join('\n'))
  return {...stats,solids:set.own.length,neighbours:set.others.length,tested:set.tested}
}
export function mergePrinter(parts){
  const total={...parts[0],strokes:parts.flatMap(p=>p.strokes)}
  for(const p of parts.slice(1))for(const k of ['poses','clear','types','pressed','wound','read','tested'])total[k]=(total[k]??0)+(p[k]??0)
  if(total.strokes.length!==shares.length||!(total.types>0&&total.pressed>0&&total.wound>0&&total.read>0))throw Error('Incomplete sweep of the printer')
  return total
}
