// [CONCEIVED] Measure the installed input and output contacts. Test the
// profile vertices once and the transmission closures at each pose.
import {profiles,baseCircle,gaugeY,nose,park,searchStroke} from '../core/decoder-power.js'
import {slideLoss} from '../core/gearing.js'
import {near} from './variable.js'
import {fitted} from '../core/decoder.js'

export function installPower(v){
  const get=n=>v.parts.get(n)
  const axle=get('Extension axle')
  near(axle.position.y,311,'Drive axis')
  near(axle.position.z,55,'Drive axis')
  near(axle.scale.x,1.5,'Drive journal')
  for(const c of profiles){
    const {cut,id,count}=c
    const pts=get('Timing '+id).geometry.attributes.position
    if(pts.count!==4*count)throw Error('Missing decoder cam cut')
    for(let i=0;i<count;i++){
      const angle=i*2*Math.PI/count
      for(let j=0;j<4;j++){
        const k=4*i+j,r=j===0||j===3?1.5:cut[i]
        near(pts.getX(k),j<2?-1:1,'Cam width')
        near(pts.getY(k),-r*Math.sin(angle),'Decoder cam profile')
        near(pts.getZ(k),r*Math.cos(angle),'Decoder cam profile')
      }
      if(Math.abs(cut[i]-cut[i+1])>9*2*Math.PI*baseCircle/count)
        throw Error('Stylus strikes cam flank')
    }
    const path=get('Cord '+id).userData.points
    near(path[0][0],c.x+3.45,'Winder line')
    near(path[0][1],get('Winder '+id).position.y+1,'Cable seat')
    near(path[0][2],90,'Winder socket')
  }
  for(let j=0;j<4;j++){
    const wire=get('Gauge return '+j).geometry.attributes.position
    for(let i=0;i<wire.count;i++){
      if(Math.hypot(wire.getX(i),wire.getY(i))>.8)throw Error('Gauge spring escapes button')
      if(i>=112&&wire.getZ(i)<=wire.getZ(i-112))throw Error('Crossed gauge winding')
    }
  }
  const pins=[]
  for(let j=0;j<3;j++)for(const id of fitted[j]){
    const n=j+'.'+id,o=get('Address '+n)
    near(o.position.x,140+id,'Fence extension')
    near(o.scale.z,nose(id)-129.5,'Graduation')
    pins.push({j,id,o,root:get('Fence '+n)})
  }
  return pins
}

