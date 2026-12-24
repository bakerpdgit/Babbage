import {slotGap,installActuator,inspectActuator} from './actuator.js'
import {bladeGap,isBlade,installLocks,inspectLocks} from './pitch-lock.js'
import {selectorCuts} from '../core/actuator.js'
import {inspectDecision} from './decision.js'
// [CONCEIVED] Drive checks use installed matrices. A radial profile,
// journal or spring is checked against its mating surface separately.
import {gearJoint,gearGap,installGears,inspectGears} from './gearing.js'
import {installPower,inspectPower} from './decoder-power.js'
import {installDecoder,inspectDecoder} from './decoder.js'
import {ratioFixture,extremes} from './ratio-fixture.js'
import {Box3,Vector3} from 'three'
import {barrelFrame,position,pitchAngle} from '../core/barrel.js'
import {cams,tracks,rollerRadius} from '../core/barrel-drive.js'
import {guides} from './train.js'
import {intersect,near} from './variable.js'

const pi=Math.PI
const around=(p,x,y,z)=>new Box3(new Vector3(p.x-x,p.y-y,p.z-z),new Vector3(p.x+x,p.y+y,p.z+z))
function shape(o){
  const n=o.name,p=o.position,axis=o.userData.axis
  // Full rotary envelopes, independent of tessellation angle.
  const w=o.userData.wheel,s=o.userData.sweep
  if(w||s){
    const {axis,depth}=w??s,r=w?w.m*(w.n/2+1):s.r
    return around(s??p,...[0,1,2].map(i=>i===axis?depth/2:r))
  }
  if(n.startsWith('Pilot cam '))return around(p,selectorCuts.find(c=>c.id===n.slice(10)).w/2,24.5,24.5)
  if(n.startsWith('Timing '))return around(p,1,25.5,25.5)
  if(n.startsWith('Cam ')){
    const c=cams.find(c=>'Cam '+c.name===n)
    return around(p,1,25+c.h,25+c.h)
  }
  if(n==='Plate witness')return around(new Vector3(p.x,311,55),.125,22,22)
  if(n==='Roller')return around(p,4,1.7,4)
  const ring=o.userData.journal
  if(ring)return around(p,...[0,1,2].map(i=>i===ring.axis?ring.depth/2:ring.r))
  if(axis!==undefined)return around(p,...[0,1,2].map(i=>i===axis?o.scale.y/2:o.scale.x))
  if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
  return o.geometry.boundingBox.clone().applyMatrix4(o.matrixWorld)
}
// Bores, pins and springs of the locks and gauge noses. Their audits
// measure each of these seats separately.
function lockJoint(n,s){
  const id=n.split(' ').slice(2).join(' ')
  if(/^(Lock|Gantry) bush /.test(n))return s==='Lock '+id
  if(n==='Draw bush')return s==='Tongue draw'
  // The end of a casing is seated in its own socket.
  if(n.startsWith('Mount ')||n.startsWith('Gauge bearing '))return s==='Cord '+n.split(' ').at(-1)
  if(n.startsWith('Search socket '))return s===(n.endsWith('96')?'Cord ordinary':'Cord conditional')
  if(n==='Tongue bush')return s==='Tongue core'
  if(n==='Tongue spring')return s==='Tongue core'
  if(n.startsWith('Lock arm '))return s==='Lock ram '+id
  if(/ (cushion|guide) \d$/.test(n)){
    const gauge=n.replace(/ (cushion|guide) \d$/,'')
    return s===gauge||s===n.replace('cushion','guide')
  }
  return false
}
function mated(a,b){
  const n=a.name,s=b.name
  if(n.startsWith('Pilot cam ')&&(s==='Extension axle'||s==='Pilot knife '+n.slice(10)))return true
  if(n.startsWith('Pilot bush ')&&s==='Pilot extension '+n.slice(11))return true
  if(n.startsWith('Knife guide ')&&s==='Pilot stem '+n.slice(12))return true
  if(n.startsWith('Gate gland ')&&s==='Gate pull '+n.slice(11))return true
  if(n.startsWith('Actuator guide ')&&s==='Actuator core '+n.slice(15))return true
  if(n.startsWith('Actuator spring ')&&s==='Actuator core '+n.slice(16))return true
  if(n.startsWith('Rod spring ')&&s==='Outlet '+n.slice(11))return true
  if(n.startsWith('Fork ring ')&&s==='Clutch '+n.slice(10))return true
  if((n==='Home collar'||n==='Early collar')&&s===n.replace('collar','pilot'))return true
  if(n.startsWith('Clutch flange ')&&s==='Clutch '+n.split(' ')[2])return true
  if(n.startsWith('Bias coil ')&&s==='Bias strand '+n.slice(10))return true
  if(n.startsWith('Bias bush ')&&s==='Bias strand '+n.slice(10))return true
  if(gearJoint(n,s))return true
  if(lockJoint(n,s))return true
  if(s==='Extension axle'&&(n.startsWith('Timing ')||n==='Auxiliary journal'))return true
  if(n.startsWith('Timing ')&&s==='Stylus '+n.slice(7))return true
  if(n.startsWith('Mount ')&&s===({tray:'Tray core',lift:'Bail core',clamp:'Clamp core'})[n.slice(6)])return true
  if(n.startsWith('Search socket ')&&s==='Search core '+n.slice(14))return true
  if(n.startsWith('Gauge bearing ')&&s==='Input wire '+n.slice(14))return true
  if(s==='Camshaft'&&n==='Plate witness')return true
  if(s==='Plate'&&n==='Face plug')return true
  if(s==='Camshaft'&&(n.startsWith('Cam ')||n.startsWith('Journal ')||n==='Plate'))return true
  if(s==='Spindle'&&(n==='Crown'||n==='Roller'||n.startsWith('Thrust ')))return true
  if(n.startsWith('Cam ')){
    const id=n.slice(4)
    return ['Knife ','Seat ','Follower ','Spring '].some(prefix=>s===prefix+id)
  }
  const [type,id]=n.split(' ')
  return ((type==='Guide'||type==='Spring')&&s==='Follower '+id)||
    (type==='Ferrule'&&s==='Input '+id)||
    ((type==='Bush'||type==='Return')&&s==='Core '+id)
}
// A ring clears a neighbour outside its rim. It also clears a coaxial
// shaft or sleeve which fits through its bore.
function ringGap(a,b){
  const ring=a.userData.journal
  if(!ring)return false
  const i=(ring.axis+1)%3,j=(ring.axis+2)%3,at=(o,k)=>o.position.getComponent(k)
  const dx=at(b,i)-at(a,i),dy=at(b,j)-at(a,j)
  const r=b.userData.journal?.axis===ring.axis?b.userData.journal.r:b.userData.axis===ring.axis?b.scale.x:null
  if(r!==null)return Math.hypot(dx,dy)>=ring.r+r-1e-5||Math.hypot(dx,dy)+r<=ring.bore+1e-5
  const {min,max}=shape(b),gap=(k,c)=>Math.max(0,min.getComponent(k)-c,c-max.getComponent(k))
  return Math.hypot(gap(i,at(a,i)),gap(j,at(a,j)))>=ring.r-1e-5
}
// First resolve geared contacts and the YZ and XZ pilot slots.
// The walking beam and selector rockers use XY separating axes.
function xyOverlap(a,b){
  if(gearGap(a,b)||gearGap(b,a)||slotGap(a,b)||bladeGap(a,b)||ringGap(a,b)||ringGap(b,a))return false
  if(!a.rotation.z&&!b.rotation.z)return true
  const pin=a.userData.axis===2?a:b.userData.axis===2?b:null
  const flat=pin===a?b:a
  if(pin&&flat.geometry.type==='BoxGeometry'){
    const dx=pin.position.x-flat.position.x,dy=pin.position.y-flat.position.y
    const c=Math.cos(flat.rotation.z),s=Math.sin(flat.rotation.z)
    return Math.hypot(Math.max(0,Math.abs(dx*c+dy*s)-flat.scale.x/2),
      Math.max(0,Math.abs(dy*c-dx*s)-flat.scale.y/2))<pin.scale.x-1e-5
  }
  if(a.geometry.type!=='BoxGeometry'||b.geometry.type!=='BoxGeometry')return true
  const l=a.matrixWorld.elements,r=b.matrixWorld.elements
  for(const m of [l,r])for(const i of [0,4]){
    const x=m[i],y=m[i+1]
    const project=t=>Math.abs(t[0]*x+t[1]*y)+Math.abs(t[4]*x+t[5]*y)
    if(2*Math.abs((l[12]-r[12])*x+(l[13]-r[13])*y)>=project(l)+project(r)-1e-5)return false
  }
  return true
}

