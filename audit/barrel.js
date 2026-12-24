import {inspectMill} from './decision.js'
// [CONCEIVED] Installed barrel audit. Rotor hardware has circular swept
// bounds. A candidate inside a sweep gets a four-axis XZ separating test.
import {Box3,Matrix4,Vector3} from 'three'
import {installedDrive,inspectDrive} from './barrel-drive.js'
import {Machine} from '../core/machine.js'
import {keyTravel,operators} from '../core/operation.js'
import {cardStops} from '../core/variable.js'
import {barrelFrame,studs,position,pitchAngle,rowY,lugY,readComb} from '../core/barrel.js'
import {inventory,fixture} from './transmission.js'
import {near,intersect} from './variable.js'
import {guides} from './train.js'

const eps=.00005
function bounds(o){
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
  return o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)
}
function envelope(o,b){
  const box=bounds(o)
  if(o.parent===b.rotor){
    const r=o.geometry.type==='CylinderGeometry'?o.geometry.parameters.radiusTop:
      Math.hypot(Math.hypot(o.position.x,o.position.z)+o.scale.z/2,o.scale.x/2)
    box.min.x=138-r;box.max.x=138+r;box.min.z=55-r;box.max.z=55+r
  }else if(b.links.includes(o.parent)){
    box.max.z-=o.parent.position.z
    box.min.z=box.max.z-o.scale.z-keyTravel
  }else if(o===b.parts.get('Bolt')){
    box.min.z=88;box.max.z=106
  }else if(o.parent===b.slide){
    box.translate(new Vector3(0,0,-b.slide.position.z))
    box.min.z-=5
    if(/^(Finger|Tail|Collar) /.test(o.name))box.max.z+=2.5
    if(o.name.startsWith('Spring ')){box.min.z=99;box.max.z=110}
  }
  return box
}
// These followers ride on parts of the Mill. Their working contacts are
// inspected at every handoff in the sweep, not over a swept envelope.
const riding=/^(Pilot shoe |Pickup (?!head$)|Counter tab|Counter blade|Trip toe |Trip tail )/
function neighbours(engine,solids,swept){
  const others=[]
  // A rail with its forks fills little of its bounding box. These solids are
  // tested against the drawn faces of all their neighbours in audit/spacers.js.
  const forked=new Set([engine.heads.spacers.root,engine.rear.spacers.root])
  for(const o of [...inventory(engine),...guides(engine.train.parts.values())]){
    others.push([o.name,new Box3(new Vector3(o.x-o.a,o.y-o.b,o.z-o.c),
      new Vector3(o.x+o.a,o.y+o.b,o.z+o.c))])
  }
  for(const group of ['steam','train','heads','rear','outputs','routing']){
    engine[group].root.traverseVisible(o=>{
      if(!o.isMesh||forked.has(o.parent)||forked.has(o.parent?.parent)||group==='train'&&o.userData.points)return
      if(!o.isInstancedMesh){others.push([o.name,bounds(o),o]);return}
      if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
      const mat=new Matrix4()
      for(let i=0;i<o.count;i++){
        o.getMatrixAt(i,mat)
        others.push([o.name,o.geometry.boundingBox.clone().applyMatrix4(mat.premultiply(o.matrixWorld))])
      }
    })
  }
  // Only the end of a translating key shares its swept volume with
  // its own extension. Inspect the actual faces again at every sample.
  const region=new Box3()
  for(const {o,box} of solids){
    if(![box.min,box.max].every(p=>[p.x,p.y,p.z].every(Number.isFinite)))throw Error('Unbounded part '+o.name)
    region.union(box)
  }
  for(const [name,outer,mesh] of others){
    if(!intersect(region,outer))continue
    for(const {o,box} of solids){
      if(!intersect(box,outer))continue
      if(/^Extension /.test(o.name)&&['Key '+o.name.at(-1),'Output '+o.name.at(-1)].includes(name))continue
      // A bent cable's bounding box includes the entire inside of
      // every bend. Test each installed tube interval on a broad hit.
      if(mesh?.userData.points&&!guides([mesh]).some(({x,y,z,a,b,c})=>
        intersect(box,new Box3(new Vector3(x-a,y-b,z-c),new Vector3(x+a,y+b,z+c)))))continue
      if(swept&&riding.test(o.name))continue
      throw Error(o.name+' obstructed by '+name)
    }
  }
  return others.length
}
function strikes(a,b){
  const m=a.matrixWorld.elements,n=b.matrixWorld.elements
  if(Math.abs(m[13]-n[13])>=(a.scale.y+b.scale.y)/2-eps)return false
  const x=m[12]-n[12],z=m[14]-n[14]
  for(const t of [m,n])for(const i of [0,8]){
    const u=t[i],v=t[i+2]
    const radius=r=>Math.abs(u*r[0]+v*r[2])+Math.abs(u*r[8]+v*r[10])
    if(2*Math.abs(x*u+z*v)>=radius(m)+radius(n)-2*eps*Math.hypot(u,v))return false
  }
  return true
}
function candidates(b,solids){
  const pairs=[]
  for(const [j,{o:a,box}] of solids.entries())for(let k=0;k<j;k++){
    const {o:c,box:other}=solids[k]
    if(!intersect(box,other))continue
    if(a.parent===b.rotor&&c.parent===b.rotor){
      // The plated drum ends at the root plane of each stud and lug.
      if(a.geometry.type==='BoxGeometry'&&c.geometry.type==='BoxGeometry'){
        if(strikes(a,c))throw Error(a.name+' fitted across '+c.name)
      }else if(c.name!=='Drum'&&c.name!=='Wheel')throw Error('Overlapping rotor hubs')
      continue
    }
    if(a.name.startsWith('Spring ')||c.name.startsWith('Spring ')){
      // Check the annulus and its two seats separately below.
      const [wire,part]=a.name.startsWith('Spring ')?[a,c]:[c,a]
      if(['Finger','Tail','Collar'].some(piece=>part.name===piece+' '+wire.name.split(' ')[1]))continue
      if(part.parent===b.slide&&/^(Rail|Land) /.test(part.name)&&
        (part.position.z+part.scale.z/2<=49||part.position.z-part.scale.z/2>=55))continue
      throw Error(wire.name+' interferes with '+part.name)
    }
    if(a.geometry.type!=='BoxGeometry'||c.geometry.type!=='BoxGeometry')
      throw Error('Round clearance '+a.name+' / '+c.name)
    pairs.push([a,c])
  }
  return pairs
}

