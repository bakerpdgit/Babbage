// [CONCEIVED] Interchangeable readers, in the frame of the upper prism.
// Z = 0 at the spindle. The reading face is at positive Z.
import * as T from 'three'
import {grid,paper,pilots,decodeVariable} from '../core/variable.js'
import {numberGrid} from '../core/number.js'
import {buildStops,numberCaption,fieldLines} from './number.js'
import {operationGrid} from '../core/operation.js'
import {buildKeys} from './operation.js'
import {MechanicalFault} from '../core/fault.js'

function plate(w,h,d,holes=[],y=0,chamfer=0){
  const shape=new T.Shape(),a=w/2,b=h/2,c=chamfer
  shape.moveTo(-a+c,y-b)
  for(const [x,v] of [[a-c,-b],[a,-b+c],[a,b-c],[a-c,b],[-a+c,b],[-a,b-c],[-a,-b+c]])
    shape.lineTo(x,y+v)
  shape.closePath()
  for(const {x,y,r} of holes){
    const bore=new T.Path()
    bore.absarc(x,y,r,0,2*Math.PI,true)
    shape.holes.push(bore)
  }
  return new T.ExtrudeGeometry(shape,{depth:d,curveSegments:holes.some(h=>h.r>2)?16:6,bevelEnabled:false})
}
const openings=(points,r)=>points.map(({x,y})=>({x,y,r}))
const registration=openings(pilots,paper.eye)

// Print from the actual punches, including the outgoing sheet of a loop.
// This caption never supplies the Store selection or the sensed readout.
function caption(holes,number){
  try{
    const {a,b,dest}=decodeVariable(holes,number)
    const field=v=>'V'+v.id+(v.restore?' R':' C')
    return field(a)+'   '+field(b)+'   →   '+dest.map(id=>'V'+id).join(', ')
  }catch(error){
    if(error instanceof MechanicalFault)return 'Unreadable card'
    throw error
  }
}
export function punchedSheet(mesh,surface,holes,number,active,bank){
  const operation=bank==='operation',numeric=bank==='number'
  const points=numeric?numberGrid:operation?operationGrid:grid
  const key=number+'-'+holes.map(Number).join('')
  if(mesh.userData.pattern!==key){
    const bores=points.filter((_,i)=>holes[i])
    const geo=plate(50.8,30.8,paper.thickness,[...registration,...openings(bores,paper.radius)])
    const uv=geo.attributes.uv,pos=geo.attributes.position
    for(let i=0;i<pos.count;i++)uv.setXY(i,.5+pos.getX(i)/50.8,.5+pos.getY(i)/30.8)
    if(mesh.userData.pattern)mesh.geometry.dispose()
    mesh.geometry=geo
    mesh.userData.pattern=key
    mesh.userData.caption=numeric?numberCaption(holes):operation?'OPERATION   '+String(number).padStart(2,'0'):caption(holes,number)
  }
  surface.print(key+active,ctx=>{
    ctx.strokeStyle=active?'#ae4725':'#a57c4b'
    ctx.lineWidth=active?7:3
    ctx.strokeRect(6,6,528,308)
    ctx.font=numeric?'bold 31px Georgia':'bold 36px Georgia'
    ctx.fillText(mesh.userData.caption,270,42,420)
    if(numeric)fieldLines(ctx)
    else ctx.fillRect(24,76,492,2)
    for(const [i,{x,y}] of points.entries()){
      if(operation&&i>=6){
        ctx.fillStyle=holes[i]?'#ae4725':'#432c1d'
        ctx.font='bold 54px Georgia'
        ctx.fillText('+−×÷'[i-6],540*(.5+x/50.8),132)
        ctx.font='bold 16px Georgia'
        ctx.fillText(['ADD','SUBTRACT','MULTIPLY','DIVIDE'][i-6],540*(.5+x/50.8),248,84)
      }
      ctx.beginPath()
      ctx.arc(540*(.5+x/50.8),320*(.5-y/30.8),8.4,0,2*Math.PI)
      ctx.strokeStyle=holes[i]?'#72451b':i<18?'#ae7243':'#c9af83'
      ctx.lineWidth=1.6
      ctx.stroke()
    }
  })
}