function boxes(o){
  if(!o.userData.points)return [{o,box:shape(o)}]
  return guides([o]).map(({x,y,z,a,b,c})=>({o,box:around({x,y,z},a,b,c)}))
}
function bore(o,axis,r){
  const {journal}=o.userData
  near(journal.bore,r,o.name+' bore')
  if(journal.axis!==axis)throw Error(o.name+' bore alignment')
}
// Verify the actual machined rim at all cut points, including the
// steepest return. A conical knife must open faster than the flank.
function profile(o,c){
  const p=o.geometry.attributes.position,seen=new Set()
  for(let i=0;i<p.count;i++){
    const x=p.getX(i),y=p.getY(i),r=Math.hypot(x,y)
    if(r<2){near(r,1.5,'Cam bore');continue}
    const k=(Math.round(Math.atan2(-y,-x)*360/pi)+720)%720
    near(r,c.radii[k],o.name+' flank '+k)
    seen.add(k)
    if(Math.abs(c.radii[k+1]-r)>3*r*pi/360)throw Error('Knife fouls '+o.name)
  }
  if(seen.size!==720)throw Error('Incomplete cam '+o.name)
}


// Independent check of the swept candidate list. Rebuild the broad
// phase from the installed pose and include every conduit segment.
// Run on service strokes, including pilot positions unused by Note G.
export function verifyDrivePairs(v,setup){
  const listed=new Map()
  for(const [a,b] of setup.pairs){
    if(!listed.has(a))listed.set(a,new Set())
    listed.get(a).add(b)
  }
  const solids=[...v.parts.values()].flatMap(boxes).sort((a,b)=>a.box.min.x-b.box.min.x)
  let checked=0
  for(let i=0;i<solids.length;i++){
    const {o:a,box}=solids[i]
    for(let j=i+1;j<solids.length;j++){
      const {o:b,box:bounds}=solids[j]
      if(bounds.min.x>box.max.x)break
      if(a===b||!intersect(box,bounds)||mated(a,b)||mated(b,a))continue
      if(!listed.get(a)?.has(b)&&!listed.get(b)?.has(a))throw Error('Missing sweep pair '+a.name+' / '+b.name)
      checked++
    }
  }
  return checked
}

