// Installed clearance of the supervising barrel and the command rails, and
// proof that the drawn studs, rings and lugs say what the solver reads.
import {Box3,Raycaster,Vector3} from 'three'
import {fixture} from './transmission.js'
import {collect,clashes,loose} from './install.js'
import {flats,rails} from '../core/supervisor.js'
import {lugs as commands,commandRails} from '../core/command.js'
import {way} from '../geometry/mill-lines.js'
import {railX,travel} from '../geometry/supervisor.js'
import {lugs,ports,keys,beam} from '../geometry/orders.js'
import {work,trial} from './decks.js'

export {work}

// Parts fixed to a moving part of another mechanism.
const mounted=/^(fixed|rocker|barrel|hook|line|key|gate|tray|address)/
// Faces which are meant to run in each other: [one part, the other].
export const joints=[
  [/^Drive sprocket /,/^Drive link /],[/^Supervisor tooth (\S+) /,/^Pinion shoe (\S+)$/],[/^Card shaft$/,/^Drive sprocket 0$/],
  [/^End hook$/,/^(?:Pin tails|Variable pins)$/],
  // Each wire enters its own sheath.
  [/^Mill line (.*)$/,/^Mill (?:feeler|wire) (.*)$/],
  // The knives have a flat edge. Their true contact is measured below.
  [/^Supervisor cam /,/^(?:Cradle|Index|Bail|Clamp) knife$/]
]
export const joint=(a,b)=>joints.some(([p,q])=>{
  const pair=(x,y)=>{const u=x.name.match(p),v=y.name.match(q);return u&&v&&(!v[1]||u[1]===v[1])}
  return pair(a,b)||pair(b,a)
})

