// [CONCEIVED] Cords turn on quarter circles tangent to flanged sheaves.
// Each set carries the cylinder axis and bore for the assembly inspector.
import * as T from 'three'
import {routes} from '../core/selector-drive.js'
import {spring,wire,forkY,path} from '../core/rigging.js'
import {shuttleThrow,press as stroke} from '../core/pack.js'
import {plunge} from '../core/actuator.js'

function coil(radius,turns,gauge){
  const curve=new T.Curve()
  curve.getPoint=(u,v=new T.Vector3())=>v.set(radius*Math.sin(2*Math.PI*turns*u),
    (u-.5)*(1-gauge/18),radius*Math.cos(2*Math.PI*turns*u))
  // One unit of axial height, including the ground ends.
  const g=new T.TubeGeometry(curve,turns*18,gauge/2,6,false)
  // Generate the wire at working scale before normalising the height.
  const p=g.attributes.position
  for(let i=0;i<p.count;i++){
    const t=Math.floor(i/7)/(turns*18)
    const centre=(t-.5)*(1-gauge/18)
    p.setY(i,centre+(p.getY(i)-centre)/18)
  }
  return g
}

function sheave(r){
  const points=[[.24,-.4],[r+.16,-.4],[r+.16,-.17],[r-wire,-.1],
    [r-wire,.1],[r+.16,.17],[r+.16,.4],[.24,.4],[.24,-.4]]
  const g=new T.LatheGeometry(points.map(p=>new T.Vector2(...p)),40)
  const colors=[]
  for(let i=0;i<g.attributes.position.count;i++){
    const dark=Math.floor(i/points.length)%40<3
    colors.push(...(dark?[.32,.18,.09]:[1,1,1]))
  }
  g.setAttribute('color',new T.Float32BufferAttribute(colors,3))
  return g
}

const bladeRoutes=[-366,-310].map((x,i)=>path('blade.'+(i?'J':'I'),[[x,293,86],[x,282,86],[x,282,75.7]],1.35))