export function installedDrive(engine,barrelSolids,neighbours){
  const v=engine.barrelDrive,get=n=>v.parts.get(n)
  const initial=v.frame,connections=v.connections
  const all=[...v.parts.values()]
  const solids=all.flatMap(boxes)
  const rear=engine.rear.parts.get('Rear shaft')
  const points=get('Takeoff').userData.points
  near(rear.position.x+rear.scale.y/2,points[0][0],'Takeoff input')
  near(get('Camshaft').position.x-get('Camshaft').scale.y/2,get('Extension axle').position.x+18,'Shaft joint')
  near(get('Extension axle').position.x-18,points.at(-1)[0],'Takeoff output')
  for(const [o,p] of [[rear,points[0]],[get('Extension axle'),points.at(-1)]]){
    near(o.position.y,p[1],'Shaft centre')
    near(o.position.z,p[2],'Shaft centre')
  }
  for(const [id,x,y,z] of [['Takeoff',0,0,0],['Camshaft',79.5,311,55],['Spindle',138,263,55],
    ['Thrust 266',138,266,55],['Thrust 348',138,348,55],['Journal 31',31,311,55],['Journal 108',108,311,55]]){
    const point=get(id).position
    near(point.x,x,id+' X');near(point.y,y,id+' Y');near(point.z,z,id+' Z')
  }
  near(get('Spindle').position.y-get('Spindle').scale.y/2,176,'Crown entry')
  const crown=engine.readers.barrel.parts.get('Crown').geometry.parameters.shapes
  near(crown.holes[0].curves[0].xRadius,1.5,'Spindle clearance')
  for(const c of cams){
    profile(get('Cam '+c.name),c)
    bore(get('Guide '+c.name),2,.55)
  }
  for(const [id] of tracks)bore(get('Ferrule '+id),2,.4)
  for(const id of ['bolt','comb'])bore(get('Bush '+id),2,.55)
  for(const n of ['Journal 31','Journal 108','Plate'])bore(get(n),0,1.5)
  for(const n of ['Thrust 266','Thrust 348'])bore(get(n),1,1.5)
  for(const o of all){
    if(o.parent!==v.root||!o.visible)throw Error('Missing drive part '+o.name)
    if(o.userData.points){
      near(o.position.length(),0,'Shifted conduit '+o.name)
      near(o.quaternion.w,1,'Conduit rotation')
      near(o.scale.distanceTo(new Vector3(1,1,1)),0,'Conduit stretch')
    }
    if(o.userData.spring){
      const pts=o.geometry.attributes.position
      // 20 rings per turn, seven vertices including the closing seam.
      // Bound each wire section against the section one winding above.
      for(let i=140;i<pts.count;i+=7){
        let upper=-Infinity,lower=Infinity
        for(let j=i;j<i+7;j++){
          upper=Math.max(upper,pts.getZ(j-140))
          lower=Math.min(lower,pts.getZ(j))
        }
        if(upper>=lower)throw Error('Overlapping turns '+o.name)
      }
      for(let i=0;i<pts.count;i++){
        const r=Math.hypot(pts.getX(i),pts.getY(i))
        if(r<=.55||r>1.25)throw Error('Coil outside seat '+o.name)
      }
    }
  }
  // Translation extrema occur at dwell boundaries. Include both
  // directions of the largest ratio, both banks and the neutral gates.
  for(const late of [true,false])for(const delta of extremes(late)){
    const p=ratioFixture(late,delta)
    for(const phi of [0,2.5,5,5.75,6.5,7.5,30,60,120,180,240,270,271.5,273,274,300,330,345,357.5,360]){
      v.update(barrelFrame(p,phi))
      v.root.updateMatrixWorld(true)
      for(const {o,box} of solids)if(!o.userData.points)box.union(shape(o))
    }
  }
  // Bound the independent Mill takeoffs as well as all four key
  // pins, including the full retained travel of the counter head.
  for(const t of [0,1]){
    const f=barrelFrame(null,0)
    f.keys=Array(4).fill(2.8*t)
    v.update(f,{sign:3*t,order:6*t-3,counter:1.2*t,head:11+251.8*t,
      decade:2*t,guard:{gate:t},minus:{gate:t}})
    v.root.updateMatrixWorld(true)
    for(const {o,box} of solids)if(!o.userData.points)box.union(shape(o))
  }
  // A bootstrap touches only some addresses in each field. Bound
  // every fence and slide independently, including service settings.
  const shift=new Vector3()
  const extend=(o,y,z)=>{
    const e=shape(o)
    const region=byPart.get(o)
    region.union(e.translate(shift.set(0,y,z)))
  }
  const byPart=new Map(solids.map(({o,box})=>[o,box]))
  v.update(barrelFrame(null,0))
  v.root.updateMatrixWorld(true)
  for(const o of all){
    const n=o.name
    if(/^Pilot (sign|order|counter|decade|width|guard|minus|entry|advance|service)$/.test(n))byPart.get(o).min.z=181.5
    if(/^(Slider |Pilot extension |Setting pin |Ratio pin )/.test(n))byPart.get(o).min.z=Math.min(byPart.get(o).min.z,200.6)
    if(/^(Setting (rod |lip |pin |cap )|Ratio pin )/.test(n)){
      const region=byPart.get(o)
      if(!n.startsWith('Setting rod '))region.max.y=214.5
      region.min.y=189.5
    }
    if(n.startsWith('Setting rod '))byPart.get(o).max.y=219.5
    if(n==='Pilot fence'||n==='Distributor toe')byPart.get(o).min.z=180.5
    if(n.startsWith('Outlet cap '))byPart.get(o).min.y=177
    if(n==='Home pilot')byPart.get(o).min.y=56.3
    // All ten pickup stations can run the full slot in service.
    if(n.startsWith('Amplifier ')){
      const r=byPart.get(o)
      if(/^Amplifier (out |tail )/.test(n))r.max.y=Math.max(r.max.y,259.2)
      if(/^Amplifier (in |rod )/.test(n))r.max.y=Math.max(r.max.y,238.2)
      if(n.includes(' lip ')||n.endsWith(' cap')){
        // The service fixture uses Next. Enclose all 45° of Entry,
        // including the rear corner moving behind the trunnion.
        r.max.y=260
        r.min.y=234.3
        r.min.z=n.endsWith(' cap')?215.7:191.2
        r.max.z=226.6
      }
    }
    if(n.startsWith('Planet ')&&!n.startsWith('Planet pin ')){
      const h=n.includes('datum')?428.4:411.6
      byPart.get(o).union(around({x:250,y:h,z:o.position.z},5,5,1.125))
    }
    if(/^(Address|Fence|Crook|Tooth|Lug|Shank|Toe|Dog) /.test(n)){
      const lane=Number(n.split(' ')[1].split('.')[1]??n.split(' ')[1])
      const dy=lane===0?2:0
      extend(o,dy,0)
      extend(o,dy-4,5)
    }else if(/^(Code slide|Anvil) /.test(n)){
      const z0=n.startsWith('Code')?120:115
      extend(o,0,z0-o.position.z)
      extend(o,0,z0+7.5-o.position.z)
    }else if(/^Bail (back|\d)$/.test(n)){
      extend(o,2,0)
      extend(o,-2,5)
    }else if(/^Signal (rail )?\d$/.test(n)||n.startsWith('Dog socket ')){
      const region=byPart.get(o)
      region.min.x=Math.min(179,region.min.x)
      if(n.startsWith('Dog socket '))region.min.z=171
    }else if(n.startsWith('Spring button ')||n.startsWith('Gauge ')&&/^Gauge (rod |return )?\d/.test(n)||n.startsWith('Branch ')){
      const region=byPart.get(o)
      region.min.z=Math.min(region.min.z,170)
      if(n.startsWith('Branch finger'))region.min.x=178.5
    }else if(n==='Retainer'||n==='Clamp shoe')byPart.get(o).min.x-=1
    if(/^(Scale |Moving datum)/.test(n)){
      byPart.get(o).min.x-=2
      byPart.get(o).max.x+=3
    }
    if(/^(Walking beam|Short lip|Long lip|Rocker (early|late|neck))/.test(n)){
      // Include intermediate extrema of the rotating rectangular lips.
      const e=byPart.get(o)
      e.min.x-=2;e.max.x+=2;e.min.y-=2;e.max.y+=2
    }
  }
  const adjacent=neighbours(engine,solids)
  const pairs=[]
  for(let i=0;i<solids.length;i++){
    const {o:a,box}=solids[i]
    const include=({o:b,box:region})=>{
      if(a===b||!intersect(box,region)||mated(a,b)||mated(b,a))return
      // Verify the rigid pitch strips once in a common frame.
      if(a.name.startsWith('Scale ')&&b.name.startsWith('Scale ')){
        if(intersect(shape(a),shape(b)))throw Error('Overlapping scale cuts')
        return
      }
      if(a.userData.points||b.userData.points)throw Error('Conduit conflict '+a.name+' / '+b.name)
      pairs.push([a,b])
    }
    for(let j=0;j<i;j++)include(solids[j])
    for(const part of barrelSolids)include(part)
  }
  v.update(initial,connections)
  v.root.updateMatrixWorld(true)
  installActuator(v)
  installLocks(v)
  return {gearing:installGears(v),power:installPower(v),decoder:installDecoder(v),pairs,adjacent,count:all.length,segments:solids.filter(s=>s.o.userData.points).length}
}