const near=(a,b,id,tolerance=.02)=>{if(!(Math.abs(a-b)<=tolerance))throw Error(id+' stands '+(a-b).toFixed(4)+' mm out of place')}
const v=new Vector3(),sight=new Raycaster()
const box=o=>new Box3().setFromObject(o,true) // the true outline, also of a tilted part
// Gap between the flat edge of a knife and the cam below it. The rim is cut
// where a wall of the edge would stand, so a flank counts as it is drawn.
export function gap(cam,knife){
  const g=cam.geometry.attributes.position,p=knife.geometry.parameters,half=p.depth/2,tri=[0,1,2].map(()=>new Vector3())
  const turn=knife.matrixWorld.clone().invert().multiply(cam.matrixWorld)
  let best=-Infinity
  for(let i=0;i<g.count;i+=3){
    tri.forEach((q,k)=>q.fromBufferAttribute(g,i+k).applyMatrix4(turn))
    tri.forEach((a,k)=>{
      const b=tri[(k+1)%3]
      if(Math.abs(a.z)<=half)best=Math.max(best,a.y)
      for(const e of [-half,half])if((a.z-e)*(b.z-e)<0)best=Math.max(best,a.y+(e-a.z)/(b.z-a.z)*(b.y-a.y))
    })
  }
  return -p.height/2-best
}
// Free way from one solid to the next along an axis.
const between=(a,b,axis)=>box(b).min.getComponent(axis)-box(a).max.getComponent(axis)
export function inspectSupervisor(engine,m,t,stats){
  const {supervisor,cardDrive}=engine,f=t.supervisor,p=n=>{
    const o=supervisor.parts.get(n);if(!o)throw Error('No solid '+n);return o
  },phi=m.phi
  // Each knife stands on its cam, whatever the solver says about the lift.
  for(const [id,name] of [['cradle','Cradle'],['index','Index'],['finger','Bail'],['clamp','Clamp']]){
    near(gap(p('Supervisor cam '+id),p(name+' knife')),0,name+' knife',.05);stats.knives=(stats.knives??0)+1
  }
  // Which studs reach the rails as drawn? The clamp holds what they pushed.
  const pushed=id=>box(p('Rail '+id)).min.z-74.5
  if(f.cradle===0){
    const seen=new Set()
    for(const [name,o] of supervisor.parts)if(/^Stud /.test(name)){
      o.updateWorldMatrix(true,false)
      const tip=v.set(0,.5,0).applyMatrix4(o.matrixWorld)
      if(tip.z>70&&Math.abs(tip.y-435.9)<1){
        const id=name.slice(5).split('.')[0]
        near(tip.x,railX(rails.indexOf(id)),'Stud '+id);near(tip.z-74.5,pushed(id),'Rail '+id,.05);seen.add(id)
      }
    }
    for(const id of rails)if(seen.has(id)!==pushed(id)>1)throw Error('Rail '+id+' moves without its stud')
    if(phi>9&&phi<350)throw Error('The drum still stands at the rails')
    stats.studs=(stats.studs??0)+seen.size
  }
  for(const id of rails)near(pushed(id),travel*Math.max(f.rails[id]?f.rail:0,f.soon?.[id]?f.next:0),'Rail '+id,.001)
  // Every line meets the lug, spacer, port or plate at its far end.
  for(const id of Object.keys(lugs))near(box(p('Order wire '+id+'.far')).max.x,box(cardDrive.parts.get('Order lug '+id)).min.x,'Line '+id,.05)
  for(const id of Object.keys(ports))near(box(p('Order wire '+id+'.far')).min.z,box(p('Port pin '+id)).max.z,'Port '+id,.05)
  // Each pilot of the Mill stands on what it feels or hangs by its sleeve on
  // its plate. A sleeve below the lips keeps them open.
  if(f.rail<=.72||f.rail>=.92||phi>180)for(const [id,name,under] of [['mill','Early','Bank beam early'],['entry','Home','Address 0.0']]){
    const q=n=>engine.barrelDrive.parts.get(n),sleeve=q(name+' collar'),on=box(q(name+' pilot')).min.y-box(q(under)).max.y,hang=box(sleeve).min.y-box(p('Pilot lip 1 '+id)).max.y
    if(on<-.01||Math.min(on,Math.abs(hang))>.01)throw Error(name+' pilot stands '+on.toFixed(3)+' mm over its rail and '+hang.toFixed(3)+' mm over its plate')
    if(hang<-.01)stats.fallen=(stats.fallen??0)+1
  }
  // A beam bears on its rail and on its bar, and moves the bar only when the
  // rail and the condition both push it.
  for(const [id,own] of [['hold',['run','mill']],['reverse',['more','number']]]){
    const bar=p('Key bar '+id),moved=box(bar).min.z-(beam.z+2*beam.r+beam.gap),both=own.some(k=>f.rails[keys[k]]&&f.feel[k]===1),still=own.every(k=>f.feel[k]===0||f.feel[k]===1)
    const free=Math.min(...own.map(k=>{near(between(p('Rail '+keys[k]),p('Key roller top '+k),2),0,'Beam '+k,.03);return between(p('Key roller pivot '+k),bar,2)}))
    if(free<-.03)throw Error('A beam cuts the '+id+' bar by '+(-free).toFixed(3))
    if(moved>.01)near(free,0,'Key bar '+id,.03)
    if(still&&phi>10&&phi<332&&both!==moved>.7)throw Error('The '+id+' bar moved '+moved.toFixed(2)+' mm')
    if(id==='hold'&&f.finger===1&&phi>334&&phi<350&&both!==between(p('Bail pin'),p('Bail slot lip 1'),0)>0)throw Error('The bail pin does not follow the hold bar')
  }
  // The points of the two feelers stand on their noses or in the gap.
  for(const [tip,solid,axis] of [['Run point','Run sector',2],['Home point','Home disc',0]]){
    const far=box(p(tip)).max.getComponent(axis)-1
    sight.set(p(tip).getWorldPosition(v).setComponent(axis,far),new Vector3().setComponent(axis,1))
    const [hit]=sight.intersectObject(p(solid),false),d=hit?hit.distance-1:NaN
    if(!(d>-.05&&d<.3))throw Error(tip+' stands '+d.toFixed(3)+' mm off '+solid)
  }
  // The lugs of the command in force bear on their rails, and on no others.
  const r=t.barrel.register,command=r.drops[0]
  if(command>=0&&r.depth===4)for(const [k,id] of commandRails.entries()){
    const down=55.6-box(p('Command rail '+id)).max.y,lug=supervisor.parts.get('Command lug '+command+' '+id)
    if(commands[command].includes(id)){
      near(box(lug).min.y,box(p('Command rail '+id)).max.y,'Command lug '+id,.01)
      near(between(p('Command pin '+id),p('Command pad '+id),1),0,'Command pin '+id,.01)
      if(down<1.5)throw Error('Command rail '+id+' was not pressed')
      const {place}=way(id,0,0),axis=place==='decade'?0:2,plate=p('Mill plate '+place+' 12.5'),key=p('Mill key '+id)
      near(place==='rear'?between(plate,key,2):between(key,plate,axis),1.85+down,'Mill key '+id,.02)
    }else if(down>.001)throw Error('Command rail '+id+' was pressed without a lug')
    stats.lugs=(stats.lugs??0)+1
  }
}
// The drum stands at the rails for 3 degrees only, so that angle is always kept.
const angles=step=>[...Array.from({length:Math.ceil(360/step)},(_,i)=>i*step),7.5].filter((p,i,list)=>list.indexOf(p)===i).sort((a,b)=>a-b)
// One stroke for every flat in use, and those where the drum is held, turns
// back or lets the deck end. A case is found by running until it comes up.
const at=s=>flats[s.supervisor.flat]?.id,moved=s=>s.supervisor.next.moved
export const cases={
  ...Object.fromEntries(flats.map(({id})=>[id,s=>at(s)===id])),
  'result again':s=>at(s)==='result'&&moved(s)<0,
  'deck ends':s=>at(s)==='load'&&moved(s)>0,
  'Mill ends':s=>at(s)==='Mill'&&moved(s)>0,
  'run held':s=>at(s)==='card'&&!moved(s)
}
export const shares=[...Object.keys(cases),'commands']
export function find(id){
  const m=id==='run held'?trial():work()
  while(!m.done){
    const s=m.stroke,cycle=m.cycle
    m.step('cycle')
    if(cases[id](s))return [m,cycle]
  }
  throw Error('No stroke of the kind '+id)
}
// The first turn of each command.
export function all(){
  const m=work(),seen=new Map()
  while(!m.done){
    const id=m.barrel.command
    if(at(m.stroke)==='Mill'&&!seen.has(id))seen.set(id,m.cycle)
    m.step('cycle')
  }
  if(seen.size!==28)throw Error('Only '+seen.size+' commands')
  return [m,...seen.values()]
}
export function auditSupervisor(step=.5,only){
  const {engine}=fixture(),set=collect(engine,engine.supervisor.root),found=new Map()
  const stats={step,poses:0,clear:0,strokes:[]}
  for(const id of only===undefined?shares:[only]){
    const [m,...cycles]=id==='commands'?all():find(id),stride=id==='commands'?Math.max(step,7.5):step
    for(const cycle of cycles)for(const phi of angles(stride)){
      m.seek(cycle*360+phi);engine.update(m,true,'engine');engine.root.updateMatrixWorld(true)
      try{inspectSupervisor(engine,m,m.view,stats)}catch(e){throw Error(id+' '+phi+'°: '+e.message)}
      if(phi%(id==='commands'?60:Math.max(step,2.5))===0){clashes(set,joint,found,id+'@'+phi);stats.clear++}
      if(phi%(id==='commands'?180:60)===0){
        const adrift=loose(set,mounted)
        if(adrift.length)throw Error('Unsupported at '+id+' '+phi+'°: '+adrift.slice(0,4).join(' · '))
      }
      stats.poses++
    }
    stats.strokes.push(id+' '+cycles)
  }
  if(found.size)throw Error('Supervising barrel fouls:\n'+[...found].slice(0,12).map(([k,f])=>k+' at '+f.label+' '+f.at).join('\n'))
  return {...stats,solids:set.own.length,neighbours:set.others.length,tested:set.tested}
}
export function mergeSupervisor(parts){
  const total={...parts[0],strokes:parts.flatMap(p=>p.strokes)}
  for(const p of parts.slice(1))for(const k of ['poses','clear','knives','studs','lugs','tested'])total[k]=(total[k]??0)+(p[k]??0)
  if(total.strokes.length!==shares.length)throw Error('Incomplete sweep of the supervising barrel')
  return total
}
