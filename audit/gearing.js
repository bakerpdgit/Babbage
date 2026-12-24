// [CONCEIVED] Swept discs, machined bores, pitch tangency and tooth
// phase measured from installed meshes, independently of the drive law.
import {near} from './variable.js'
import {slideLoss} from '../core/gearing.js'
const pi=Math.PI
const inputs=['origin','selected','zero']
const names=['tray','clamp','lift','ordinary','conditional']
export function gearJoint(n,s){
  if(n.startsWith('Carrier arm '))return s==='Carrier '+n.slice(12).split('.')[0]
  if(n.startsWith('Arbor ')&&!n.includes(' ',6)){
    const k=n.slice(6)
    return s==='Pinion '+k||s==='Driver '+k||s==='Arbor bush '+k
  }
  if(n.startsWith('Pinion ')){
    const [id,k]=n.slice(7).split('.')
    return +k?s==='Driver '+id+'.'+(k-1):s==='Rack '+id
  }
  if(n.startsWith('Input spindle ')){
    const id=n.slice(14)
    return s==='Front bush '+inputs.indexOf(id)||s==='Reel bush '+id||s.startsWith('Winding gear '+inputs.indexOf(id)+'.')
  }
  if(n.startsWith('Sun shaft ')){
    const id=n.slice(10),[name,j]=id.split('.')
    return s==='Sun '+id||s==='Clutch '+id||s.startsWith('Change '+id+'.')||
      (j==='0'?(s==='Front bush '+(name==='datum'?3:4)||s==='Carrier '+name||s==='Payout '+name):s==='Sun bush '+name)
  }
  if(n.startsWith('Change ')){
    const [id,j,k]=n.slice(7).split('.')
    return s==='Winding gear '+(j==='0'?0:id==='shoe'?1:2)+'.'+k
  }
  if(n.startsWith('Planet ')&&!n.startsWith('Planet pin ')){
    const id=n.slice(7)
    return s==='Sun '+id||s==='Planet pin '+id||s==='Planet '+id.split('.')[0]+'.'+(1-id.at(-1))
  }
  return false
}
export function gearGap(a,b){
  // A planet pin can pass the corner of the sun's bounding square.
  const disk=o=>o.userData.wheel?o.userData.wheel.m*(1+o.userData.wheel.n/2):o.userData.journal?.r??o.scale.x
  return a.name.startsWith('Planet pin ')&&/^(Planet |Sun |Carrier (datum|shoe)$)/.test(b.name)&&
    Math.hypot(a.position.x-b.position.x,a.position.y-b.position.y)>=disk(a)+disk(b)-1e-6
}

