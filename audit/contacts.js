import {layout} from '../core/bench.js'
import {trip,feel,head,rad} from '../core/cams.js'
import {tolerance,gap} from './scene.js'

// Faces with identical travel on a common constraint. Each entry specifies
// a separating axis, never an exemption from checking the two solids.
// Stops split each dwell, pickup, reversal and release onto its own arc.
const common=new Map()
function link(axis,...pairs){
  for(const pair of pairs){
    const [u,v]=pair.split('/')
    common.set(u+'/'+v,axis)
    common.set(v+'/'+u,axis)
  }
}
link('x','shaft/yoke','fork/tail','lug/hook','pawl/warningRod',
  'warningSpring/warningRod','rocker/warningLeft','rocker/warningRight','carrier/return',
  'stem/jaw','key/striker','key/comb')
link('y','sourcePlate/sourceFork','sleevePlate/sleeveFork','probeFork/slideFinger',
  'tripSpring/dropHeel','tripSpring/dropStem','wire/bridge','shoe/toe','plunger/key')
link('z','toe/pusher','rocker/pusher','bridgeTongue/slideFinger','insertDrive/bridgeFront','insertDrive/bridgeRear')
for(const name of ['input','output','lift','selector','bail','insert','release']){
  link('x',name+'Rod/'+name+'Spring',name+'Rod/'+name+'Drive')
  link(name==='insert'?'z':'y',name+'Drive/'+name+'Drive')
}

const kind=s=>s.role.split('.')[0]
const near=(x,y)=>Math.abs(x-y)<=tolerance
const half={x:'a',y:'b',z:'c'}
function sharedAxis(a,b,a0,b0,axis){
  const h=half[axis]
  // Signed left/right boundaries must keep the same order. Check both
  // endpoints and require equal displacement, including moving coil ends.
  const sign=Math.sign(b[axis]-a[axis])
  const start=sign*(b0[axis]-a0[axis])-a0[h]-b0[h]
  const end=sign*(b[axis]-a[axis])-a[h]-b[h]
  return Math.min(start,end)>=-tolerance&&near(start,end)
}

function pinContact(a,b,f){
  const input=kind(a)==='zeroPin'
  if(!(input?kind(b)==='stop':['pawl','probe'].includes(kind(b))))return false
  const i=+a.role.at(-1)
  if(i!==+b.role.at(-1)||a.axis!==1||b.axis!==1)return false
  const row=f.rows[i]
  const theta=input?row.input+Math.PI:row.output+Math.PI/10
  const angle=input?Math.PI:kind(b)==='pawl'?0:(f.reverse?1:-1)*Math.PI/10
  const x=input?-layout.x:layout.x,z=input?layout.rearZ:f.reverse?layout.reverseZ:layout.frontZ
  // The guide constrains the follower to the positive root of the
  // disk/disk contact equation, or to the base circle, whichever is outer.
  const {centre}=feel(theta-angle)
  return near(a.x,x+trip.arm*Math.cos(theta))&&near(a.z,z-trip.arm*Math.sin(theta))&&
    near(b.x,x+centre*Math.cos(angle))&&near(b.z,z-centre*Math.sin(angle))&&
    a.r<=trip.pin+tolerance&&b.r<=trip.roller+tolerance
}

function camContact(a,b,f){
  if(a.body!=='camshaft'||!a.role.endsWith('Cam')||a.shape!=='ExtrudeGeometry')return false
  const cam=f.control.cams[a.role.slice(0,-3)]
  if(!cam||b.body!==cam.name+'Rod')return false
  const m=a.mesh.matrixWorld.elements
  if(!near(a.x,layout.crankX)||!near(a.y,head.height)||!near(a.z,cam.z)||
    !near(m[0],Math.cos(f.phi*rad))||!near(m[1],Math.sin(f.phi*rad))||!near(a.c,head.width/2))return false
  // Both the roller and its smaller concentric pin fit the rolling
  // contact disk. The remaining rod is beyond the tested shoulder.
  if(!near(b.y,a.y)||!near(b.z,a.z))return false
  const offset=b.x-a.x-cam.centre
  if(b.axis===2&&near(offset,0))return b.r<=cam.roller+tolerance
  return offset-b.a>=1.25-tolerance&&b.b<=.6+tolerance
}

function teeth(a,b,f){
  if(a.shape!=='ExtrudeGeometry'||b.shape!=='ExtrudeGeometry')return false
  const i=Number(a.role.at(-1)),row=f.rows[i]
  if(!row||i!==Number(b.role.at(-1)))return false
  const y=layout.base+layout.spacing*i,x=layout.x
  function pinion(s,X,Y,Z,theta,offset,depth){
    const side=Math.sign(s.y-Y),angle=theta+side*offset,m=s.mesh.matrixWorld.elements
    return near(s.x,X)&&near(s.z,Z)&&near(s.y,Y+side*depth)&&
      near(m[0],Math.cos(angle))&&near(m[2],-Math.sin(angle))&&near(s.r,12)
  }
  const pair=kind(a)+'/'+kind(b)
  if(pair==='rearRack/rear'||pair==='frontRack/front'){
    const rear=kind(a)==='rearRack',side=rear?-1:1
    return near(a.x,row.travel+(rear?0:8*Math.PI*2))&&near(a.y,y)&&near(a.z,rear?1.25:7.75)&&
      near(a.mesh.matrixWorld.elements[0],-side)&&
      pinion(b,side*x,y,rear?layout.rearZ:layout.frontZ,rear?row.pinion:row.front,row.preload,.76)
  }
  if(pair==='idler/front')return f.reverse&&
    pinion(a,x,y,layout.reverseZ,row.idler,row.preload,.76)&&
    pinion(b,x,y,layout.frontZ,row.front,row.preload,.76)
  if(pair==='ring/sector'){
    const z=f.reverse?layout.reverseZ:layout.frontZ,angle=row.output+Math.PI/10
    const m=a.mesh.matrixWorld.elements
    return near(a.x,x)&&near(a.y,y+14.3)&&near(a.z,z)&&near(m[0],Math.cos(angle))&&
      near(m[2],-Math.sin(angle))&&pinion(b,x+25-5*row.carry,y+14.3,z,-row.sectorTurn*Math.PI/5,row.sectorPreload,.36)
  }
  return false
}

export function resolve(a,b,f,a0,b0){
  if(camContact(a,b,f)||camContact(b,a,f))return 'profile'
  if(teeth(a,b,f)||teeth(b,a,f))return 'teeth'
  if(gap(a,b)<-tolerance||gap(a0,b0)<-tolerance)return 'overlap'
  if((kind(a)==='tripPin'||kind(a)==='zeroPin')&&pinContact(a,b,f))return 'follower'
  const axis=common.get(kind(a)+'/'+kind(b))
  if(axis&&sharedAxis(a,b,a0,b0,axis))return 'linked'
  return 'unresolved'
}
