// [CONCEIVED] Audit the full-size engine in its assembled state. Each
// InstancedMesh contributes one solid per instance, including fixed fittings.
import {Matrix4} from 'three'
import {buildEngine} from '../geometry/engine.js'
import {Machine} from '../core/machine.js'
import {stations,inspectTransmission} from '../core/transmission.js'
import {drive as D} from '../core/transfer-drive.js'
import {rackPreload} from '../core/contact.js'
import {candidates,gap} from './scene.js'

export function fixture(){
  const previous=globalThis.document
  const ctx=new Proxy({},{get:(o,k)=>o[k]??(()=>{})})
  globalThis.document={createElement:()=>({getContext:()=>ctx})}
  try{
    const engine=buildEngine(),m=new Machine()
    while(!m.stroke.route)m.step('cycle')
    engine.update(m,true,'engine')
    engine.root.updateMatrixWorld(true)
    return {engine,m}
  }finally{
    if(previous===undefined)delete globalThis.document
    else globalThis.document=previous
  }
}

const slides=new Set(['Crossbars','Crossbar feet','Crossbar rivets','Slip pads','Shoe cheeks','Shoe seats'])
const head=new Set(['Reversing rack','Drawbars','Drawbar spine','Rack heel'])
const selector=new Set(['Selector rods','Selector heads','Fork backs','Selector forks','Thrust necks','Thrust lips','Clutch faces'])
const rotary=new Set(['Split pinions','Reversing pinion','Sliding hubs','Figures','Collars','Reversing shaft'])
const frame=new Set(['Guide shoes','Selector guides','Jaw guides','Drive supports','Mill sectors'])
const eps=.00005 // Float32 instance matrices, coordinates in mm
const isRack=s=>/^(Store|Mill) rack /.test(s.name)
function motion(s){
  const n=s.name
  if(n.startsWith('Control '))return 'control'
  if(n.startsWith('Pickup '))return n==='Pickup studs'||n==='Pickup feet'?'slide':'pickup'
  if(n.startsWith('Decade '))return 'decade'
  if(isRack(s)||slides.has(n))return 'slide'
  if(head.has(n))return 'crosshead'
  if(selector.has(n))return 'selector'
  if(rotary.has(n)||n.startsWith('Sign '))return 'rotation'
  if(n.startsWith('Reset '))return 'reset'
  if(n.startsWith('Finish '))return 'finish'
  if(n.startsWith('Counter '))return 'counter'
  if(n.startsWith('Compare '))return 'compare'
  if(n==='Drive key')return 'key'
  if(n==='Zero pins')return 'orbit'
  if(n==='Zero catches'||n==='Catch rails')return 'catch'
  if(n==='Home jaws')return 'jaw'
  if(/^Mill (carry rings|warning pins|followers|feeler arms|warnings)$/.test(n))return 'sensor'
  if(/^Mill (split sectors|guides|carriers|journals|cranks|crank pins|couplers|coupler sleeves|wires|bridges|lifting pieces|keys|uprights|bail|bushes|wire bushes|key caps|relay|upper drive rack|upper pinion|upper bars|upper shoes|upper shaft|upper spine)$/.test(n))return 'parked'
  if(!s.instance||frame.has(n))return 'fixed'
  throw Error('Unclassified instance '+s.id)
}