export function installGears(v){
  const get=n=>v.parts.get(n),pairs=[],fixed=[],journals=[]
  const seen=new Set()
  for(const o of v.parts.values()){
    const w=o.userData.wheel
    if(!w)continue
    const {n,m,depth}=w
    if(!seen.has(o.geometry)){
      const pts=o.geometry.attributes.position
      let min=Infinity,max=0,width=0
      const tips=new Set()
      for(let i=0;i<pts.count;i++){
        const x=pts.getX(i),y=pts.getY(i),r=Math.hypot(x,y)
        min=Math.min(min,r);max=Math.max(max,r);width=Math.max(width,2*Math.abs(pts.getZ(i)))
        if(Math.abs(r-(n/2+1)*m)<1e-5)tips.add(Math.round(Math.atan2(-x,y)*n/(2*pi)+n)%n)
      }
      near(min,.22,'Gear bore')
      near(max,(n/2+1)*m,'Addendum')
      near(depth,width,'Face width')
      if(tips.size!==n)throw Error('Incomplete rim '+o.name)
      seen.add(o.geometry)
    }
    if(!o.name.startsWith('Planet '))fixed.push([o,o.position.clone()])
  }
  function pair(n,s){
    const a=get(n),b=get(s),A=a.userData.wheel,B=b.userData.wheel
    if(A.axis!==B.axis||A.m!==B.m)throw Error('Mismatched gearing')
    const r=A.n*A.m/2,t=B.n*B.m/2
    const path=u=>Math.sqrt((u+A.m)**2-.75*u*u)-.5*u
    const contact=(path(r)+path(t))/(pi*A.m*Math.cos(pi/6))
    if(contact<1)throw Error('Discontinuous mesh '+n)
    pairs.push({a,b,A,B,centre:r+t,contact})
  }
  for(const id of names)for(let k=0;k<3;k++)pair('Driver '+id+'.'+k,'Pinion '+id+'.'+(k+1))
  for(const id of ['datum','shoe']){
    for(let j=0;j<2;j++){
      const key=id+'.'+j
      pair('Sun '+key,'Planet '+key)
      for(let k=0;k<2;k++)pair('Winding gear '+(j?id==='shoe'?1:2:0)+'.'+k,'Change '+key+'.'+k)
    }
    pair('Planet '+id+'.0','Planet '+id+'.1')
  }
  for(const shaft of v.parts.values()){
    if(!/^(Sun shaft|Input spindle|Planet pin|Arbor [^ ]+$)/.test(shaft.name))continue
    for(const o of v.parts.values()){
      if(!gearJoint(shaft.name,o.name))continue
      const j=o.userData.journal??o.userData.wheel
      near(shaft.scale.x,j.bore??.22,'Spindle fit')
      journals.push({shaft,o,j})
    }
  }
  return {pairs,fixed,journals}
}
export function inspectGears(v,d,setup,stats){
  const get=n=>v.parts.get(n)
  for(const [o,pos] of setup.fixed)near(o.position.distanceTo(pos),0,o.name)
  for(const {shaft,o,j} of setup.journals){
    const p=o.position,q=shaft.position,k=j.axis
    const m=shaft.matrixWorld.elements,r=o.matrixWorld.elements
    near(m[4+k],shaft.scale.y,shaft.name)
    near(r[8+k],1,o.name+' axis')
    near(Math.hypot(p.y-q.y,k?p.x-q.x:p.z-q.z),0,o.name+' alignment')
    if(Math.abs(k?p.z-q.z:p.x-q.x)+j.depth/2>shaft.scale.y/2+1e-5)throw Error('Short journal '+o.name)
  }
  for(const {a,b,A,B,centre} of setup.pairs){
    const x=A.axis?b.position.x-a.position.x:a.position.z-b.position.z,y=b.position.y-a.position.y
    near(Math.hypot(x,y),centre,a.name)
    const axis=A.axis?'z':'x'
    if(Math.abs(a.position[axis]-b.position[axis])>=(A.depth+B.depth)/2)throw Error('Separated gears')
    const angle=Math.atan2(-x,y)
    const phase=A.n*(a.rotation.z-angle)+B.n*(b.rotation.z-angle-pi)
    near(Math.sin((phase-pi)/2),0,a.name+' tooth phase')
  }
  for(const id of names){
    const rack=get('Rack '+id),first=get('Pinion '+id+'.0')
    near(first.position.y-rack.position.y,1,'Rack pitch')
    near(first.position.x,rack.position.x,'Rack lane')
    near(first.rotation.z-pi/20,90-rack.position.z,'Rack mesh')
    near(get('Rack heel '+id).position.z+.3,rack.position.z-1.05*pi,'Plunger heel')
    for(let k=0;k<4;k++){
      const key=id+'.'+k,angle=get('Pinion '+key).rotation.z-pi/20
      near(get('Arbor '+key).rotation.y,angle,'Arbor key')
      near(k<3?get('Driver '+key).rotation.z:get('Winder '+id).rotation.y,angle,'Winding key')
    }
  }
  const bank=Number(d.bank===1)
  for(const [i,id] of inputs.entries()){
    const t=get('Reel '+id).rotation.y
    near(get('Input spindle '+id).rotation.y,t,'Input spindle')
    for(let k=0;k<2;k++)near(get('Winding gear '+i+'.'+k).rotation.z,t,'Reel drive')
  }
  for(const [i,id] of ['datum','shoe'].entries()){
    const drum=get('Payout '+id),angle=drum.rotation.z
    // The slide may stand anywhere within the free play of its train.
    const slide=get(i?'Travelling shoe':'Moving datum').position.x-157
    if(Math.abs(angle*1.8-slide)>(d.bank<0?0:slideLoss(d.bank))+2e-5)throw Error('Carrier output '+id+' at '+angle*1.8+' vs '+slide)
    near(get('Carrier '+id).rotation.z,angle,'Drum key')
    for(let j=0;j<2;j++){
      const k=id+'.'+j,t=get('Sun shaft '+k).rotation.y
      const c=get('Change '+k+'.'+bank),clutch=get('Clutch '+k)
      near(c.rotation.z-pi/c.userData.wheel.n,t,'Sliding clutch')
      near(clutch.position.z,(j?64:84)+(bank?.3:-.3)*d.select,'Pitch selection')
      near(clutch.rotation.z,t,'Clutch key')
      const sun=get('Sun '+k)
      near(sun.rotation.z-sun.userData.wheel.clock,t,'Sun key')
      const arm=get('Carrier arm '+k),pin=get('Planet pin '+k)
      near(arm.rotation.z,angle+(2*j-1)*Math.asin(1/3),'Planet arm')
      near(pin.position.x,drum.position.x-3.6*Math.sin(arm.rotation.z),'Carrier pin')
      near(pin.position.y,drum.position.y+3.6*Math.cos(arm.rotation.z),'Carrier pin')
    }
  }
  if(stats)stats.gearContacts=(stats.gearContacts??0)+setup.pairs.length+names.length
}