export function installedBarrel(engine){
  const b=engine.readers.barrel
  engine.root.updateMatrixWorld(true)
  const solids=[]
  for(const [name,o] of b.parts){
    if(!o.visible||!o.parent||o.name!==name)throw Error('Missing '+name)
    solids.push({o,box:envelope(o,b)})
  }
  const adjacent=neighbours(engine,solids)
  const pairs=candidates(b,solids)
  const {geometry}=b.parts.get('Spring 0')
  const points=geometry.attributes.position
  for(let i=0;i<points.count;i++){
    const r=Math.hypot(points.getX(i),points.getY(i))
    if(r<=Math.hypot(.9,.9)||r>=1.9)throw Error('Spring outside seat')
  }
  for(const [id,bits] of studs.entries()){
    for(let i=0;i<16;i++){
      const o=b.parts.get('Stud '+id+' '+i)
      if(!!o!==!!(bits&(1<<i)))throw Error('Stud pattern '+id)
      if(o)radial(o,position(id),rowY(i),33.5)
    }
  }
  for(let i=0;i<4;i++)radial(b.parts.get('Lug '+i),i+1,lugY(i),33.5)
  for(let i=0;i<32;i++)radial(b.parts.get('Tooth '+i),i+.5,21,34)
  function radial(o,slot,y,r){
    near(o.rotation.y,slot*pitchAngle,o.name+' angle')
    near(o.position.x,r*Math.sin(o.rotation.y),o.name+' X')
    near(o.position.z,r*Math.cos(o.rotation.y),o.name+' Z')
    near(o.position.y,y,o.name+' Y')
    near(r-o.scale.z/2,32,o.name+' root')
    if(o.parent!==b.rotor)throw Error('Detached '+o.name)
  }
  return {pairs,adjacent,parts:solids.length,drive:installedDrive(engine,solids,(e,s)=>neighbours(e,s,true))}
}