// The two spindles pass through bored uprights. An external thrust
// washer and a narrow lip occupy the last millimetre of either journal.
export function readerSupports(frame,lower,{iron,bronze,brass,gold}){
  const mounts=[]
  const post=plate(9,162,4,[-15,53].map(y=>({x:0,y,r:3.15})))
  const cheek=plate(33,33,5,[{x:0,y:0,r:3.06}],0,2)
  function ring(r,d){
    const s=new T.Shape(),hole=new T.Path()
    s.absarc(0,0,r,0,2*Math.PI,false)
    hole.absarc(0,0,3.15,0,2*Math.PI,true)
    s.holes.push(hole)
    return new T.ExtrudeGeometry(s,{depth:d,bevelEnabled:false,curveSegments:16})
  }
  const washer=ring(7,.6),lip=ring(5,.4)
  for(const sign of [-1,1]){
    function fit(parent,name,geometry,material,x,y){
      const mesh=new T.Mesh(geometry,material)
      mesh.name=name+' '+sign
      mesh.rotation.y=sign*Math.PI/2
      mesh.position.set(sign*x,y,0)
      parent.add(mesh);mounts.push(mesh)
    }
    fit(lower,'Return cheek',cheek,bronze,24,0)
    fit(frame,'Variable upright',post,iron,29,81)
    for(const y of [66,134]){
      fit(frame,'Bearing '+y,washer,brass,33,y)
      fit(frame,'Lip '+y,lip,gold,33.6,y)
    }
  }
  return mounts
}