// Read back contacts independently of the animation setters. The
// envelope pass reduces the solid pairs to test at each shaft position.
export function inspectDrive(engine,f,setup,stats){
  const v=engine.barrelDrive,b=engine.readers.barrel,d=f.drive
  const get=n=>v.parts.get(n)
  const at=n=>get(n).position
  const lo=n=>at(n).z-get(n).scale.y/2
  const hi=n=>at(n).z+get(n).scale.y/2
  v.root.updateMatrixWorld(true)
  b.root.updateMatrixWorld(true)
  const boxes=new Map()
  const current=o=>{
    if(!boxes.has(o))boxes.set(o,shape(o))
    return boxes.get(o)
  }
  for(const [a,c] of setup.pairs){
    if(intersect(current(a),current(c))&&xyOverlap(a,c))
      throw Error(a.name+' strikes '+c.name+' at '+(-d.angle*180/pi)+' degrees')
  }
  inspectDecoder(engine,f,setup.decoder,stats)
  inspectActuator(v,d,stats)
  inspectLocks(v,d,stats)
  inspectDecision(engine,f,stats)
  inspectGears(v,d,setup.gearing,stats)
  inspectPower(v,f,setup.power,stats)
  near(get('Camshaft').rotation.y,d.angle,'Shaft registration')
  near(at('Plate').y,311,'Disc centre')
  near(at('Plate').z,55,'Disc centre')
  near(at('Roller').z,at('Spindle').z,'Roller guide')
  near(at('Roller').x,at('Spindle').x,'Roller guide')
  near(get('Plate').rotation.z,d.angle,'Disc phase')
  for(const [i,c] of cams.entries()){
    const n=c.name,h=d.lifts[i]
    const active=Number(c.late)===d.bank
    const tip=at('Knife '+n),gate=at('Spacer '+n)
    near(get('Cam '+n).rotation.z,d.angle,'Cam phase '+n)
    near(at('Cam '+n).y,311,'Cam centre')
    near(at('Cam '+n).z,55,'Cam centre')
    near(at('Cam '+n).x,c.x,'Cam lane')
    near(tip.x,c.x,'Knife lane')
    near(tip.y,311,'Knife ray')
    near(tip.z-1.5,80+h,'Knife contact '+n)
    near(lo('Seat '+n),tip.z+1.5,'Knife foot')
    near(hi('Seat '+n),lo('Follower '+n),'Stem')
    near(lo('Follower '+n),at('Spring '+n).z,'Spring seat')
    near(at('Spring '+n).z+get('Spring '+n).scale.z,95,'Return seat '+n)
    near(gate.y,315-(active?4*d.select:0),'Spacer travel')
    near(gate.z+3,at('Yoke '+c.id).z-1,'Spacer seat')
    if(active&&d.select===1)near(hi('Follower '+n),gate.z-3,'Lost drive '+n)
    if(h>0&&active&&gate.y!==311)throw Error('Loaded spacer '+n)
    if(get('Spring '+n).scale.z<6-1e-7)throw Error('Spring bound '+n)
  }
  for(const [id] of tracks){
    const u=at('Yoke '+id).z-105
    const step=id==='fork'||id==='comb'?3:1,out=step*u
    near(out,d.outputs[id],id+' crosshead')
    if(id==='bolt'||id==='comb'){
      near(hi('Input '+id),step>1?at('Step cap '+id).z-.25:104+u,'Cable input')
      if(step>1)near(at('Step cap '+id).z,105.65+out,'Cable input')
      near(lo('Input '+id),95,'Ferrule')
      const end=id==='bolt'?at('Bolt heel').z+.75:b.parts.get('Yoke').matrixWorld.elements[14]+5.5
      if(id==='bolt'){
        const bolt=b.parts.get('Bolt').matrixWorld.elements
        near(end,bolt[14]+7,'Bolt tab')
        near(at('Bolt heel').y+1.5,bolt[13]-1.5,'Heel attachment')
      }
      near(lo('Drawbar '+id),end,'Drawbar attachment '+id)
      near(hi('Drawbar '+id),lo('Button '+id),'Button')
      near(hi('Button '+id),lo('Core '+id),'Cable terminal')
      near(hi('Core '+id),147,'Output guide')
      near(at('Return '+id).z,lo('Core '+id),'Spring terminal')
      near(at('Return '+id).z+get('Return '+id).scale.z,143,'Spring bearing')
      near(lo('Core '+id),id==='bolt'?127+out:132+out,'Cable stroke')
    }else{
      near(lo('Input '+id),step>1?at('Step cap '+id).z+.25:106+u,'Push rod input')
      if(step>1)near(at('Step cap '+id).z,110.35+out,'Push rod input')
      near(hi('Input '+id),115,'Push rod end')
    }
  }
  const face=at('Plate').x+2
  const hub=at('Face plug')
  near(hub.x+.5,face,'Blind socket face')
  near(hub.y,311,'Plug centre')
  near(hub.z,55,'Plug axis')
  if(at('Camshaft').x+get('Camshaft').scale.y/2>hub.x-.5+1e-6)throw Error('Shaft through face plug')
  near(get('Face plug').scale.x,1.5,'Socket radius')
  near(get('Face plug').rotation.y,d.angle,'Socket angle')
  near(at('Pad 128').x+1,face-4,'Clutch thrust')
  near(at('Bridge').x,at('Plate').x,'Yoke bridge')
  near(at('Pad 134').x-1,face,'Clutch withdrawal')
  near(at('Core clutch').x+get('Core clutch').scale.y/2,face-6,'Clutch line')
  near(at('Core clutch').x-get('Core clutch').scale.y/2,123,'Clutch ferrule')
  const gap=at('Roller').x-rollerRadius-face
  near(gap,1-d.outputs.clutch,'Rolling gap')
  if(gap< -1e-6||d.pressed&&gap>1e-6)throw Error('Index roller slipped')
  const height=at('Roller').y
  near(at('Command').y+get('Command').scale.y/2,361-d.outputs.fork,'Fork control')
  near(at('Core fork').y-get('Core fork').scale.y/2,361-d.outputs.fork,'Fork core')
  near(at('Ratio slide').y-37,height,'Slide centre')
  near(height-311,d.radius,'Signed radius')
  for(const s of [-1,1])near(at('Tine '+s).y-height,2.2*s,'Thrust fork')
  near(get('Spindle').rotation.y,b.rotor.rotation.y,'Spindle registration')
  near(get('Roller').rotation.y,get('Spindle').rotation.y,'Roller key')
  near(get('Spindle').rotation.y,-f.position*pitchAngle,'Pitch')
  if(d.pressed){
    if(f.bolt||f.seat)throw Error('Engaged under a locked barrel')
    const [,on]=cams[6+d.bank].timing
    near(d.steps*pitchAngle,(-d.angle-on*pi/180)*(height-311)/rollerRadius,'Disc roll')
  }
  if(stats){
    stats.drivePoses++
    stats.camContacts+=cams.length
    if(d.pressed)stats.rollerContacts++
  }
}
