// [CONCEIVED] Measure the installed meshes in world coordinates. The
// atmosphere, brass lettering textures and fluid tracers carry no loads.
import {Box3,Vector3} from 'three'
import {bed} from '../core/steam.js'
import {fixture,inventory} from './transmission.js'

const tol=.0001
function near(a,b,id){
  if(!(Math.abs(a-b)<tol))throw Error(id+' expected '+b+' measured '+a)
}
const centre=o=>o.getWorldPosition(new Vector3())
const axis=o=>new Vector3(0,1,0).transformDirection(o.matrixWorld)
function aligned(a,b){
  const n=axis(a)
  near(Math.abs(n.dot(axis(b))),1,a.name+' axis')
  near(centre(a).sub(centre(b)).cross(n).length(),0,a.name+' journal')
}
const moving=new Set(['Steam throttle','Steam needle','Valve lift','Relief spring','Steam flywheel',
  'Steam spindle','Steam shaft','Slide','Index output'])
const label=o=>o.name
function solids(root){
  const all=[]
  root.traverse(o=>{
    if(!o.isMesh||o.userData.tracer)return
    let body=o
    while(body!==root&&!moving.has(body.name)&&!/^Steam (cylinder|crank)/.test(body.name))body=body.parent
    all.push({o,body,box:new Box3()})
  })
  return all
}

function measure(parts){
  for(const {box,o} of parts){
    if(!o.geometry.boundingBox)o.geometry.computeBoundingBox()
    box.copy(o.geometry.boundingBox).applyMatrix4(o.matrixWorld)
    if(!Number.isFinite(box.min.x+box.min.y+box.min.z+box.max.x+box.max.y+box.max.z))
      throw Error('Invalid geometry '+o.name)
  }
}

// Necessary support test. The individual drive checks below additionally
// constrain pin axes and register the shafts through their bearing centres.
export function checkMounts(plant){
  plant.updateWorldMatrix(true,true)
  const parts=solids(plant)
  measure(parts)
  const connected=new Set(parts.filter(p=>p.o.name==='Foundation'))
  for(const a of connected){
    const reach=a.box.clone().expandByScalar(tol)
    for(const b of parts)if(!connected.has(b)&&reach.intersectsBox(b.box))connected.add(b)
  }
  const loose=parts.filter(p=>!connected.has(p))
  if(loose.length)throw Error('Disconnected from foundation '+loose.map(p=>p.o.name))
  return parts
}