export function inspectBarrel(engine,f,keys,setup=installedBarrel(engine),stats={poses:0,contacts:0}){
  const b=engine.readers.barrel
  b.root.updateMatrixWorld(true)
  engine.readers.operation.selector.root.updateWorldMatrix(true,true)
  const get=name=>b.parts.get(name)
  const at=name=>get(name).matrixWorld.elements
  const front=name=>at(name)[14]-get(name).scale.z/2
  const back=name=>at(name)[14]+get(name).scale.z/2
  const label=' at flat '+f.position
  near(b.rotor.rotation.y,-f.position*pitchAngle,'Barrel angle')
  near(front('Bolt'),92-4*f.bolt,'Index bolt')
  near(front('Keeper'),107-5*f.seat,'Comb keeper')
  if(f.moving&&(front('Bolt')<92-eps||f.seat))throw Error('Locked during index')
  if(f.seat===1)near(front('Keeper'),back('Bolt'),'Bolt keeper lost contact')
  for(const [a,c] of setup.pairs)if(strikes(a,c))throw Error(a.name+' strikes '+c.name+label)

  for(let i=0;i<4;i++){
    const cap=engine.readers.operation.selector.parts.get('Output '+i)
    const rod='Extension '+i,rise='Riser '+i,arm='Bridge '+i,tip='Stop '+i
    const face=bounds(cap)
    near(front(rod),face.max.z,'Link to output '+i)
    near(at(rod)[12],(face.min.x+face.max.x)/2,'Link centring')
    near(at(rod)[13],130,'Link height')
    near(back(rod),front(rise),'Riser foot')
    near(at(rise)[12],at(rod)[12],'Riser alignment')
    near(at(rise)[13]+get(rise).scale.y/2,at(arm)[13]-.9,'Bridge joint')
    near(at(arm)[12]+get(arm).scale.x/2,at(rise)[12]+.9,'Right elbow')
    near(at(arm)[12]-get(arm).scale.x/2,at(tip)[12]-.9,'Left elbow')
    near(at(arm)[14],at(rise)[14],'Bridge alignment')
    near(at(tip)[13],lugY(i),'Stop height')
    near(back(tip),front(arm),'Stop joint')
    near(front(tip),91.5-keys[i],'Stop reach')
    near(at(tip)[12]+get(tip).scale.x/2,136.8,'Stop face')
    if(keys[i]===keyTravel&&f.position===i+1){
      const lug=bounds(get('Lug '+i))
      near(lug.min.x,at(tip)[12]+get(tip).scale.x/2,'Lug seat')
      if(lug.max.z-front(tip)<1.29)throw Error('Stop misses lug')
      stats.contacts++
    }
  }

  let bits=0
  for(let i=0;i<16;i++){
    const finger='Finger '+i,collar='Collar '+i,wire='Spring '+i
    const base=92.5-5*f.seat,tip=front(finger)
    const stud=get('Stud '+f.address+' '+i)
    const lift=tip-base
    near(at(finger)[12],138,'Finger centre')
    near(at(finger)[13],rowY(i),'Finger row')
    near(front(collar),back(finger),'Finger collar')
    near(back(collar),front('Tail '+i),'Tail joint')
    near(at(wire)[14],back(collar),'Spring seat')
    near(at(wire)[14]+get(wire).scale.z,110-5*f.seat,'Spring compression')
    if(f.seat&&stud){
      const face=bounds(stud)
      near((face.min.x+face.max.x)/2,at(finger)[12],'Stud centre')
      near((face.min.y+face.max.y)/2,at(finger)[13],'Stud height')
      near(tip,Math.max(base,face.max.z),'Finger contact')
    }else near(lift,0,'Unloaded finger')
    if(lift>1.25)bits|=1<<i
  }
  if(f.seat===1&&readComb(f.address,bits).bits!==f.bits)throw Error('Installed word differs')
  stats.poses++
}

