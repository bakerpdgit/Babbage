// Shared fittings for the control mechanisms: cut discs, slotted levers,
// springs and sheathed lines. Every solid carries its body in
// userData.group, so an audit knows which solids move as one.
import * as T from 'three'
import {hardware} from './heads.js'
import {sheath} from './train.js'

const pi=Math.PI
function helix(turns=8,r=1,wire=.13){
  const path=new T.CatmullRomCurve3(Array.from({length:turns*8+1},(_,i)=>
    new T.Vector3(r*Math.cos(i*pi/4),i/(turns*8),r*Math.sin(i*pi/4))))
  const g=new T.TubeGeometry(path,turns*8,wire,5)
  g.computeBoundingBox()
  const {min,max}=g.boundingBox
  g.translate(0,-min.y,0).scale(1,1/(max.y-min.y),1).computeBoundingBox()
  return g
}
// A disc in the plane across the shaft. Local +Z runs along the shaft and
// the follower stands at local -Y, as in geometry/heads.js.
export function cutDisc(disc,id,bore=1.5,depth=1.8){
  const shape=new T.Shape(),hole=new T.Path()
  for(let k=0;k<720;k+=2){
    const a=-k*pi/360-pi/2,r=disc.profile(id,k)
    shape[k?'lineTo':'moveTo'](r*Math.cos(a),r*Math.sin(a))
  }
  shape.closePath()
  hole.absarc(0,0,bore,0,2*pi,true)
  shape.holes.push(hole)
  return new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:12}).translate(0,0,-depth/2)
}
// One solid made from several shapes, each given with its place.
export function weld(shapes){
  const out={position:[],normal:[],uv:[]}
  for(const [shape,x=0,y=0,z=0] of shapes){
    const g=(shape.index?shape.toNonIndexed():shape.clone()).translate(x,y,z)
    for(const [k,list] of Object.entries(out))for(const v of g.attributes[k].array)list.push(v)
  }
  const g=new T.BufferGeometry()
  for(const [k,list] of Object.entries(out))g.setAttribute(k,new T.Float32BufferAttribute(list,k==='uv'?2:3))
  g.userData.welded=true
  return g
}
export function kit(name,m){
  const h=hardware(name),coil=helix(),plain=new T.BoxGeometry()
  // A body which turns about a pivot parallel to X.
  function swing(body,x,y,z){
    const g=new T.Group()
    g.position.set(x,y,z);h.root.add(g)
    const add=o=>{g.add(o);return o}
    return {g,
      block:(id,mat,...a)=>add(h.block(body,id,mat,...a)),
      rod:(id,mat,...a)=>add(h.rod(body,id,mat,...a)),
      collar:(id,mat,...a)=>add(h.collar(body,id,mat,...a)),
      // Two lips and an end cap embrace a pin of radius r. `along` runs
      // from the pivot in Y or Z; `only` leaves out one lip.
      slot(id,mat,x,axis,from,to,{r=.6,wide=1.2,only}={}){
        const mid=(from+to)/2,len=Math.abs(to-from),off=r+.35
        for(const k of [-1,1])if(only!==-k){
          const [y,z]=axis===2?[k*off,mid]:[mid,k*off]
          this.block(id+' lip '+k,mat,x,y,z,wide,axis===2?.6:len,axis===2?len:.6)
        }
        const end=to+Math.sign(to-from)*.3
        if(!only)this.block(id+' cap',mat,x,...(axis===2?[0,end]:[end,0]),wide,axis===2?2*off+.6:.6,axis===2?.6:2*off+.6)
      }}
  }
  // Coil from a to b along an axis.
  function spring(body,id,x,y,z,axis=1,r=1){
    const o=h.piece(body,id,coil,m.steel,x,y,z)
    if(axis===2)o.rotation.x=pi/2
    if(axis===0)o.rotation.z=-pi/2
    o.scale.set(r,1,r)
    o.userData.returnSpring=axis
    return (a,b)=>{o.position.setComponent(axis,a);o.scale.y=b-a}
  }
  function line(body,id,points,r=.45,turn=4,mat=m.steel){
    const o=h.piece(body,id,sheath(points,r,turn),mat,0,0,0)
    o.userData.points=points
    return o
  }
  function camshaft(body,id,disc,law,mat,x,y,z,bore){
    const o=h.piece(body,id,cutDisc(disc,law,bore),mat,x,y,z)
    o.rotation.order='YXZ';o.rotation.y=pi/2
    return o
  }
  return {...h,swing,spring,line,camshaft,plain}
}
// Teeth on a wheel in the YZ plane, or a bar along Y. Coarse decorative
// tooth forms; the solver uses the pitch line.
export function toothed(r,teeth,depth,height=1.1,bore=1.5){
  const s=new T.Shape(),hole=new T.Path(),n=teeth*4
  for(let i=0;i<n;i++){
    const a=i*2*pi/n-pi/(2*teeth)-pi/n*0,q=i%4<2?r+height/2:r-height/2
    s[i?'lineTo':'moveTo'](q*Math.cos(a),q*Math.sin(a))
  }
  s.closePath()
  hole.absarc(0,0,bore,0,2*pi,true)
  s.holes.push(hole)
  return new T.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:10}).translate(0,0,-depth/2)
}
export function ratchet(r,teeth,depth,bore=1.5){
  const s=new T.Shape(),hole=new T.Path()
  for(let i=0;i<teeth;i++){
    const a=i*2*pi/teeth
    s[i?'lineTo':'moveTo'](r*Math.cos(a),r*Math.sin(a))
    for(let k=1;k<=6;k++){
      const b=a+k*2*pi/teeth/6,q=r*(1-.3*k/6)
      s.lineTo(q*Math.cos(b),q*Math.sin(b))
    }
  }
  s.closePath()
  hole.absarc(0,0,bore,0,2*pi,true)
  s.holes.push(hole)
  return new T.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:10}).translate(0,0,-depth/2)
}