function solid(o,k,matrix,index,external){
  const m=matrix.elements,g=o.geometry
  if(!g.boundingBox)g.computeBoundingBox()
  const {min,max}=g.boundingBox
  const x=(max.x-min.x)/2,y=(max.y-min.y)/2,z=(max.z-min.z)/2
  const extent=j=>Math.abs(m[j])*x+Math.abs(m[j+4])*y+Math.abs(m[j+8])*z
  const centre=j=>m[j+12]+m[j]*(min.x+x)+m[j+4]*(min.y+y)+m[j+8]*(min.z+z)
  const name=o.name||g.type
  const s={name,id:name+'#'+index,index,k,instance:o.isInstancedMesh,
    x:centre(0),y:centre(1),z:centre(2),a:extent(0),b:extent(1),c:extent(2),axis:-1,r:0,bore:0}
  s.motion=external?'fixed':motion(s)
  s.angle=Math.atan2(m[8],m[10])
  if(name==='Mill split sectors')s.pivot=m[12]
  s.body=s.motion==='fixed'||s.motion==='parked'?'fixed':s.id
  const rig=o.userData.rig
  if(rig){
    s.link=rig.links[k]
    if(rig.r){
      const axis=Math.abs(m[4])>.5*Math.hypot(m[4],m[5],m[6])?0:Math.abs(m[5])>.0001?1:2
      const radius=g.parameters?.radiusTop??g.userData.journal?.r
      const scale=Math.hypot(m[0],m[1],m[2])
      s.axis=axis;s.r=(radius??rig.r)*scale;s.bore=(g.userData.journal?.bore??rig.bore??0)*scale
      if(Math.abs(s.r-rig.r)>eps||Math.abs(scale-Math.hypot(m[8],m[9],m[10]))>eps)
        throw Error('Rig radius disagrees with rendered solid '+s.id)
      s.x=m[12];s.y=m[13];s.z=m[14]
      if(axis!==0)s.a=s.r
      if(axis!==1)s.b=s.r
      if(axis!==2)s.c=s.r
      if(name.endsWith('springs'))s.b=Math.hypot(m[4],m[5],m[6])/2
      if(name==='Control sheaves'){
        const {u,v}=s.link
        s.angle=Math.atan2(u[0]*m[0]+u[1]*m[1]+u[2]*m[2],-v[0]*m[0]-v[1]*m[1]-v[2]*m[2])
      }
    }
  }else if(name.startsWith('Control cam ')){
    s.axis=1;s.a=s.c=s.r=19;s.bore=3
    s.x=m[12];s.z=m[14];s.datum=m[13]
  }else if(s.motion==='pickup'){
    if(name==='Pickup fans')s.shear=m[9]
  }else if(s.motion==='decade'){
    if(name==='Decade fans')s.shear=m[9]
    if(name==='Decade pinion'||g.type==='CylinderGeometry'){
      s.axis=2;s.a=s.b=s.r=g.parameters?.radiusTop??12
      s.bore=name==='Decade pinion'?2:0
      s.x=m[12];s.y=m[13];s.angle=Math.atan2(m[8],-m[9])
    }
  }else if(!external){
    const journal=g.userData.journal
    if(journal||g.type==='CylinderGeometry'||name.endsWith('pinion')||name==='Split pinions'||name==='Mill carry rings'){
      const scale=Math.hypot(m[0],m[1],m[2])
      const radius=journal?.r??g.parameters?.radiusTop??12
      s.axis=1;s.a=s.c=s.r=radius*scale
      s.hex=journal?.hex
      s.bore=(s.hex==='socket'?journal.bore*Math.cos(Math.PI/6):
        journal?.bore??(g.parameters?.openEnded?radius-.01:g.type==='ExtrudeGeometry'?2.2:0))*scale
      s.x=m[12];s.z=m[14]
    }
  }
  if(!Number.isFinite(s.x+s.y+s.z+s.a+s.b+s.c))throw Error('Bad transform '+s.id)
  return s
}

export function inventory(engine){
  const parts=[],local=new Matrix4(),matrix=new Matrix4()
  engine.root.updateMatrixWorld(true)
  // The steam drive has an independent moving-body sweep up to the
  // spindle face. Never flatten its moving joints into fixed obstacles.
  for(const child of engine.root.children){
    // The crank extension crosses both beds. Its dedicated audit uses
    // this inventory together with the steam parts and guided lines.
    // Mechanisms with their own triangle-level audit in audit/install.js.
    if(child.userData.installed||child.userData.barrelDrive||child.userData.programmeBarrel||child.userData.steamPlant||child.userData.controlTrain||child.userData.headDrive||child.userData.rearDrive||child.userData.outputs||child.userData.routing)continue
    child.traverseVisible(o=>{
      if(!o.isMesh)return
      for(let k=0;k<(o.isInstancedMesh?o.count:1);k++){
        if(o.isInstancedMesh)o.getMatrixAt(k,local)
        else local.identity()
        matrix.multiplyMatrices(o.matrixWorld,local)
        parts.push(solid(o,k,matrix,parts.length,o.parent!==engine.root))
      }
    })
  }
  return parts
}

