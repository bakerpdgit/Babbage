// [CONCEIVED] The supervising barrel stands over the card camshaft. A drum
// with twenty flats swings to 23 rails, as the cylinder of a Jacquard loom
// swings to its needles. Its studs push the rails, a bar clamps them, and the
// drum swings away again. Two racks then turn it through slipping shoes until
// a finger drops into a notch. Coordinates in mm, installed machine.
import * as T from 'three'
import {flats,rails,rings,count,pitch,disc,small} from '../core/supervisor.js'
import {kit,toothed} from './kit.js'
import {across,extrude,round,rect} from './address.js'
import {buildOrders} from './orders.js'
import {buildCommands} from './command.js'

const pi=Math.PI,rad=pi/180
export const at={cam:[354,77],rock:[388,57],rod:[396,69],arm:48,rail:435.9,nose:74.5}
export const railX=i=>405+4*i
export const ringX=i=>504+2.6*i
export const camX={clamp:504.5,finger:510.5,cradle:516.5,index:523}
export const travel=3.6                    // of a rail, a gate and the drum's push
const foot=20,claw=8                       // arms from their pivots to the knives
// Pitch radii which turn the drum by six flats for one stroke of each rack.
const swingOf=(lift,arm)=>2*lift/2/arm,k=swingOf(3,foot),turn=6*pitch*rad
const low=1.2 // the pin of the forward rack hangs below it, clear of the back pinion
export const pinion={forward:k*(at.arm-1.2-low)/(turn+k),back:k*(at.arm+1.2)/(turn-k)}
const shoeX={forward:521.6,back:526},local=rails.filter(r=>/^(repeat|back)/.test(r))
export const keys={repeatRun:'run',repeatMill:'mill',backMore:'more',backNumber:'number'}
const angleOf=f=>f*pitch*rad
// The lever stands level at half lift. Its knife rests on top of the disc.
export const tilt=(h,lift,arm)=>-Math.asin((h-.5)*lift/arm)
// The fingers ride with the cradle, so the rings allow for its tilt when the
// studs stand level against the rails.
export const lean=tilt(0,3,foot)

