import {BufferGeometry,Float32BufferAttribute,Mesh,BoxGeometry,CylinderGeometry} from 'three'
import {buildRig} from './rigging.js'
import {cams} from '../core/selector-drive.js'

// [CONCEIVED] Annular face cams. Positive rotation about Y brings the
// next cut to a fixed knife edge on the +X meridian.
function face(cam){
  const v=[],indices=[]
  for(let i=0;i<=720;i++){
    const a=i*Math.PI/360
    for(const [r,y] of [[3,-2],[19,-2],[19,cam.heights[i]],[3,cam.heights[i]]])
      v.push(r*Math.cos(a),y,r*Math.sin(a))
    if(i)for(let j=0;j<4;j++){
      const k=4*(i-1),a=k+j,b=k+(j+1)%4
      indices.push(a,b,a+4,b,b+4,a+4)
    }
  }
  const g=new BufferGeometry()
  g.setAttribute('position',new Float32BufferAttribute(v,3))
  g.setIndex(indices)
  g.computeVertexNormals()
  return g
}
function knife(){
  const g=new BoxGeometry(1,3.4,.1)
  const p=g.attributes.position
  for(let i=0;i<p.count;i++)if(p.getY(i)<0)p.setZ(i,0)
  g.computeVertexNormals()
  return g
}

export function buildControl(options){
  const {root,instances,cube,brass,iron,steel,rim,copper}=options
  const rig=buildRig(options)
  const parts=[]
  function item(name,g,mat,x,y,z){
    const o=new Mesh(g,mat)
    o.name='Control '+name
    o.position.set(x,y,z)
    root.add(o)
    parts.push(o)
    return o
  }
  const sets=[]
  function boxes(name,mat,n){
    const put=instances(cube,mat,n,'Control '+name)
    parts.push(put.batch)
    sets.push(put.batch)
    return (x,y,z,w,h,d)=>put(put.batch.count++,x,y,z,0,w,h,d)
  }
  const arms=boxes('arms',rim,20)
  const posts=boxes('frame',iron,65)
  const bearings=boxes('guides',brass,64)
  const faces=cams.map(cam=>item('cam '+cam.id,face(cam),cam.shift?copper:brass,24,cam.y,125))
  const tips=cams.map(cam=>item('knife '+cam.id,knife(),steel,41,cam.y,125))
  const pulley=item('drum',new CylinderGeometry(2,2,2,32),brass,-306,296.5,-36)
  return (s,t,hide)=>{
    rig(s,t,hide)
    for(const o of parts)o.visible=!hide
    if(hide)return
    for(const o of sets)o.count=0
    const shift=t.selector,bank=t.bank,p=bank?.probe
    const cam=shift?.cam??bank?.cam??{}
    const angle=(cam.drive?.phase??0)*Math.PI/180
    posts(49,136,125,2,272,7)
    posts(24,273,125,54,2,8)
    posts(24,271.5,125,8,1,8)
    for(const [i,c] of cams.entries()){
      const y=c.y+(cam[c.id]??0)
      faces[i].rotation.y=(c.shift?shift:bank)?angle:0
      tips[i].position.y=y+1.7
      arms(44,y+3.9,125,7,1,1)
      for(const sign of [-1,1])bearings(46.75,c.y+c.throwMm/2+3.7,125+sign*.9,2.5,c.throwMm+2.6,.8)
    }
    const seat=shift?.clutch??0,bolt=shift?.withdrawn??0
    // Thrust shoe contacts the face outside the rotating central hub.
    arms(-26.5,151.35,78.25-seat,10,.8,.5)
    arms(1+bolt,142,76.5,1.2,1.4,2)
    const clamp=p?.clamp??0
    arms(-26,139,66.5+.25*clamp,1,264,.5)
    pulley.rotation.y=t.drive?.angle??0
  }
}