// Use the entire allowed stroke even at stations the programme never
// addresses. Rotating off-centre pins sweep annuli around the sleeve axis.
function swept(p){
  const s={...p}
  switch(s.motion){
    case 'sensor':
      if(s.name==='Mill warning pins'){
        s.x=-252+56*Math.floor(s.k/16);s.z=s.k>=32?100:54;s.bore=6.8-s.r;s.a=s.c=s.r=6.8+s.r
      }else if(s.name==='Mill followers'){
        s.x=-252+56*Math.floor(s.k/48);s.z=s.k>=96?100:54;s.bore=7.25-s.r;s.a=s.c=s.r=7.9+s.r
      }else if(s.name!=='Mill carry rings'){
        s.a+=.65;s.c+=.21;s.axis=-1
      }
      break
    case 'slide': case 'crosshead': s.a+=D.halfStroke;break
    case 'jaw': s.x+=Math.sign(D.axis-s.x)*D.jawTravel/2;s.a+=D.jawTravel/2;break
    case 'selector': s.y-=D.clutchGap/2;s.b+=D.clutchGap/2;break
    case 'catch': s.z-=Math.sign(s.z)*D.catchTravel/2;s.c+=D.catchTravel/2;break
    case 'orbit':{
      const port=stations[Math.floor(s.k/17)]
      const r=Math.hypot(s.x-port.x,s.z-port.z)
      s.x=port.x;s.z=port.z;s.bore=r-s.r;s.a=s.c=s.r=r+s.r
      break
    }
    case 'key': s.a=s.c=Math.hypot(s.a,s.c);break
  }
  return s
}

function pair(a,b,n,m){return a.name===n&&b.name===m||a.name===m&&b.name===n}
function resolve(a,b,parts){
  const A=parts[a.index],B=parts[b.index]
  if(a.hex&&b.hex&&a.hex!==b.hex&&Math.hypot(a.x-b.x,a.z-b.z)<eps&&
    Math.abs(Math.sin(3*(a.angle-b.angle)))<eps)
    return 'hex'
  // All points in these sets translate identically. Test actual rest
  // geometry even for parts sharing a rigid body.
  if(a.motion===b.motion&&['crosshead','selector','slide','catch'].includes(a.motion)&&gap(A,B)>=-eps)
    return 'parallel'
  const gear=a.name==='Split pinions'||a.name==='Reversing pinion'?a:b
  const rack=gear===a?b:a
  const product=rack.name.startsWith('Product rack ')
  if((gear.name==='Split pinions'&&(isRack(rack)||product))||pair(a,b,'Reversing pinion','Reversing rack')){
    // Rack backing extends to +4.5 mm, tips to -2 mm. Its bounding
    // centre is offset 1.25 mm from the pitch line.
    if(Math.abs(Math.abs(gear.z-rack.z)-11.25)<eps&&Math.abs(gear.y-rack.y)<.761&&
      parts[rack.index].a-Math.abs(gear.x-rack.x)>Math.sqrt(80)+D.halfStroke)return 'mesh'
  }
  if(pair(a,b,'Zero pins','Zero catches')){
    const pin=a.name==='Zero pins'?A:B,catcher=pin===A?B:A
    const p=stations[Math.floor(pin.k/17)]
    // In the local outward coordinate system the pin is on the
    // positive-X side of the stop at 0..180 degrees. At 180..270
    // it is behind the blade. At 270..324 the nearest return position
    // is still outside the far edge of the blade. No 360-degree wrap.
    const face=(catcher.x-p.x)*p.bank.side-catcher.a
    const reach=Math.abs(catcher.z-p.z)-catcher.c
    if(pin.k===catcher.k&&Math.abs(face-pin.r)<eps&&
      Math.abs(pin.y-catcher.y)<eps&&reach>D.orbit+pin.r&&
      reach-D.catchTravel>pin.r&&reach-D.catchTravel<D.orbit&&
      D.orbit*Math.sin(Math.PI/5)>face+2*catcher.a+pin.r)
      return 'zero'
  }
  if(pair(a,b,'Home jaws','Crossbars')){
    const jaw=a.name==='Home jaws'?A:B,bar=jaw===A?B:A
    if(bar.x===D.axis&&Math.abs(Math.abs(bar.x-jaw.x)-bar.a-jaw.a-D.jawTravel)<eps)
      return 'home'
  }
  if(a.motion==='crosshead'||b.motion==='crosshead'){
    const h=a.motion==='crosshead'?A:B,slide=h===A?B:A
    // Shoe and drawbar move together before the slip. Their relative
    // excursion is at most one stroke, even on a zero digit.
    if(slide.motion==='slide'&&Math.abs(h.x-slide.x)-h.a-slide.a>=D.halfStroke-eps)return 'slip'
  }
  return 'unresolved'
}

