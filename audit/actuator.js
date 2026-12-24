// [CONCEIVED] Transverse separating axes for the new YZ slotted
// rockers and the XZ change fork. The axial interval was tested first.
export function slotGap(a,b){
  const slot=o=>(o.name.includes(' lip ')||o.name.endsWith(' cap')||o.name==='Clutch end')&&/^(Amplifier |Reducer |Bail rocker |Clutch |Lock lever |Step lever )/.test(o.name)
  if(!slot(a)){
    if(!slot(b))return false
    ;[a,b]=[b,a]
  }
  const k=a.name.startsWith('Clutch ')?1:0,i=1-k
  const dx=b.position.getComponent(i)-a.position.getComponent(i)
  const dz=b.position.z-a.position.z
  const m=a.matrixWorld.elements
  let t=b.matrixWorld.elements
  const point=b.userData.axis===k
  if(point){
    const gap=u=>{
      const length=Math.hypot(m[u+i],m[u+2])
      return Math.max(0,Math.abs(dx*m[u+i]+dz*m[u+2])/length-length/2)
    }
    return Math.hypot(gap(4*i),gap(8))>=b.scale.x-1e-5
  }
  // A rod running along or across the slot plane shows its side view.
  const round=b.userData.journal??(b.userData.axis===undefined?null:{axis:b.userData.axis,r:b.scale.x,depth:b.scale.y})
  if(round){
    const half=[i,2].map(j=>round.axis===j?round.depth/2:round.r)
    t=Array(16).fill(0)
    t[5*i]=2*half[0];t[10]=2*half[1]
  }else if(b.geometry.type!=='BoxGeometry')return false
  for(const mat of [m,t])for(const u of [4*i,8]){
    const x=mat[u+i],z=mat[u+2]
    const span=r=>Math.abs(x*r[5*i]+z*r[4*i+2])+Math.abs(x*r[8+i]+z*r[10])
    if(2*Math.abs(dx*x+dz*z)>=span(m)+span(t)-1e-5)return true
  }
  return false
}
import {near} from './variable.js'
import {selectorCuts} from '../core/actuator.js'
import {profiles} from '../core/decoder-power.js'
import {pilots} from '../core/decision.js'

export function installActuator(v){
  const get=n=>v.parts.get(n)
  for(const c of selectorCuts){
    const geo=get('Pilot cam '+c.id).geometry.attributes.position
    if(geo.count!==4*c.count)throw Error('Incomplete auxiliary profile')
    for(let k=0;k<c.count;k++){
      const a=2*Math.PI*k/c.count
      for(let j=0;j<4;j++){
        const r=j===0||j===3?1.5:c.cut[k],i=4*k+j
        near(geo.getX(i),(j>1?1:-1)*c.w/2,'Selector disc face')
        near(geo.getY(i),-r*Math.sin(a),'Pilot cam cut')
        near(geo.getZ(i),r*Math.cos(a),'Pilot cam cut')
      }
    }
  }
  for(const o of v.parts.values())if(o.userData.returnSpring){
    const pts=o.geometry.attributes.position
    for(let i=0;i<pts.count;i++){
      const r=Math.hypot(pts.getX(i),pts.getZ(i))
      if(r<.41||r>.53)throw Error('Spring wire leaves seat '+o.name)
      if(i>=112&&pts.getY(i)<=pts.getY(i-112))throw Error('Crossed return turns')
    }
  }
}