export function buildPress(frame,drum,materials,bank){
  const {gold,steel,brass,iron,bronze,red}=materials
  const operation=bank==='operation',numeric=bank==='number'
  const points=numeric?numberGrid:operation?operationGrid:grid
  const length=operation||numeric?38:26
  const group=new T.Group()
  frame.add(group);group.position.y=134
  const parts=new Map(),cube=new T.BoxGeometry()
  function mesh(parent,id,geo,material,x,y,z){
    const o=new T.Mesh(geo,material)
    o.position.set(x,y,z);o.name=id;parent.add(o);parts.set(id,o)
    return o
  }
  function block(id,m,x,y,z,w,h,d){
    const o=mesh(group,id,cube,m,x,y,z)
    o.scale.set(w,h,d)
    return o
  }
  const axis=(r,len)=>new T.CylinderGeometry(r,r,len,24).rotateX(Math.PI/2)
  const slit=plate(52,30.6,1.2,[...registration,...openings(points,.88)])
  const ends=plate(33,33,3,[{x:0,y:0,r:3.06}],0,2)
  const faces=[]
  for(let i=0;i<4;i++){
    const a=i*Math.PI/2
    const o=mesh(drum,'Relief '+i,slit,iron,0,-15.3*Math.sin(a),15.3*Math.cos(a))
    o.rotation.x=a
    faces.push(o)
  }
  for(const sign of [-1,1]){
    const cheek=mesh(drum,'Prism cheek '+sign,ends,bronze,26*sign,0,0)
    cheek.rotation.y=sign*Math.PI/2
  }
  mesh(drum,'Variable axle',axis(3,68),steel,0,0,0).rotation.y=Math.PI/2
  const holes=openings(points,paper.guide)
  const guide=mesh(group,'Pin guide',plate(50,22,1.4,holes,-4),iron,0,0,26)
  const pull=mesh(group,'Extraction plate',plate(50,22,.5,holes,-4),brass,0,0,40)
  const back=mesh(group,'Spring bed',plate(50,22,1,holes,-4),bronze,0,0,46.5)
  const bridge=mesh(group,'Registration guide',plate(50,6,1.4,openings(pilots,.8),11),brass,0,0,26)
  const lock=block('Detent crosshead',iron,0,11,0,50,3,1)
  const bolts=pilots.map(({x,y},i)=>mesh(group,'Pilot '+i,axis(paper.pilot,18),steel,x,y,0))
  const stops=[]
  for(const side of [-1,1]){
    const x=side*26
    // Two shoes on the extraction frame physically bar the detent
    // crosshead from leaving its seats with the bank advanced.
    block('Guide end '+side,iron,x,0,26.7,2,30,1.4)
    block('Bridge '+side,brass,side*29,0,26.7,4,7,1.4)
    block('Bracket '+side,iron,side*31,0,15.5,2,7,21)
    const rail=block('Slide '+side,steel,x,-4,0,2,22,7.5)
    const heel=block('Keeper '+side,red,side*24,9.5,0,2,5,1)
    // The near end of the keeper must cover the crosshead's edge.
    const ear=block('Keeper ear '+side,brass,x,9.5,0,2,5,1)
    block('Slideway '+side,iron,side*27.5,-7,38,1,4,22.6)
    stops.push({rail,heel,ear})
  }
  const wire=Array.from({length:61},(_,i)=>new T.Vector3(
    .675*Math.cos(i*Math.PI/6),.675*Math.sin(i*Math.PI/6),i/60))
  const helix=new T.TubeGeometry(new T.CatmullRomCurve3(wire),60,.075,6)
  helix.computeBoundingBox()
  const {min,max}=helix.boundingBox
  helix.translate(0,0,-min.z).scale(1,1,1/(max.z-min.z))
  helix.computeBoundingBox()
  function batch(id,geo,mat){
    const o=new T.InstancedMesh(geo,mat,points.length)
    o.name=id;group.add(o);parts.set(id,o)
    o.frustumCulled=false
    return o
  }
  const pins=batch('Variable pins',axis(paper.pin,length),steel)
  const shoulders=batch('Pin collars',axis(.83,.5),brass)
  const coils=batch('Pin springs',helix,bronze)
  const tails=batch('Pin tails',numeric?new T.BoxGeometry(1.4,1.4,.44):axis(.69,.44),gold)
  const matrix=new T.Matrix4()
  const sectionMaterial=iron.clone()
  Object.assign(sectionMaterial,{transparent:true,opacity:.14,depthWrite:false})
  const covers=[guide,pull,back,bridge].map(o=>[o,o.material])
  const bankStops=numeric?buildStops(group,materials):null
  const selector=operation?buildKeys(group,materials):null
  let previous
  function update(f,view,held){
    const section=view===(numeric?'numberStops':operation?'keys':'pins')
    group.visible=view!==bank
    bankStops?.update(f,view)
    selector?.update(f,held,view)
    for(const batch of [pins,shoulders,coils,tails])batch.count=section&&bank==='variable'?18:points.length
    for(const o of parts.values())if(o.parent===group&&o.name.endsWith(' -1'))o.visible=bank!=='variable'||!section
    const drive=f?.drive??0,pilot=f?.pilot??paper.stroke
    pull.position.z=40-drive
    back.position.z=46.5-drive
    lock.position.z=44-pilot
    for(const bolt of bolts)bolt.position.z=paper.park-pilot+9
    for(const {rail,heel,ear} of stops){
      rail.position.z=43.75-drive
      heel.position.z=ear.position.z=45-drive
    }
    // Retain a translucent outline of the guides in the section.
    for(const [o,material] of covers)o.material=section?sectionMaterial:material
    if(f||previous!==null){
      points.forEach(({x,y},i)=>{
        const tip=paper.park-(f?.tips[i]??0)
        // Only the four operator stems reach through the selector frame.
        const stem=numeric||operation&&i>=6?38:26
        pins.setMatrixAt(i,matrix.makeScale(1,1,stem/length).setPosition(x,y,tip+stem/2))
        shoulders.setMatrixAt(i,matrix.makeTranslation(x,y,tip+15.25))
        coils.setMatrixAt(i,matrix.makeScale(1,1,31-drive-tip).setPosition(x,y,tip+15.5))
        tails.setMatrixAt(i,matrix.makeTranslation(x,y,tip+stem+.22))
        tails.setColorAt(i,drive>8&&tip<paper.front-.1?red.color:gold.color)
      })
      for(const o of [pins,shoulders,coils,tails])o.instanceMatrix.needsUpdate=true
      tails.instanceColor.needsUpdate=true
    }
    previous=f??null
  }
  return {group,parts,faces,drum,update,selector,bankStops,points,length}
}