export function inspect(parts){
  inspectTransmission()
  const issues=[],counts={}
  candidates(parts.map(swept),(a,b)=>{
    // The selector's own meshes and sheared fan webs are resolved in
    // audit/decade.js, including their motion between transfers.
    if(a.motion===b.motion&&['decade','pickup','control','compare','counter','finish','reset'].includes(a.motion))return
    // The carriage audit resolves the moving probes against each other
    // and their parked mountings using actual follower positions.
    if(['sensor','parked'].includes(a.motion)&&['sensor','parked'].includes(b.motion))return
    if(gap(a,b)>=-eps)return
    const kind=resolve(a,b,parts)
    counts[kind]=(counts[kind]??0)+1
    if(kind==='unresolved')issues.push({a:a.id,b:b.id,home:gap(parts[a.index],parts[b.index]),sweep:gap(a,b)})
  })
  return {counts,issues}
}

function close(actual,expected,part,field){
  if(!(Math.abs(actual-expected)<eps))
    throw Error(part.id+' '+field+' expected '+expected+' got '+actual)
}

// Positive clearances are failures too if a joint is meant to transmit load.
// Check the actual faces at home. verifyPose checks that the mating
// assemblies continue along their constrained axes throughout the cycle.
export function verifyMates(parts){
  const sets=new Map()
  for(const p of parts){
    if(!sets.has(p.name))sets.set(p.name,[])
    sets.get(p.name)[p.k]=p
  }
  function get(name,k){
    const p=sets.get(name)?.[k]
    if(!p)throw Error('Missing '+name+' '+k)
    return p
  }
  const face=(a,b,axis,half)=>close(Math.abs(a[axis]-b[axis]),a[half]+b[half],a,b.name)
  for(let i=0;i<372;i++){
    const station=i<340?Math.floor(i/17):i<356?20:21
    const port=station===21?{x:-140,z:100}:stations[station]
    const rod=get('Selector rods',station),back=get('Fork backs',i)
    const slot=i<356?i:i+17 // the quotient stack precedes P high
    const plate=get('Clutch faces',slot),lip=get('Thrust lips',i)
    face(rod,back,'z','c')
    if(i<340){
      const blade=get('Zero catches',i),rail=get('Catch rails',station)
      const pin=get('Zero pins',i),collar=get('Collars',i*2+1)
      face(blade,rail,'z','c')
      face(pin,collar,'y','b')
      close(Math.hypot(pin.x-port.x,pin.z-port.z),D.orbit,pin,'pin orbit')
    }
    close(plate.y-plate.b-get('Split pinions',slot*2+1).y-.74,D.clutchGap,plate,'release gap')
    for(const side of [0,1]){
      const fork=get('Selector forks',2*i+side)
      face(fork,back,'z','c')
      face(fork,plate,'y','b')
      face(fork,lip,'y','b')
      close(fork.x-port.x,side?5.55:-5.55,fork,'groove')
      close(Math.abs(fork.z-port.z),fork.c,fork,'reach')
    }
  }
  for(const p of parts){
    if(p.name!=='Split pinions'&&p.name!=='Reversing pinion')continue
    const mill=p.z>0
    const centre=p.name==='Reversing pinion'?D.axis:mill?(p.z===100?-140:-228):0
    const angle=Math.PI/10+(mill?-1:1)*(centre-p.x)/10+(p.k%2?1:-1)*rackPreload
    close(Math.sin(p.angle-angle),0,p,'initial phase')
    close(Math.cos(p.angle-angle),1,p,'initial phase')
  }
  for(let i=0;i<17;i++){
    const draw=get('Drawbars',i),seat=get('Shoe seats',i)
    face(draw,get('Drawbar spine',0),'x','a')
    face(seat,get('Crossbars',2*i),'y','b')
    for(const side of [0,1]){
      face(draw,get('Slip pads',2*i+side),'y','b')
      face(draw,get('Shoe cheeks',2*i+side),'z','c')
    }
  }
  face(get('Rack heel',0),get('Drawbar spine',0),'z','c')
  face(get('Rack heel',0),get('Reversing rack',0),'x','a')
}

