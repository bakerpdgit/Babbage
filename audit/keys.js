// Installed clearance of the keys between the command lines and the rails of
// the fingers, and proof that what is drawn is what the solver reads: a rail
// can go in past the drawn blades if, and only if, the solver lets it in.
import {Box3,Vector3} from 'three'
import {fixture} from './transmission.js'
import {collect,clashes,loose,meet,placed} from './install.js'
import {stand,allows,teeth,digitPull,pull} from '../core/keys.js'
import {rails} from '../core/spacers.js'
import {pressed,lugs} from '../core/command.js'
import {press,forkThrow,shuttleThrow} from '../core/pack.js'
import {banks,bladeX,ends} from '../geometry/spacers.js'
import {beams,port,pack,face} from '../geometry/keys.js'
import {work,trial,least} from './decks.js'
import {bankOf} from './spacers.js'

// The wires and pins run in their sheaths, which are drawn solid. A wire has
// an end at each of its two mouths and nothing drawn between them.
const mounted=/^(fixed|wire\.|spring\.port)/
export const joint=(a,b)=>{
  const pair=(x,y)=>/^Key line /.test(x.name)&&(/^(Key pin|Key tip) /.test(y.name)&&x.name.split(' ')[2]===y.name.split(' ')[2]||x.name==='Key line pack'&&/^Pack (tip|pin)$/.test(y.name))
  return pair(a,b)||pair(b,a)
}
const near=(a,b,id,tolerance=.02)=>{if(!(Math.abs(a-b)<=tolerance))throw Error(id+' stands '+(a-b).toFixed(3)+' mm out of place')}
const box=o=>new Box3().setFromObject(o,true),v=new Vector3()
const laneOf=id=>id in banks.reader.lanes?'reader':'rear'
export const crossed=Object.fromEntries(Object.keys(rails).map(id=>{
  const which=laneOf(id),[a,b]=ends(id,which)
  return [id,Object.keys(bladeX).filter(k=>(k in banks.rear.lanes)===(which==='rear')&&bladeX[k]>a&&bladeX[k]<b)]
}))
// Push one drawn rail until its teeth would stand in the blades, and see which
// of them have no slot there.
export function barred(engine,id,list=crossed[id]){
  const rail=bankOf(engine,laneOf(id)).parts.get('Rail '+id),was=rail.position.x
  rail.position.x=-1.25;rail.updateMatrixWorld(true)
  const out=list.filter(k=>{const o=engine.keys.parts.get('Key blade '+k);return meet(rail,o)})
  rail.position.x=was;rail.updateMatrixWorld(true)
  return out
}
// Every command with every answer which the latches can hold.
export function proveKeys(engine){
  const seen=new Set(),stats={states:0,rails:0,held:0}
  for(let c=0;c<lugs.length;c++)for(const opposed of [false,true])for(const order of [-1,0,1])for(const digit of [false,true])for(const home of [false,true]){
    const r=pressed(c),q={opposed,less:order<0,digit,home},key=JSON.stringify([r,opposed,order,digit,home])
    if(seen.has(key))continue
    seen.add(key)
    engine.keys.update({down:id=>r[id]?press:0,opposed:opposed?3:0,less:3*order,digit:digit?0:digitPull,home:home?pull:0})
    engine.keys.root.updateMatrixWorld(true)
    const at=stand(r,q)
    for(const [id,d] of Object.entries(at))near((id in banks.rear.lanes?1:-1)*engine.keys.parts.get('Key blade '+id).position.z,d,'Blade '+id,.001)
    for(const id of Object.keys(teeth)){
      const by=barred(engine,id),want=Object.keys(teeth[id]).filter(k=>!allows(id,at,n=>n===k))
      if(by.sort().join()!==want.sort().join())throw Error('Rail '+id+' is held by '+(by.join(' ')||'nothing')+' and should be held by '+(want.join(' ')||'nothing')+' in command '+c)
      stats.rails++;if(by.length)stats.held++
    }
    stats.states++
  }
  return stats
}
export function inspectKeys(engine,m,stats={}){
  const {keys,supervisor,routing,countdown}=engine,s=m.stroke,phi=m.phi,t=m.view,note=k=>{stats[k]=(stats[k]??0)+1}
  const get=(set,n)=>{const o=set.parts.get(n);if(!o)throw Error('No solid '+n);return o},p=n=>get(keys,n)
  const moved=id=>Math.abs(box(get(supervisor,'Mill key '+id)).max.z-(id in banks.rear.lanes?19.75:172.15))
  // A blade stands on its plunger and moves with it.
  for(const id of Object.keys(bladeX))if(supervisor.parts.has('Mill key '+id)){near(Math.abs(p('Key blade '+id).position.z),moved(id),'Blade '+id,.001);note('blades')}
  // Each beam leans on an arm and on the pin of a wire, and carries its blade.
  for(const [id,{ends:[a,b],arm,wire}] of Object.entries(beams)){
    const o=p('Key beam '+id),back=x=>v.set(x-bladeX[id],0,.4).applyMatrix4(o.matrixWorld).z
    near(box(p('Key arm '+arm)).min.z-.05,back(a),'Beam '+id+' on its arm',.05)
    near(box(p('Key pin '+wire)).min.z,back(b),'Beam '+id+' on its wire',.05)
    near(p('Key blade '+id).position.z,o.position.z-(face-.4),'Blade '+id+' on its beam',.001);note('beams')
  }
  near(box(p('Key pin home')).min.z,box(p('Key blade home')).max.z,'Blade home on its wire',.001)
  // The horns take up 1 mm of play before they push.
  const gap=(a,b)=>Math.max(0,box(b).min.x-box(a).max.x)
  const sign=get(routing,'Sign dog').position.x+211,order=get(routing,'Order dog').position.x+197
  near(gap(p('Key horn tip opposed'),p('Key tip opposed')),Math.max(0,1-sign),'Wire at the sign dog')
  near(gap(p('Key tip less'),p('Key horn tip less')),Math.max(0,1+order),'Wire at the order dog')
  near(box(p('Key horn tip opposed')).min.x,box(get(routing,'Sign dog')).min.x,'Horn on the sign dog',.001)
  near(box(p('Key horn tip less')).min.x,box(get(routing,'Order dog')).min.x,'Horn on the order dog',.001)
  near(gap(get(countdown,'Count home arm place'),p('Key tip home')),0,'Wire at the place rocker',.12);note('horns')
  // The two long beams, and what the fork and the shuttle make of them.
  {
    const o=p('Key beam port'),mid=(port.I+port.subtract)/2,back=x=>v.set(x-mid,0,.5).applyMatrix4(o.matrixWorld).z
    for(const id of ['I','subtract'])near(box(p('Key arm '+id)).min.z-.05,back(port[id]),'Shuttle beam at '+id,.03)
    near(box(p('Key pin port')).min.z,back(port.end),'Wire of the shuttle',.03)
    const power=(t.bank??t.selector)?.cam.drive,fork=power?.fork??0,slide=power?.slide??0
    if(power&&!t.selector)near(back(port.end)-port.face,slide,'Shuttle',.03)
    const T=p('Pack beam'),at=(x,y)=>v.set(x,y,0).applyMatrix4(T.matrixWorld)
    for(const [id,y] of [['pick',pack.half],['shift',-pack.half]])near(at(.5,y).x,id==='pick'?box(get(supervisor,'Mill key pick')).min.x-.05:box(p('Key arm shift')).min.x-.05,'Fork beam at '+id,.12)
    if(power)near(pack.y-at(-pack.arm,0).y,fork,'Fork',.03)
    if(!engine.bars)engine.bars=engine.root.getObjectByName('Control slides')
    const bar=k=>new Box3().setFromBufferAttribute(engine.bars.geometry.attributes.position).applyMatrix4(placed(engine.bars,k))
    near(box(p('Pack tip')).min.y,bar(4).max.y,'Wire on the fork',.03);near(box(p('Key tip port')).max.x,bar(5).min.x,'Wire on the shuttle',.03)
    note('drives')
  }
  // A rail which could go in has gone in, and no other. The bails hold them
  // back while the blades move.
  const set=s.rails??{}
  if(phi>=22&&phi<=338)for(const id of Object.keys(teeth)){
    const {bail}=rails[id],waits=bail==='late'
    if(bail==='bolts'||waits&&phi<255)continue
    const by=barred(engine,id,Object.keys(teeth[id])),x=-bankOf(engine,laneOf(id)).parts.get('Rail '+id).position.x
    if(waits&&!set[id]&&!by.length)throw Error('Nothing holds the rail '+id)
    if(!waits&&!!set[id]!==!by.length)throw Error('Rail '+id+(by.length?' should be held by '+by.join(' '):' is free but stays out'))
    if(by.length?x<1.89:x>.001)throw Error('Rail '+id+' stands '+x.toFixed(2)+' mm out');note(by.length?'held':'in')
  }
  return stats
}
// One stroke for each command and each answer of the latches which the decks reach.
const reach=()=>{
  const out=new Map()
  for(const make of [work,least,trial]){
    const m=make()
    while(!m.done){
      const {command}=m.barrel,q=m.work,s=m.stroke,notch=(q.order??q.choice?.order)?.notch??0
      const end=s.counter?.blocked??s.probe?.last??''
      const key=[command,!!q.choice?.opposed,notch<0,end].join(' ')
      if(!out.has(key))out.set(key,[make,m.cycle])
      m.step('cycle')
    }
  }
  return [...out]
}
export const shares=[0,1,2,3],room=1.2*2**30
export function auditKeys(step=.5,only){
  const {engine}=fixture(),set=collect(engine,engine.keys.root),found=new Map(),stats={step,poses:0,clear:0,strokes:[]}
  const events=[1.5,2.5,3.5,5,210,217,222,235,240,255,285,315,330,338,345,353,355,355.3,355.6,356]
  const angles=[...new Set([...Array.from({length:Math.ceil(360/step)},(_,i)=>i*step),...events])].sort((a,b)=>a-b)
  const mine=reach().filter((_,i)=>only===undefined||i%shares.length===only)
  if(!only){engine.update(least(),true,'engine');engine.root.updateMatrixWorld(true);Object.assign(stats,{proof:proveKeys(engine)})}
  for(const [id,[make,cycle]] of mine){
    const m=make();while(m.cycle<cycle)m.step('cycle')
    for(const phi of angles){
      // Between its events nothing moves here, so every fifth sample is enough.
      if(!events.includes(phi)&&phi%(5*step)&&phi>6&&phi<354)continue
      m.seek(cycle*360+phi);engine.update(m,true,'engine');engine.root.updateMatrixWorld(true)
      try{inspectKeys(engine,m,stats)}catch(e){throw Error('Command '+id+' '+phi+'°: '+e.message)}
      clashes(set,joint,found,id+'@'+phi);stats.clear++
      if(phi===0||phi===240){
        const adrift=loose(set,mounted)
        if(adrift.length)throw Error('Unsupported at '+id+' '+phi+'°: '+adrift.slice(0,4).join(' · '))
      }
      stats.poses++
    }
    stats.strokes.push(id)
  }
  if(found.size)throw Error('Keys foul:\n'+[...found].slice(0,12).map(([k,f])=>k+' at '+f.label+' '+f.at).join('\n'))
  return {...stats,solids:set.own.length,neighbours:set.others.length,tested:set.tested}
}
export function mergeKeys(parts){
  const total={...parts[0],strokes:parts.flatMap(p=>p.strokes)}
  for(const p of parts.slice(1))for(const k of ['poses','clear','blades','beams','horns','drives','held','in','tested'])total[k]=(total[k]??0)+(p[k]??0)
  if(new Set(total.strokes.map(s=>s.split(' ')[0])).size<lugs.length-1)throw Error('Incomplete sweep of the keys')
  return total
}