export function inspectPower(v,f,pins,stats){
  const get=n=>v.parts.get(n),at=n=>get(n).position
  const {drive:d,register:r}=f
  const axial=(name,key,start,end)=>{
    const o=get(name),p=o.position[key]
    near(p-o.scale.y/2,start,name+' start')
    near(p+o.scale.y/2,end,name+' end')
  }
  near(get('Extension axle').rotation.y,d.angle,'Register shaft')
  // Read the transformed local spindle, independently of the axis
  // metadata used for broad-phase rotary envelopes.
  const spindle=(n,axis)=>{
    const o=get(n),m=o.matrixWorld.elements
    for(let i=0;i<3;i++)near(m[4+i],i===axis?o.scale.y:0,n+' spindle')
  }
  spindle('Extension axle',0)
  const throws=[]
  for(const [i,c] of profiles.entries()){
    const {id,x}=c,cam=get('Timing '+id),knife=at('Stylus '+id)
    near(cam.position.x,x,'Decoder lane')
    near(cam.position.y,311,'Decoder axis')
    near(cam.position.z,55,'Decoder axis')
    near(cam.rotation.x,d.angle,'Decoder phase')
    near(knife.x,x,'Stylus lane')
    near(knife.y,311,'Stylus ray')
    const u=(knife.z-1.5-55-baseCircle)*c.gain
    near(u,d.gear.throws[i],'Timing cam contact')
    near(get('Winder '+id).rotation.y,u,'Winder displacement')
    axial('Plunger '+id,'z',knife.z+1.5,at('Rack heel '+id).z-.3)
    spindle('Winder '+id,0)
    const witness=get('Winder mark '+id)
    near(witness.rotation.x,get('Winder '+id).rotation.y,'Winder mark')
    near(witness.position.z,90+.4*Math.cos(witness.rotation.x),'Mark seat')
    throws.push(u)
  }
  const active=d.bank>=0
  near(r.back,active?throws[0]:0,'Tray pull')
  near(r.open,active?throws[1]:0,'Clamp withdrawal')
  near(r.depth,active?throws[2]:2,'Bail drop')
  axial('Tray core','z',at('Gate guide 1').z+.5,145)
  near(at('Clamp shoe').x+.5,at('Retainer').x-.5,'Clamp contact')
  axial('Clamp core','x',129,at('Clamp shoe').x-.5)
  near(at('Bail tongue').z-7.5,at('Bail back').z+.5,'Bail pickup')
  near(at('Bail tongue').y,at('Bail back').y+2,'Bail pickup')
  near(at('Bail seat').y,at('Bail tongue').y+1,'Bail shoe')
  axial('Bail core','y',at('Bail seat').y+.5,84)
  const drive=active?throws[3+d.bank]:0
  const rear=at('Search crossbar').z-.5
  near(247.5-rear,drive,'Search cam')
  for(const y of [96,104])axial('Search core '+y,'z',rear+1,253)
  // A gauge without a dog in its path runs the whole way.
  const found=Array(4).fill(-Infinity)
  for(let j=0;j<4;j++){
    const o=at('Entry pin '+j)
    near(o.y,148.8-(f.keys?.[j]??0),'Entry key displacement')
    near(o.z+.5,nose(j+1),'Entry graduation')
    if(o.y<147)found[3]=o.z+.5
  }
  for(const {o,root,j} of pins){
    near(o.position.y,root.position.y+9,'Graduated pin mounting')
    near(o.position.z-o.scale.z/2,root.position.z+.5,'Pin heel')
    if(Math.abs(o.position.y-gaugeY(j))<.8)found[j]=o.position.z+o.scale.z/2
  }
  // A gauge stands clear of its stop, on its cushion, or on its hard face.
  // Recover which from the nose bar and the milled body alone.
  function buffered(n,stop){
    const body=get(n),bar=get(n+' nose'),z=body.position.z-.65,front=bar.position.z-.15
    near(front,Math.max(z-.5,drive?stop:-Infinity),n+' nose')
    if(front>z+1e-6)throw Error('Nose through the body '+n)
    const free=park-drive,over=stop+.5-free
    // Equal shares of spring load: the body has slowed in proportion.
    near(z,drive&&over>0?over>=1?stop:stop+.5-over+over**2/2:free,n+' stop')
    for(let i=0;get(n+' cushion '+i);i++){
      const wire=get(n+' cushion '+i),guide=get(n+' guide '+i)
      near(wire.position.z,front+.3,n+' cushion')
      near(wire.position.z+wire.scale.z,z+.8,n+' cushion seat')
      near(guide.position.z-guide.scale.y/2,front+.3,n+' guide')
      near(guide.position.x,wire.position.x,n+' guide')
    }
    return z
  }
  let selected=park,engaged=0
  for(let j=0;j<4;j++){
    const gauge=at('Gauge '+j),finger=get('Branch finger '+j)
    const z=buffered('Gauge '+j,found[j])
    near(gauge.y,gaugeY(j),'Gauge height')
    const spring=get('Gauge return '+j)
    near(spring.position.z,z+3.5,'Gauge spring button')
    near(spring.position.z+spring.scale.z,rear,'Gauge return')
    if(spring.scale.z<2.49)throw Error('Bound gauge spring')
    near(at('Signal rail '+j).x,181.5-d.dogs[j],'Branch signal')
    near(at('Signal '+j).x-get('Signal '+j).scale.x/2,at('Signal rail '+j).x+.5,'Signal rod')
    near(at('Signal rail '+j).x,at('Dog socket '+j).x,'Branch tongue')
    near(finger.position.x+finger.scale.x/2,at('Branch slide').x-.5,'Selector coupling')
    near(finger.position.x-finger.scale.x/2,at('Signal rail '+j).x-1,'Dog insertion')
    near(finger.position.z,at('Branch slide').z,'Branch carriage')
    if(finger.position.x-finger.scale.x/2<gauge.x+get('Gauge '+j).scale.x/2){
      near(finger.position.z-.5,z+1,'Selected gauge')
      selected=z
      engaged++
    }
  }
  if(engaged>1||drive&&engaged!==1)throw Error('Conflicting branch selection')
  const origin=at('Gauge 0').z-.65,zero=buffered('Reference stop',200)
  near(at('Branch slide').z-1.5,selected,'Branch readback')
  for(const [name,z,start,end] of [['origin',origin,1,270],['selected',selected,2,233],['zero',zero,2,274]]){
    axial('Input wire '+name,'z',z+start,end)
    spindle('Reel '+name,2)
    near(get('Reel '+name).rotation.y*1.8,(name==='origin'?-1:1)*(park-z),'Reel pay-in')
  }
  // The reels set both slides to within their free gear play. The blades
  // remove it: measure the seated slides against the exact pitch.
  const gain=d.bank===1?1:3/8,play=Math.min(drive,d.bank<0?0:slideLoss(d.bank))
  const seated=d.bank>=0&&[1,-1].every(k=>Math.abs(Math.abs(at('Lock '+d.bank+' '+k).y-396)-.4)<1e-6)
  for(const [n,wire] of [['Moving datum',zero-origin],['Travelling shoe',selected-origin]]){
    const error=at(n).x-157-gain*wire
    if(Math.abs(error)>(seated?0:play)+2e-5)throw Error('Unregistered '+n+' by '+error)
  }
  axial('Output wire 0','x',at('Moving datum').x+33,233)
  axial('Output wire 1','x',at('Travelling shoe').x+2,233)
  if(stats){
    stats.profileContacts+=profiles.length
    if(Math.abs(drive-searchStroke)<1e-6)stats.selectedContacts++
  }
}