export function buildSupervisor(m,moving){
  const {brass,steel,rim,copper,iron,amber}=m
  const K=kit('Supervising barrel',m),{root,parts,piece,block,rod,collar,swing,spring}=K
  root.userData.installed=true
  const fix=(...a)=>block('fixed',...a)
  const into=(group,o,x,y,z)=>{group.add(o);o.position.set(x,y,z);return o}

  // Three plates stand on the posts of the card drive and carry every shaft.
  const bores=[at.cam,at.rock,at.rod].map(([y,z],i)=>round(-z,y,1.5+(i===2?0:.02)))
  for(const x of [398.5,500.5,530.5]){
    const front=x<530,slot=x===500.5?[rect(-34.62,394.1,-33.38,397.9)]:[]
    piece('fixed','Supervisor plate '+x,across([[-16,233],[-16,455],[-20,455],[-20,402],...(front?[[-86,402],[-86,441],[-100,441],[-100,396]]:[[-82,402]]),
      [-83,346],[-20,341],[-20,233]],3,[...bores,...slot]),iron,x,0,0)
  }
  for(const [y,z,n] of [[434.35,88.6,'low rear'],[437.45,88.6,'high rear'],[434.35,98,'low front'],[437.45,98,'high front']])
    fix('Rail bar '+n,iron,449.5,y,z,99,1.5,2.4)
  for(let i=0;i<=rails.length;i++)fix('Rail comb '+i,brass,railX(i)-2,at.rail,98,2.7,1.6,2.4)
  rod('fixed','Lever rod',steel,465,...at.rod,1.5,136,0)

  // A ladder chain brings the shaft over from the card camshaft at 1:1.
  const wheels=[267.5,at.cam[0]].map((y,i)=>{
    const o=piece(i?'shaft':'cards.shaft','Drive sprocket '+i,toothed(6,16,1.2,1),brass,527.4,y,77)
    o.rotation.order='YXZ';o.rotation.y=pi/2
    return o
  })
  const run=at.cam[0]-267.5,loop=2*run+12*pi
  const chain=Array.from({length:90},(_,i)=>block('chain','Drive link '+i,steel,527.4,0,0,.8,loop/90-.02,.7))
  const shaft=rod('shaft','Supervisor shaft',steel,465.5,...at.cam,1.5,137,0)
  const cam=Object.fromEntries(Object.entries(camX).map(([id,x])=>
    [id,K.camshaft('shaft','Supervisor cam '+id,id==='cradle'||id==='index'?disc:small,id,id==='cradle'?brass:id==='index'?copper:rim,x,...at.cam)]))

  // The cradle: a rocking shaft, three arms and the drum between them.
  const C=swing('cradle',0,...at.rock),armX=[401.4,497,519.5]
  C.rod('Cradle shaft',steel,465,0,0,1.5,136,0)
  for(const x of armX){
    C.block('Cradle arm '+x,copper,x,at.arm/2,0,1.4,at.arm-3,4)
    C.collar('Cradle hub '+x,brass,x,0,0,3,1.5,1.4,0);C.collar('Drum bearing '+x,brass,x,at.arm,0,3,1.2,1.4,0)
  }
  C.block('Cradle foot',copper,camX.cradle,2.4,foot/2+1.6,1.6,1.6,foot-1.2)
  C.block('Cradle tie',copper,(camX.cradle+519.5)/2,2.4,4,519.5-camX.cradle,1.6,3)
  C.block('Cradle knife',rim,camX.cradle,.55,foot,1.6,2.1,.24)
  for(const x of [497,519.5]){C.block('Finger horn '+x,copper,x,at.arm+9,-9.5,1.4,19,3);C.block('Horn foot '+x,copper,x,at.arm-1,-6,1.4,3,9)}
  const D=new T.Group();C.g.add(D);D.position.set(0,at.arm,0)
  const onDrum=(id,geo,mat,x,y=0,z=0)=>into(D,piece('drum',id,geo,mat,0,0,0),x,y,z)
  {const o=rod('drum','Drum shaft',steel,0,0,0,1.2,128,0);into(D,o,463.5,0,0)}
  {const o=collar('drum','Drum barrel',brass,0,0,0,13,1.2,91,0);into(D,o,449,0,0)}
  // Every stud comes from the table which the solver reads.
  flats.forEach((f,j)=>f.rails.forEach(r=>{
    const a=angleOf(j),o=rod('drum','Stud '+r+'.'+j,rim,0,0,0,.6,5)
    into(D,o,railX(rails.indexOf(r)),15*Math.sin(a),15*Math.cos(a)).rotation.x=pi/2-a
  }))
  rings.forEach((r,i)=>{
    const pts=[]
    for(let k=0;k<360;k++){
      const flat=((k+lean/rad-90)/pitch+count)%count,near=Math.round(flat)%count,off=Math.abs(flat-Math.round(flat))*pitch
      const R=flats[near]?.ring===r&&off<5.5?12.5:14,a=k*rad
      pts.push([-R*Math.cos(a),R*Math.sin(a)])
    }
    const bore=round(0,0,1.2)
    onDrum('Ring '+r,extrude(pts.reverse(),1.4,[bore]).rotateY(pi/2),i%2?copper:brass,ringX(i))
  })

  // Fingers ride on the rings. A bail lifts them all; a latch bolt keeps down
  // the tail of any finger whose wire is slack.
  {const o=rod('cradle','Finger pin',steel,0,0,0,.6,24,0);into(C.g,o,508.3,at.arm+16,-10)}
  const fingers=rings.map((r,i)=>{
    const F=swing('finger.'+r,0,0,0);C.g.add(F.g);F.g.position.set(ringX(i),at.arm+16,-10)
    F.collar('Finger hub '+r,brass,0,0,0,1.2,.6,1.4,0)
    F.block('Finger arm '+r,amber,0,-.2,5.2,1,1,9);F.block('Finger tip '+r,rim,0,-1.25,10,1,1.5,1.6)
    F.block('Finger tail '+r,copper,0,.1,-4.9,1,1,8);F.block('Finger heel '+r,copper,0,.1,-8.4,2,1,1)
    return F.g
  })
  const L=swing('lever.finger',0,...at.rod)
  L.collar('Bail hub',brass,camX.finger,0,0,3,1.5,2,0)
  L.block('Bail foot',copper,camX.finger,-3.4,claw/2+.8,1.6,5,claw-1.4);L.block('Bail knife',rim,camX.finger,-7.825,claw,1.6,3.85,.5)
  L.block('Bail beam',copper,camX.finger,0,-16.2,1.6,2.4,29.4);L.block('Bail tie',copper,507.6,0,-30.2,7.4,2.4,1.4)
  L.slot('Bail slot',copper,504.6,2,-30.9,-36.2,{r:.55,wide:1.4,only:null})
  // The bail itself runs straight up and down behind the rings.
  const bail=[block('bail','Bail riser',copper,502.4,425.5,34,.8,58.4,1.8),
    block('bail','Finger bail',steel,510.1,454.9,34,16.2,1.2,1.8),...rings.map((r,i)=>block('bail','Bail tooth '+r,rim,ringX(i)-.55,453.68,33.8,.8,1.25,.8))].map(o=>[o,o.position.y])
  for(const y of [408,444]){
    fix('Bail guide '+y,iron,502.4,y,32,1.4,3,2.2);fix('Bail strap '+y,iron,502.4,y,35.4,1.4,3,1)
    fix('Bail arm '+y,iron,501.4,y,27,1.2,3,14);fix('Bail cheek '+y,iron,501.5,y,34.4,1,3,3)
  }
  const bolts=rings.slice(1).map((r,i)=>{
    return [block('latch.'+r,'Finger bolt '+r,amber,ringX(i+1)+.55,451.75,0,.8,1,7.4)]
  })
  fix('Bolt rail',iron,515.5,452.75,28.9,27.2,1,4);fix('Bolt sill',iron,515.5,450.75,28.9,27.2,1,4)
  for(const x of [502.5,528.5])fix('Bolt arm '+x,iron,x,451.75,23.3,1.2,3,7.4)
  for(let i=1;i<=rings.length;i++)fix('Bolt web '+i,iron,ringX(i)-.75,451.75,28.9,1.7,1,4)

  // The clamp bar presses on every rail at once.
  const B=swing('lever.clamp',0,...at.rod)
  for(const x of [403,495]){B.collar('Clamp hub '+x,brass,x,0,0,3,1.5,1,0);B.block('Clamp beam '+x,copper,x,0,13.4,1,2.4,23.2);B.block('Clamp riser '+x,copper,x,21.35,24,1,40.3,2)}
  B.block('Clamp bar',steel,449,41.93,24,93,.9,1.6)
  B.collar('Clamp hub cam',brass,camX.clamp,0,0,3,1.5,1.6,0)
  B.block('Clamp foot',copper,camX.clamp,-3.4,claw/2+.8,1.6,5,claw-1.4);B.block('Clamp knife',rim,camX.clamp,-7.825,claw,1.6,3.85,.5)
  B.block('Clamp post',copper,camX.clamp,5,3,1.6,6,2);B.block('Clamp tie',copper,499.6,8.6,3,11.4,1.2,2);B.block('Clamp post near',copper,495,5,3,1,6,2)

  // Rails. A stud meets the nose; a spring draws the rail back.
  const R=rails.map((r,i)=>{
    const x=railX(i),B='rail.'+r,z=at.nose
    const o=[block(B,'Rail '+r,/^(repeat|back)/.test(r)?copper:steel,x,at.rail,z+14.75,1.2,1.6,29.5),collar(B,'Rail collar '+r,brass,x,at.rail,z+5.5,1.7,.95,1,2)]
      .map(o=>[o,o.position.z])
    const push=spring(B+'.spring','Rail spring '+r,x,at.rail,0,2,1.45)
    return u=>{for(const [q,z] of o)q.position.z=z+u;push(z+6+u,87.4)}
  })

  // Racks on either side of the pinions, and the shoes they turn.
  const I=swing('lever.index',0,...at.rock)
  I.collar('Index hub',brass,525.4,0,0,3,1.52,5.6,0);I.block('Index foot',copper,camX.index,2.4,foot/2+1.6,1.6,1.6,foot-1.2);I.block('Index knife',rim,camX.index,.55,foot,1.6,2.1,.24)
  const racks=Object.entries(pinion).map(([id,r])=>{
    const s=id==='forward'?-1:1,y=at.rock[0]+at.arm+s*(r+1.2),len=at.arm+s*(r+1.2),x=shoeX[id]
    const pin=id==='forward'?low:0
    I.slot('Index slot '+id,copper,527.9,1,len-pin-2.2,len-pin+2.2,{r:.55,wide:.8,only:null})
    const o=[block('rack.'+id,'Rack '+id,steel,x,y+s*.4,0,1.8,1.2,26),rod('rack.'+id,'Rack pin '+id,steel,(x+.9+528.3)/2,y-pin,0,.55,528.3-x-.9,0)]
    for(let i=0;i<11;i++)o.push(block('rack.'+id,'Supervisor tooth '+id+' '+i,steel,x,y-s*.65,0,1.8,.9,.9))
    fix('Rack bed '+id,iron,x,y+s*1.6,56,1.6,1.2,40);fix('Rack tie '+id,iron,526.5,y+s*1.6,27,12,1.2,18)
    const g=piece('shoe.'+id,'Pinion shoe '+id,toothed(r,12,1.8,1,1.2),brass,0,0,0)
    g.rotation.order='YXZ';g.rotation.y=pi/2;into(C.g,g,x,at.arm,0)
    return {id,s,r,o,g}
  })
  I.block('Index arm low',copper,527.9,(at.arm-pinion.forward-low-1.8)/2,0,.8,at.arm-pinion.forward-low-5.2,3)
  I.block('Index link',copper,527.9,at.arm-.4,1.7,.8,14.4,1.2)
  // Four springs under one bar press the knives on their cams.
  fix('Spring bar',iron,515.5,402.8,75.6,33,1.6,2.4)
  const presses=[['cradle',C,at.rock,3.2],['index',I,at.rock,3.2],['finger',L,at.rod,-.9],['clamp',B,at.rod,-.9]].map(([id,lever,[y,z],top])=>{
    const push=spring('spring.'+id,'Return spring '+id,camX[id],0,75.6,1,.9)
    return ()=>{const a=lever.g.rotation.x;push(y+top*Math.cos(a)-(75.6-z)*Math.sin(a),402)}
  })
  // The dog slides on the drum shaft and presses one shoe or the other.
  const dog=[into(C.g,collar('reverse','Reverse dog',copper,0,0,0,3,1.2,1.3,0),0,at.arm,0),into(C.g,collar('reverse','Reverse flange',brass,0,0,0,4,1.2,.4,0),0,at.arm,0)]
  const fork=[...[-1,1].map(s=>[block('reverse','Reverse fork '+s,steel,0,443.8,57,.3,9.4,14),s*.35]),[block('reverse','Reverse neck',steel,0,452.8,57,1,9.4,3),0],
    [rod('reverse','Reverse bar',steel,0,457.8,57,.7,24,0),-11],[collar('reverse','Reverse collar',brass,0,457.8,57,1.2,.7,.8,0),-13]]
  const recoil=spring('reverse.spring','Reverse spring',0,457.8,57,0,1),orders=buildOrders(K,m,moving),commands=buildCommands(K,m)
  for(const x of [506,517]){
    collar('fixed','Reverse guide '+x,brass,x,457.8,57,1.5,.72,2,0)
    fix('Reverse arm '+x,iron,x,457.8,38,1.6,1.4,35.2);fix('Reverse post '+x,iron,x,455.2,23.6,1.6,3.9,6)
  }

  return {root,parts,update(machine,t){
    const f=t.supervisor
    root.visible=!!f
    if(!f)return
    const a=t.phi*rad
    wheels.forEach(o=>{o.rotation.z=a})
    chain.forEach((o,i)=>{
      let s=(((i/90)*loop-a*6)%loop+loop)%loop
      if(s<run){o.position.set(527.4,267.5+s,83);o.rotation.x=0;return}
      s-=run
      if(s<6*pi){const q=s/6;o.position.set(527.4,at.cam[0]+6*Math.sin(q),77+6*Math.cos(q));o.rotation.x=-q;return}
      s-=6*pi
      if(s<run){o.position.set(527.4,at.cam[0]-s,71);o.rotation.x=0;return}
      s-=run
      const q=s/6;o.position.set(527.4,267.5-6*Math.sin(q),77-6*Math.cos(q));o.rotation.x=-q
    })
    for(const o of Object.values(cam))o.rotation.z=pi+a
    const c=tilt(f.cradle,3,foot)
    C.g.rotation.x=c
    D.rotation.x=f.position*pitch*rad-lean
    const lift=tilt(f.finger,.5,claw)
    L.g.rotation.x=lift
    // The pin of the bail rides in the slot of its lever.
    const down=34.9*Math.tan(lift),pushes=id=>travel*Math.max(f.rails[id]?f.rail:0,f.soon?.[id]?f.next:0)
    commands(t)
    const {side,held}=orders({...t,bail:down},pushes),rise=held?34.9*Math.tan(tilt(0,.5,claw)):down
    for(const [o,y] of bail)o.position.y=y+rise
    B.g.rotation.x=tilt(f.clamp,.5,claw)
    // A dropped finger stands 1.4 mm lower, in the notch of its ring.
    const flat=Math.round(f.position),ring=flats[((flat%count)+count)%count]?.ring,still=Math.abs(f.position-flat)<.02
    fingers.forEach((g,i)=>{
      const down=rings[i]===ring&&still&&f.finger===0
      g.rotation.x=down?.13:held?0:-.02*f.finger
    })
    bolts.forEach((o,i)=>{const w=f.feel[rings[i+1]];for(const q of o)q.position.z=30.4-2.5*w})
    rails.forEach((r,i)=>R[i](pushes(r)))
    const y=tilt(f.index,3,foot);I.g.rotation.x=y
    for(const {id,s,r,o,g} of racks){
      const len=at.arm+s*(r+1.2)-(id==='forward'?low:0),z=at.rock[1]+len*Math.sin(y)
      o.forEach((q,i)=>{q.position.z=i<2?z:z+(i-7)*2*pi*r/12})
      g.rotation.z=s*(z-at.rock[1])/r
    }
    for(const press of presses)press()
    for(const o of dog)o.position.x=523.8+side
    for(const [o,x] of fork)o.position.x=523.8+side+x
    recoil(511.2+side,516)
  }}
}