// The bolt and fingers are stationary during an index. Bound every
// intervening orientation, including an entire tooth between samples.
export function checkIndexSweep(b,pairs,p){
  const from=position(p.word.address),to=position(p.to)
  const margins={bolt:Infinity,finger:Infinity,idleStop:Infinity}
  for(const pair of pairs){
    const rotor=pair.find(o=>o.parent===b.rotor)
    if(!rotor)continue
    const fixed=pair[0]===rotor?pair[1]:pair[0]
    const box=bounds(fixed)
    const reach=box.min.z-55
    const outer=Math.hypot(rotor.position.x,rotor.position.z)+rotor.scale.z/2
    const half=rotor.scale.x/2
    const gap=reach-Math.hypot(outer,half)
    if(fixed.name==='Stop '+(p.lane-1)){
      // From 0 to 180 degrees the lug cannot reach to the left of
      // its seated face. Beyond 180 degrees bound Z up to the farthest
      // return angle. Even the longest permitted stroke stops short.
      const a=(p.lane-Math.max(from,to))*pitchAngle
      const z=(p.lane-Math.min(from,to))*pitchAngle
      if(a<0||z>=2*Math.PI||box.max.x>138-half+eps||
        z>Math.PI&&reach<=Math.max(0,outer*Math.cos(z))+half)
        throw Error('Lug crosses selected stop during index')
    }else{
      if(gap<=eps)throw Error(fixed.name+' inside sweep of '+rotor.name)
      const k=fixed.name==='Bolt'?'bolt':fixed.name.startsWith('Finger ')?'finger':'idleStop'
      margins[k]=Math.min(margins[k],gap)
    }
  }
  return margins
}

// Pass one operator to sample only the strokes entered by its key. Every
// share still runs the whole programme, so mergeBarrel can compare them.
export function auditBarrel(step=.5,only){
  if(!(step>0&&step<=30))throw RangeError('Invalid barrel sample interval')
  const {engine}=fixture(),setup=installedBarrel(engine)
  const takeoffs=[...engine.barrelDrive.parts.values()].filter(o=>
    riding.test(o.name))
  const stats={step,handoffs:0,parts:setup.parts,neighbours:setup.adjacent,candidates:setup.pairs.length,
    poses:0,contacts:0,turns:0,cards:0,edges:[],entries:{}}
  const {count,adjacent,segments,pairs}=setup.drive
  Object.assign(stats,{driveParts:count,driveNeighbours:adjacent,conduitSegments:segments,
    drivePairs:pairs.length,drivePoses:0,profileContacts:0,selectedContacts:0,fenceReadings:0,bankContacts:0,retainedReadings:0,camContacts:0,rollerContacts:0})
  function drive(f,phi){
    // The other rear probes have their own audits. Park their followers
    // while checking shaft registration through every transmitted angle.
    engine.rear.update({stroke:{},steam:m.steam},{phi},'barrelCams')
    engine.barrelDrive.update(f)
    near(engine.rear.parts.get('Rear shaft').rotation.y,
      engine.barrelDrive.parts.get('Camshaft').rotation.y,'Common shaft phase')
    inspectDrive(engine,f,setup.drive,stats)
  }
  const m=new Machine({bootstrap:true}),seen=new Set(),paths=new Set(),changes=new Set()
  const mine=op=>only===undefined||op===only
  let sampled=0
  const angles=new Set([...cardStops,0,30,60,180,210,240,255,270,273,330,345,355,356,357,357.125,357.5,359,359.25,360])
  for(let a=0;a<360;a+=step)angles.add(a)
  // Include selector travel and each profile edge in the short
  // clamp and lifting strokes, including intermediate flank contacts.
  for(const [a,b] of [[5,7.5],[250,252.5],[270,278],[350.5,355]])for(let t=a;t<=b;t+=.125)angles.add(t)
  for(let a=356;a<=360;a+=1/16)angles.add(a)
  const dense=[...angles].sort((a,b)=>a-b)
  while(!m.done){
    const p=m.stroke.barrel
    if(m.stroke.operation&&mine(m.card.op)){
      const op=m.card.op
      const handoff=(m.operation?.locked??'home')+'>'+op
      const sample=changes.has(handoff)?cardStops:dense
      changes.add(handoff)
      for(const phi of sample){
        if(phi===360)break
        m.advance(phi-m.phi)
        engine.readers.update(m,'engine')
        const view=m.view
        inspectBarrel(engine,view.barrel,view.operation.keys,setup,stats)
        drive(view.barrel,phi)
      }
      stats.cards++
      stats.entries[op]=(stats.entries[op]??0)+1
    }
    if(p){
      if(p.late)m.advance(270)
      const path=operators[p.lane-1]+':'+p.word.command+'>'+p.to
      if(mine(operators[p.lane-1])&&!paths.has(path)){
        // Before replay, check the actual Mill contacts while the
        // clamped readings and the selector are simultaneously visible.
        let capturedScan
        for(const phi of p.late?[270,270.75,271.5,272.25,273,273.5,274,277.5]:[0,5,5.75,6.5,7,7.5]){
          m.advance(phi-m.phi)
          engine.update(m,true,'engine')
          engine.root.updateMatrixWorld(true)
          const f=m.view.barrel
          inspectDrive(engine,f,setup.drive)
          capturedScan=inspectMill(engine,f,phi,capturedScan)
          neighbours(engine,takeoffs.map(o=>({o,box:bounds(o)})))
          stats.handoffs++
        }
      }
    }
    m.step('cycle')
    if(!p)continue
    stats.turns++
    if(m.barrel.command!==p.to)throw Error('Barrel lost stroke')
    const edge=p.word.command+'>'+p.to
    const path=operators[p.lane-1]+':'+edge
    if(paths.has(path))continue
    paths.add(path)
    if(!seen.has(edge))stats.edges.push(edge)
    seen.add(edge)
    if(!mine(operators[p.lane-1]))continue
    sampled++
    // Replay the actual captured stroke with its retained key. Before
    // the branch is latched, the conditional cam has zero displacement.
    engine.readers.operation.selector.update(null,{keys:p.keys},'engine')
    for(const phi of dense){
      const f=barrelFrame(p,phi)
      engine.readers.barrel.update(f,p.keys)
      inspectBarrel(engine,f,p.keys,setup,stats)
      drive(f,phi)
      if(phi===(p.late?270:60)&&p.word.address!==p.to){
        const gaps=checkIndexSweep(engine.readers.barrel,setup.pairs,p)
        stats.indexClearance??={...gaps}
        for(const k in gaps)stats.indexClearance[k]=Math.min(stats.indexClearance[k],gaps[k])
      }
    }
  }
  if(m.barrel.address)throw Error('Barrel away from home')
  Object.assign(stats,{paths:paths.size,keyedPaths:sampled,keyChanges:changes.size})
  return only===undefined?completeBarrel(stats):stats
}
const added=['handoffs','poses','contacts','cards','drivePoses','profileContacts','selectedContacts','fenceReadings',
  'bankContacts','retainedReadings','camContacts','rollerContacts','selectorCams','forkSeats','keyPickups','gearContacts',
  'selectorSeats','bladeSeats','keyedPaths','keyChanges']