export function inspectActuator(v,d,stats){
  const get=n=>v.parts.get(n),at=n=>get(n).position
  const axial=(n,k,start,end)=>{
    const o=get(n)
    near(o.position[k]-o.scale.y/2,start,n+' seat')
    near(o.position[k]+o.scale.y/2,end,n+' end')
  }
  const coil=(n,start,end)=>{
    const o=get(n)
    if(end-start<1.6)throw Error('Bound spring '+n)
    near(o.position.getComponent(o.userData.returnSpring),start,n)
    near(o.scale.y,end-start,n)
  }
  // Recover the pin centreline and normal directly from the installed
  // lips. Check both working faces and the ends of the slot.
  function slot(name,pins,k='x'){
    const a=get(name+' lip -1'),b=get(name+' lip 1')
    const i=k==='x'?1:0,j=a.scale.z>a.scale.y?2:i
    const len=a.scale.getComponent(j)
    const m=a.matrixWorld.elements
    const dx=m[4*j+i]/len,dz=m[4*j+2]/len
    for(const n of pins){
      const p=get(n)
      for(const lip of [a,b]){
        const x=p.position.getComponent(i)-lip.position.getComponent(i)
        const z=p.position.z-lip.position.z
        near(Math.abs(dx*z-dz*x),n.startsWith('Reducer pivot ')? .3:p.scale.x+.15,n+' roller')
        if(Math.abs(dx*x+dz*z)>len/2+1e-6||!n.startsWith('Reducer pivot ')&&Math.abs(p.position[k]-lip.position[k])>p.scale.y/2+.1)
          throw Error('Escaped roller '+n)
      }
    }
  }
  for(const [i,c] of selectorCuts.entries()){
    const id=c.id,cam=get('Pilot cam '+id)
    near(cam.rotation.x,d.angle-Math.PI/2,'Keyed selector cam')
    near(cam.position.y,311,id)
    near(cam.position.z,55,id)
    const knife=at('Pilot knife '+id),u=knife.y-335.75
    near(knife.x,cam.position.x,id)
    near(knife.z,55,id)
    near(u,d.gear.auxiliary[i],'Pilot follower')
    axial('Pilot stem '+id,'y',knife.y+.75,338+u)
    const guide=get('Knife guide '+id),stem=get('Pilot stem '+id)
    near(guide.position.x,stem.position.x,'Knife guide X')
    near(guide.position.z,stem.position.z,'Knife guide Z')
    const {bore,axis,depth}=guide.userData.journal
    near(bore,stem.scale.x,'Knife guide bore')
    if(axis!==1||Math.abs(guide.position.y-stem.position.y)+depth/2>stem.scale.y/2)
      throw Error('Unseated selector stem '+id)
    const gate=at('Pilot gate '+id),head=at('Actuator head '+c.head)
    const h=c.bank?334:323
    axial('Gate tail '+id,'y',at('Bank beam '+(c.bank?'late':'early')).y+.5,h+6)
    axial('Gate pull '+id,'z',gate.z+.45,61.5)
    near(gate.z,59-d.rails[c.bank],id+' spacer')
    near(gate.y,339+d.valve.power.cross[i],id+' gate')
    if(gate.z===55){
      near(gate.y,339+u,'Gate follower')
      near(head.y,gate.y+1.5,'Actuator crosshead')
    }
  }
  for(const k of ['press','tap','lock0','lock1']){
    const a=at('Actuator head '+k).y+.5
    axial('Actuator core '+k,'y',a,k.startsWith('lock')?347.1+a-341:345.5)
    coil('Actuator spring '+k,a,345.5)
  }
  const beam=at('Pilot fence'),draw=at('Rocker drawbar')
  near(draw.z-216,at('Actuator head press').y-340.5,'Fence power')
  axial('Rocker cord','z',204,draw.z-.3)
  for(const x of [203,220])coil('Fence spring '+x,176.5,beam.z-.5)
  for(const [i,name] of pilots.entries()){
    const out=at('Amplifier out '+name),upper=at('Ratio pin '+name),lower=at('Heel pin '+name)
    const u=at('Amplifier in '+name).y-235
    near(u,i===d.valve.source?d.valve.signal:0,name+' cable')
    slot('Amplifier '+name,['Amplifier in '+name,'Amplifier out '+name,'Amplifier pivot '+name])
    near(out.y-235,u*8,'Pilot gain')
    axial('Amplifier rod '+name,'y',235.15+u,241.5)
    axial('Amplifier tail '+name,'y',220.5,out.y-.15)
    near(at('Setting cap '+name).y,upper.y,name+' lift')
    near(upper.y-190,out.y-235,name+' setting')
    near(lower.z,draw.z-3,'Heel stroke')
    near(upper.z,at('Slider '+name).z,'Slider pickup')
    near(upper.y,at('Setting pin '+name).y,'Setting pin')
    near(at('Reducer cheek '+name).x-.1,at('Reducer pivot '+name).x+.14,'Blind trunnion')
    slot('Reducer '+name,['Reducer pivot '+name,'Ratio pin '+name,'Heel pin '+name])
    axial('Pilot extension '+name,'z',195,upper.z-.25)
    near(upper.z-213,at('Pilot '+name).z-get('Pilot '+name).scale.y/2-193.5,name+' rod')
  }
  slot('Bail rocker',['Bail pivot','Bail follower','Bail roller'])
  for(const k of [0,1])slot('Lock lever '+k,['Lock pivot '+k,'Lock input '+k,'Lock output '+k])
  for(const id of ['fork','comb']){
    slot('Step lever '+id,['Step pivot '+id,'Step input '+id,'Step output '+id])
    const u=at('Yoke '+id).z-105,z=at('Step pivot '+id).z
    near(at('Step input '+id).z-z,u,'Step heel '+id)
    near(at('Step heel '+id).z,107.2+u,'Step heel '+id)
    near(at('Step output '+id).z-z,3*u,'Step ratio '+id)
    near(at('Step output '+id).y-311,2*(at('Step input '+id).y-at('Step pivot '+id).y),'Step arms '+id)
  }
  const press=at('Bail sole')
  near(190-at('Bail follower').y,at('Actuator head tap').y-340.5,'Bail cable')
  near(press.y,at('Bail roller').y-6.15,'Bail strap')
  near(press.y-.35,at('Distributor toe').y+2,'Tappet seat')
  for(let j=0;j<4;j++)coil('Rod spring '+j,174,at('Outlet cap '+j).y-.25)
  for(const {id,stroke} of profiles){
    const stop=at('Bias stop '+id).z-.25
    const reel=get('Winder '+id)
    near(stop+reel.rotation.y,110+stroke,'Opposed winding')
    near(at('Bias strand '+id).y,reel.position.y-1,'Winding tangent')
    axial('Bias strand '+id,'z',90,stop)
    coil('Bias coil '+id,105,stop)
  }
  slot('Clutch',['Clutch stud','Clutch input','Clutch pivot'],'y')
  const input=at('Clutch input').z,shift=at('Clutch stud').z-74
  axial('Bank end 0','z',66,input-.15)
  axial('Bank end 1','z',input+.15,82)
  near(input-74,d.rails[1]-d.rails[0],'Opposed pulls')
  near(shift*40,(input-74)*3,'Fork ratio')
  near(at('Clutch bridge').z,70+shift,'Fork bridge')
  for(const id of ['datum','shoe'])for(const j of [0,1]){
    const label=id+'.'+j,ring=get('Fork ring '+label),sleeve=get('Clutch '+label)
    near(ring.position.distanceTo(sleeve.position),0,'Thrust ring')
    near(ring.userData.journal.bore,sleeve.userData.journal.r,'Sleeve fit')
    near(ring.position.z,(j?64:84)+shift,'Change stroke')
    near(at('Fork bar '+label).z,ring.position.z,'Thrust arm')
    for(const side of [-1,1]){
      const flange=get('Clutch flange '+label+' '+side)
      near(flange.position.z-ring.position.z,side*.2,'Thrust cheek')
      near(flange.rotation.z,sleeve.rotation.z,'Thrust key')
    }
  }
  if(stats){
    stats.selectorCams=(stats.selectorCams??0)+selectorCuts.length
    stats.forkSeats=(stats.forkSeats??0)+(d.valve.power.clutch.seat>=0?4:0)
  }
}