// Verify that the rendering obeys the assumptions behind the swept boxes.
// No actuator may change its body assignment or disappear partway through.
export function verifyPose(home,now,m){
  const t=m.view,{input,output}=m.stroke.route??m.stroke.setting
  const hubs=new Map()
  for(const p of now)if(p.hex==='shaft')hubs.set([p.x,p.z,Math.round(p.y/16)].join(),p)
  if(home.length!==now.length)throw Error('Assembly cardinality changed')
  for(const p of now){
    const h=home[p.index]
    if(h.id!==p.id||p.k!==h.k)throw Error('Inventory changed at '+h.id)
    if(p.hex==='socket'){
      const hub=hubs.get([p.x,p.z,Math.round(p.y/16)].join())
      if(!hub)throw Error('Missing hex drive '+p.id)
      close(Math.sin(3*(p.angle-hub.angle)),0,p,'hex registration')
      close(p.bore,hub.r*Math.cos(Math.PI/6),p,'hex fit')
    }
    let {x,y,z,b}=h
    const row=Math.round((y-10)/16)
    switch(h.motion){
      case 'control':
        if(h.name==='Control plungers'&&z===68&&x===output.x)y-=t.drive.receiver.drop
        if(h.name==='Control buffer seats'&&h.k%2&&z===68&&x===output.x)y-=t.drive.receiver.drop
        if(h.name==='Control buffer springs'&&z===68&&x===output.x){
          y-=t.drive.receiver.drop/2
          b-=t.drive.receiver.drop/2
        }
        break
      case 'sensor':{
        const volume=swept(h)
        if(Math.abs(p.x-volume.x)+p.a>volume.a+eps||Math.abs(p.z-volume.z)+p.c>volume.c+eps)
          throw Error('Probe outside sweep '+p.id)
        x=p.x;z=p.z
        break
      }
      case 'slide': x+=t.rows[row].dx;break
      case 'jaw':x=t.drive.jaws[p.k];break
      case 'crosshead':x+=t.drive.x;break
      case 'catch':
        if(input&&Math.abs(x-input.x)<4&&Math.sign(z)===Math.sign(input.z))
          z+=input.bank.side*(12.5-t.drive.tip)
        break
      case 'selector':{
        const local=port=>Math.abs(x-port.x)<7&&Math.abs(z-port.z)<17
        if(input&&local(input))y-=t.drive.source.drop
        if(local(output))y-=t.drive.receiver.drop
        break
      }
      case 'orbit':{
        const port=stations[Math.floor(h.k/17)],i=h.k%17
        const wheel=m.axes[port.id]
        const step=port===input?t.rows[i].source:port===output?t.rows[i].forward:
          i===16?(wheel.sign<0?5:0):wheel.digits[i]
        x=port.x-port.bank.side*D.orbit*Math.sin(step*Math.PI/5)
        z=port.z-port.bank.side*D.orbit*Math.cos(step*Math.PI/5)
        break
      }
    }
    close(p.x,x,h,'X');close(p.y,y,h,'Y');close(p.z,z,h,'Z')
    close(p.b,b,h,'height')
    if(p.motion!=='key'){
      close(p.a,h.a,h,'width')
      close(p.c,h.c,h,'depth')
    }else if(Math.max(p.a,p.c)>Math.hypot(h.a,h.c)+eps)throw Error('Key sweep '+p.id)
    if(h.name==='Split pinions'||h.name==='Reversing pinion'){
      const travel=h.name==='Reversing pinion'?t.drive.x:h.z===100?0:
        (h.z<0?1:-1)*t.rows[row].dx
      const a=p.angle-h.angle-travel/10
      close(Math.sin(a),0,h,'pitch');close(Math.cos(a),1,h,'pitch')
    }
  }
}