function inside(a,b){
  aligned(a,b)
  const radii=o=>o.geometry.userData.journal
  const radius=radii(a)?.r??a.geometry.parameters.radiusTop
  if(!(radius<=radii(b).bore+tol))throw Error(a.name+' exceeds '+b.name+' bore')
}
function joint(a,b){
  const x=a.o,y=b.o
  const pair=x.name+' / '+y.name
  switch(pair){
    case 'Wrist pin / Big end':
    case 'Piston rod / Bore':case 'Piston rod / Gland':case 'Piston rod / Packing':
    case 'Piston rod / Band':case 'Piston / Bore':case 'Piston / Band':
    case 'Trunnion / Port block':
    case 'Journal / Main bearing':case 'Journal / Bearing lip':
    case 'Journal / Flywheel tyre':case 'Journal / Bright tyre':
    case 'Journal / Rim pinstripe':case 'Journal / Boss shoulder':case 'Journal / Keyed boss':
    case 'Output quill / Deck bearing':case 'Output quill / Bearing flange':
    case 'Index output / Index case':case 'Valve stem / Valve guide':
      inside(x,y)
      return true
    case 'Drive cone / Driven cone':{
      // The two frusta share y+52 = z-125 along just one generator.
      const d=centre(x),u=centre(y)
      near(d.x,u.x,pair)
      near(d.z-u.z,12,pair)
      near(u.y-d.y,12,pair)
      near(axis(x).dot(axis(y)),0,pair)
      for(const o of [x,y]){
        const g=o.geometry.parameters
        near(g.radiusBottom,8,pair);near(g.radiusTop,16,pair);near(g.height,8,pair)
      }
      return true
    }
    case 'Valve stem / Relief spring':
      aligned(x,y)
      if(y.scale.y*9<=6*.48)throw Error('Relief spring bound')
      return true
    case 'Hand / Bezel':case 'Cap / Bezel':{
      const c=centre(y)
      if(centre(x).distanceTo(c)+(x.name==='Hand'?6.7:2)>13)throw Error('Gauge fouled')
      return true
    }
    case 'Spoke heel / Journal':
      return centre(x).distanceTo(centre(y))>=12-tol
  }
  return false
}
function inspect(parts,root,phi,report){
  const get=name=>root.getObjectByName(name)
  measure(parts)
  const wheel=get('Steam flywheel'),shaft=get('Steam shaft')
  const c=centre(wheel)
  near(c.x,bed.x,'flywheel X')
  near(c.y,bed.y,'flywheel Y')
  near(c.z,bed.wheel,'flywheel Z')
  near(shaft.rotation.z,-phi*Math.PI/180,'shaft phase')
  near(wheel.rotation.z,shaft.rotation.z,'wheel key')
  near(get('Steam spindle').rotation.y,-shaft.rotation.z,'cone ratio')
  for(const [i,z] of bed.lanes.entries()){
    const crank=get('Steam crank '+z),line=get('Steam cylinder '+z)
    near(crank.rotation.z,shaft.rotation.z+i*Math.PI/2,'crank phasing')
    near(centre(crank.getObjectByName('Wrist pin')).distanceTo(centre(line.getObjectByName('Big end'))),0,'rod eye')
    const piston=line.getObjectByName('Piston')
    const offset=line.worldToLocal(centre(piston)).x
    const margin=Math.min(offset-2+62,-12-offset-2)
    if(!(margin>0))throw Error('Piston hit end cover')
    report.minEndGap=Math.min(report.minEndGap,margin)
    report.joints++
  }
  for(const a of parts){
    if(a.body===root)continue
    const box=a.box.clone().expandByScalar(-tol)
    if(['Flywheel tyre','Bright tyre','Rim pinstripe'].includes(label(a.o))){
      // An annulus has a circular sweep. Rotating its square enclosing
      // box instead would make the corners dip through the engine bed.
      const r=a.o.geometry.userData.journal.r
      const mid=centre(a.o)
      box.min.x=mid.x-r;box.max.x=mid.x+r
      box.min.y=mid.y-r;box.max.y=mid.y+r
      report.minBedGap=Math.min(report.minBedGap,box.min.y+116)
    }
    for(const b of parts){
      if(a.body===b.body||!box.intersectsBox(b.box))continue
      if(joint(a,b)||joint(b,a))continue
      throw Error(a.o.name+' / '+b.o.name+' at '+phi+'°')
    }
  }
  report.poses++
}

// The upper machine occupies the far side of the plinth. Check its
// actual extremities, then the only penetration and the spindle handoff.
function interfaceCheck(engine,plant,parts){
  const machine=inventory(engine)
  const first=machine.find(p=>p.name==='Control main spindle')
  const output=plant.getObjectByName('Index output')
  const c=centre(output)
  near(first.x,c.x,'takeoff X');near(first.z,c.z,'takeoff Z')
  near(first.y-first.b,c.y+2.5,'takeoff face')
  near(first.r,output.geometry.parameters.radiusTop,'takeoff radius')
  const plates=engine.root.children.filter(o=>o.name==='Bored plinth')
  if(plates.length!==5)throw Error('Plinth incomplete')
  for(const o of plates){
    const hole=o.geometry.parameters.shapes.holes[0].curves[0]
    near(hole.aX,c.x,'plinth bore');near(-hole.aY,c.z,'plinth bore')
    near(hole.xRadius,4,'plinth bore')
  }
  const front=Math.max(...machine.map(p=>p.z+p.c))
  const bottom=Math.min(...machine.map(p=>p.y-p.b))
  for(const {o,box} of parts){
    if(['Index output','Index case','Output quill','Deck bearing'].includes(o.name)){
      near(centre(o).x,c.x,o.name);near(centre(o).z,c.z,o.name)
      if(box.max.x>c.x+4+tol||box.max.y>tol)throw Error(o.name+' plinth intrusion')
    }else if(box.max.y>bottom+tol&&box.min.z<front+tol)throw Error(o.name+' crosses engine boundary')
  }
}

export function auditSteam(step=.5){
  if(!(step>0&&step<=10))throw RangeError('Invalid steam audit step')
  const {engine,m}=fixture()
  const plant=engine.steam.root
  const parts=checkMounts(plant)
  interfaceCheck(engine,plant,parts)
  const report={solids:parts.length,poses:0,step,joints:0,minEndGap:Infinity,minBedGap:Infinity}
  for(let phi=0;phi<=360;phi+=step){
    m.phi=phi
    // Sweep full regulation, gauge and lift ranges independently of
    // real-time playback, including intermediate spring compression.
    m.steam.valve=phi/360;m.steam.pressure=phi/360;m.steam.lift=phi/360
    engine.steam.update(m)
    plant.updateMatrixWorld(true)
    inspect(parts,plant,phi,report)
  }
  return report
}