export function mergeBarrel(shares){
  const [total,...rest]=structuredClone(shares)
  for(const share of rest)for(const k of new Set([...Object.keys(share),...Object.keys(total)])){
    if(added.includes(k))total[k]=(total[k]??0)+(share[k]??0)
    else if(k==='entries')Object.assign(total.entries,share.entries)
    else if(k==='indexClearance')for(const id in share[k])total[k][id]=Math.min(total[k][id],share[k][id])
    else if(JSON.stringify(total[k])!==JSON.stringify(share[k]))throw Error('Barrel shares disagree on '+k)
  }
  return completeBarrel(total)
}
function completeBarrel({paths,...stats}){
  if(stats.keyedPaths!==paths)throw Error('Unsampled barrel transition')
  if(stats.selectorCams!==6*stats.poses||!stats.bladeSeats||!stats.forkSeats||!stats.handoffs||!stats.selectorSeats||stats.keyPickups!==4*stats.poses||
    stats.gearContacts!==34*stats.poses)throw Error('Incomplete decision or gear sweep')
  if(!stats.selectedContacts||stats.profileContacts!==5*stats.poses||!stats.rollerContacts||stats.drivePoses!==stats.poses||stats.cards!==120||!Array.from(operators).every(op=>stats.entries[op])||
    stats.edges.length!==48||!stats.contacts)throw Error('Incomplete barrel sweep')
  return stats
}