export function buildRig({root,cube,round,sleeve,steel,iron,rim,brass,copper}){
  const sets=[],obj=new T.Object3D()
  const yAxis=new T.Vector3(0,1,0)
  function set(name,geo,mat,count,profile={}){
    const b=new T.InstancedMesh(geo,mat,count)
    b.name='Control '+name
    b.frustumCulled=false
    b.userData.rig={...profile,links:[]}
    root.add(b)
    b.count=0
    sets.push(b)
    return (point,scale=[1,1,1],rotation=null,link=null)=>{
      obj.position.fromArray(point)
      obj.scale.fromArray(scale)
      if(geo===round)obj.scale.x=obj.scale.z=profile.r
      if(rotation)obj.quaternion.copy(rotation)
      else obj.quaternion.identity()
      obj.updateMatrix()
      b.userData.rig.links[b.count]=link
      b.setMatrixAt(b.count++,obj.matrix)
    }
  }
  const metal=rim.clone()
  metal.vertexColors=true
  const bearings=new Map()
  const cord=set('runs',round,copper,120,{r:wire})
  const pin=set('axles',round,steel,70,{r:.24})
  const standard=set('standards',cube,iron,90)
  const frame=set('gantry',cube,iron,160)
  const slide=set('slides',cube,brass,40)
  const cap=set('adjusters',sleeve(.17,1.43,1),brass,40,{bore:.17,r:1.43})
  const stop=set('spring seats',sleeve(.13,1.4,1),copper,24,{r:1.4,bore:.13})
  const load=set('tension springs',coil(1.1,spring.takeup.turns,spring.takeup.gauge),steel,10,{r:1.22,bore:.97})
  const ret=set('return springs',coil(.72,spring.follower.turns,spring.follower.gauge),copper,10,{r:.82})
  const driver=set('main spindle',round,steel,1,{r:1.3})
  const pack=set('shaft sleeves',sleeve(1.32,3,1),brass,2,{r:3,bore:1.32})
  const plate=set('pack faces',sleeve(1.32,5.5,1.2),copper,2,{r:5.5,bore:1.32})
  const lip=set('clutch faces',sleeve(1.3,5.5,.9),rim,2,{r:5.5,bore:1.3})
  const neck=set('clutch neck',sleeve(1.3,3.2,1.2),steel,1,{r:3.2,bore:1.3})
  const buffer=set('buffer springs',coil(1.08,8,.22),steel,4,{r:1.2,bore:.96})
  const shoulder=set('buffer seats',sleeve(.71,1.43,.6),brass,8,{r:1.43,bore:.71})
  const head=set('plungers',round,brass,4,{r:.7})
  const branches=set('interposers',cube,copper,4)
  const boxes=(put,x,y,z,w,h,d)=>put([x,y,z],[w,h,d])
  function run(route,start,end){
    for(const [j,span] of route.runs.entries()){
      const a=span.start,b=span.end
      const first=j===0?start:0,last=j===route.turns.length?end:0
      const length=span.length-first+last
      const centre=a.map((x,i)=>(x+b[i]+(first+last)*span.dir[i])/2)
      const q=new T.Quaternion().setFromUnitVectors(yAxis,new T.Vector3(...span.dir))
      cord(centre,[1,length,1],q,{route:route.id,span:j})
    }
    for(const turn of route.turns){
      const {u,v,r,centre,id}=turn
      if(!bearings.has(r))bearings.set(r,{
        drum:set('sheaves',sheave(r),metal,70,{r:r+.16,bore:.24}),
        arc:set('wraps',new T.TorusGeometry(r,wire,8,20,Math.PI/2),copper,70,{arc:true})
      })
      const {drum,arc}=bearings.get(r)
      const a=new T.Vector3(...u),b=new T.Vector3(...v)
      const n=new T.Vector3().crossVectors(a,b)
      const basis=new T.Matrix4().makeBasis(b.negate(),a,n)
      const q=new T.Quaternion().setFromRotationMatrix(basis)
      arc(centre,undefined,q,turn)
      q.multiply(new T.Quaternion().setFromAxisAngle(new T.Vector3(1,0,0),Math.PI/2))
      const journal=q.clone()
      q.multiply(new T.Quaternion().setFromAxisAngle(yAxis,start/r))
      drum(centre,undefined,q,turn)
      const long=route.turns.length>1&&(turn===route.turns[0]||turn===route.turns[1])
      const mast=long&&Math.abs(n.x)===1
      const at=centre.slice()
      const extension=id.startsWith('blade.')&&route.turns.length===1?1:0
      if(mast)at[0]+=.7
      const sign=id==='blade.J.0'?-1:1
      at[0]+=sign*extension/2
      pin(at,[1,mast?2.6:1.25+extension,1],journal,turn)
      if(!mast){
        // Cantilever bearing hangers are carried by a common overhead
        // frame. Route the cheeks outside both flanges.
        const a=Math.abs(n.x),b=Math.abs(n.y),c=Math.abs(n.z)
        const x=at[0]+sign*(a+extension/2),z=at[2]+(id==='lock.6'?-c:c)
        const bottom=at[1]+(b?.625:-.5)
        boxes(frame,x,(bottom+363)/2,z,.75,363-bottom,.75)
        boxes(frame,x,363.5,(z+194)/2,1,1,194-z+1)
      }
    }
  }
  return (s,t,hide)=>{
    for(const o of sets){o.count=0;o.visible=!hide}
    if(hide)return
    const cam=t.bank?.cam??t.selector?.cam
    const power=cam?.drive
    const dy=power?.fork??0
    const rot=a=>new T.Quaternion().setFromAxisAngle(yAxis,a)
    const spin=rot((power?.phase??t.phi)*Math.PI/180)
    const fixed=rot(0)
    driver([24,135.5,125],[1,271,1],spin)
    pack([24,37.7,125],[1,75.4,1],t.selector?spin:fixed)
    pack([24,177.3,125],[1,187.4,1],t.bank?spin:fixed)
    plate([24,76,125],undefined,t.selector?spin:fixed)
    plate([24,83,125],undefined,t.bank?spin:fixed)
    neck([24,forkY+dy,125],undefined,spin)
    for(const sign of [-1,1]){
      lip([24,forkY+dy+sign*1.05,125],undefined,spin)
      boxes(slide,19,forkY+dy,125+sign*4.3,12,1.2,1)
    }
    boxes(slide,12,forkY+dy,125,2,1.2,10)
    boxes(slide,6.5,forkY+dy,125,9,1.2,2)
    boxes(slide,1,42+dy,125,2,76.2,2)
    for(const z of [123.5,126.5])boxes(standard,1,9,z,4,18,1)
    boxes(standard,49,146,167,2,292,44)
    boxes(frame,-158,365,194,494,2,3)
    for(const x of [-402,86]){
      boxes(frame,x,182,144,3,364,3)
      boxes(frame,x,363,169,3,2,50)
    }
    boxes(standard,49,270,136.75,2,4,16.5)
    for(const [i,route] of routes.entries()){
      const rise=cam?.[route.id]??0
      const line=cam?.lines[route.id]
      const y=route.runs[0].start[1],z=route.runs[2].start[2]
      const l=line?.follower??spring.follower.installed
      const h=line?.takeup??spring.takeup.installed
      const tip=route.id==='index'||route.id==='draw'||route.id==='bail'?0:rise
      run(route,rise,tip)
      ret([44,y+rise+l/2,125],[1,l,1])
      boxes(standard,45.5,y+17.4,125,5,.8,2.1)
      boxes(standard,44,y+16.8,125,2,.4,2)
      cap([46,258,z])
      cap([46,259,z])
      cap([46,260,z])
      boxes(standard,47.715,259,z,.57,2,2)
      load([46,260.5+h/2,z],[1,h,1])
      stop([46,261+h,z],[1,1,1])
    }
    // The plunger of I also moves the shuttle in a turn which needs no pack.
    const sel=power?.slide||(s.plungers?.I?shuttleThrow.I*plunge(t.phi)/stroke:0)
    for(const z of [73,85]){
      boxes(frame,-345,314,z,13,1,1)
      boxes(frame,-345,338.75,z,1,48.5,1)
      boxes(frame,-345,363.5,(z+194)/2,1,1,195-z)
    }
    boxes(slide,-345+sel,313,80,4,1,20)
    for(const [j,z] of [68,86].entries()){
      const press=cam?.[j?'blade':'seat']??0
      // A fork around each pin couples the shuttle horizontally, allowing
      // the two press bars their unequal independent vertical strokes.
      boxes(slide,-345+sel,307-press,z+3.3,1.2,1,.8)
      for(const side of [-1,1])boxes(slide,-345+sel+.95*side,307.5,z+3.3,.7,10,.8)
      boxes(slide,-336,310.5-press,z,70,1,1.8)
      boxes(slide,-336+sel,307-press,z+2.25,55,1,1.3)
      for(const [i,port] of ['I','J'].entries()){
        const x=-364+56*i-2*j,shift=-shuttleThrow[port]
        const selected=s.from===port||t.phi<36&&t.bank?.probe.port===port
        const drop=(selected?t.sourcePlate:s.axis===port?t.targetPlate??t.clutch:0)*.3
        const depth=selected?12.5-(t.drive?.tip??12.5):0
        const dist=j?depth:drop
        branches([x+shift+sel,307-press,z+.4],[1.4,6,2.4])
        const bottom=j?293:297
        const base=j?294.5:298.5,top=303.4-dist
        shoulder([x,base,z])
        shoulder([x,top,z])
        buffer([x,(base+top)/2,z],[1,top-base-.6,1])
        boxes(frame,x,base,z+2.465,1,.55,2.07)
        boxes(frame,x+(j?-1:1),base,z+4,3,.55,1)
        boxes(frame,x+(j?-2:2),base+(363-base)/2,z+4,1,363-base,1)
        boxes(frame,x+(j?-2:2),363.5,(z+4+194)/2,1,1,194-z-3)
        head([x,(bottom+304)/2-dist,z],[1,304-bottom,1])
        if(j)run(bladeRoutes[i],dist,depth)
      }
    }
    for(const o of sets)o.instanceMatrix.needsUpdate=true
  }
}
