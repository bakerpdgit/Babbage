// [CONCEIVED] The printer stands before the right-hand end of the Store
// racks, which carry the types. One carriage holds the platen, the paper and
// an inked cloth. It slides back onto the types and winds the paper on as it
// returns. Coordinates in mm, installed machine, carriage drawn back.
import * as T from 'three'
import {press,platenRadius as R,blankSheet,over,types,order} from '../core/printer.js'
import {travel} from '../core/card-drive.js'
import {pitch} from '../core/contact.js'
import {height,signRow} from '../core/transmission.js'
import {extrude,round} from './address.js'
import {layout,at as shaft} from './card-drive.js'
import {kit} from './kit.js'

const pi=Math.PI
export const face=-89.5                     // the types, and the anvil behind the racks
const film=.12,ink=.27                      // paper and cloth off the platen
export const platen={x:360,z:face+.3+R+press.travel}
export const near=platen.z-R,far=platen.z+R // where the web comes on and goes off
export const web={low:5.9,high:270.5}
const mid=(web.low+web.high)/2,tall=web.high-web.low
export const rolls={
  paperRoll:{x:392,z:near+8,r:8},paperSpool:{x:430,z:far-4,r:4},
  clothRoll:{x:411,z:near-.15+3.6,r:3.6},clothSpool:{x:338,z:near-.15+3.6,r:3.6}
}
export const ways={x:[321.5,445],y:[3,272]}
const half=pi/press.teeth,inner=6.4,outer=9
// Radius of the ratchet, `a` measured in the direction in which it turns
// from the face of a tooth.
export const spiral=a=>{const q=((a%(2*half))+2*half)%(2*half);return outer-(outer-inner)*q/(2*half)}
// The pawl in plan, from its edge. It touches a tooth with the edge alone,
// for its lower face falls away faster than a tooth leans.
export const beak=[[0,0],[1.8,.76],[15,.76],[15,2.2],[1.2,2.2],[0,.4]]
const inside=(x,z)=>x>.01&&z<2.19&&z>(x<1.8?x*.76/1.8:.76)+.01&&x>(z>.4?1.2*(z-.4)/1.8:0)+.01
// How far the wheel, turned by `turn` lines from rest, holds out a pawl whose
// edge stands at `z` from the axis. The detent is the same pawl half a turn on.
export function pushed(turn,z){
  const near=[]
  for(let k=-140;k<=140;k++){const a=k*pi/280,r=spiral(a-half-turn*2*half);near.push([r*Math.cos(a)-press.edge,-r*Math.sin(a)-z])}
  let out=0
  while(out<3&&near.some(([x,q])=>inside(x-out,q)))out+=.04
  return out
}
const reach=press.edge*Math.tan(half)       // of the edge from the axis, at rest

// A picture on the paper lasts for twenty lines, of which thirteen can be seen.
const span=20*press.line,dots=5
function paint(){
  const canvas=document.createElement('canvas')
  canvas.width=span*dots;canvas.height=Math.round(tall*dots)
  const ctx=canvas.getContext('2d',{willReadFrequently:true}),map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace;map.wrapS=T.RepeatWrapping;map.anisotropy=8
  let last
  return {map,show(lines,at){
    const key=at+'|'+lines.slice(-14).join('|')
    if(key===last)return
    last=key
    ctx.fillStyle='#f3e6c4';ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.fillStyle='#2a1d12';ctx.textAlign='center';ctx.textBaseline='middle'
    ctx.font='bold '+6.4*dots+'px Georgia'
    for(let k=Math.max(0,at-13);k<lines.length;k++)Array.from(lines[k]??'').forEach((c,i)=>{
      if(c===' ')return
      const row=order[i],y=row==='point'?210:height(row)
      ctx.save()
      ctx.translate(((-k*press.line%span+span)%span)*dots,(web.high-y)*dots)
      ctx.rotate(pi/2)
      ctx.fillText(c==='#'?'▓':c==='-'?'−':c,0,0)
      if(!(k%20))ctx.fillText(c==='#'?'▓':c==='-'?'−':c,0,-span*dots)
      ctx.restore()
    })
    map.needsUpdate=true
  }}
}
// Types are cut in reverse. One sheet of twelve pictures serves them all.
const cells=['0','1','2','3','4','5','6','7','8','9','−','']
function dies(){
  const canvas=document.createElement('canvas'),n=40
  canvas.width=n*cells.length;canvas.height=n
  const ctx=canvas.getContext('2d')
  ctx.fillStyle='#8d9a9c';ctx.fillRect(0,0,canvas.width,n)
  ctx.fillStyle='#12181a';ctx.textAlign='center';ctx.textBaseline='middle';ctx.font='bold 36px Georgia'
  cells.forEach((c,i)=>{ctx.save();ctx.translate((i+.5)*n,n/2);ctx.scale(-1,1);ctx.rotate(pi/2);ctx.fillText(c,0,0);ctx.restore()})
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  return map
}
function typeRow(row){
  const all=Object.entries(types(row)).filter(([,c])=>c!==' '),pos=[],uv=[],index=[]
  for(const [d,c] of all){
    const g=new T.BoxGeometry(5.2,6.2,.8),cell=cells.indexOf(c==='-'?'−':c),base=pos.length/3
    const p=g.attributes.position,q=g.attributes.uv
    for(let i=0;i<p.count;i++){
      pos.push(p.getX(i)-d*pitch,p.getY(i),p.getZ(i))
      const front=i>=16&&i<20,k=front?cell:11
      uv.push((k+(front?q.getX(i):.5))/cells.length,front?q.getY(i):.5)
    }
    for(const i of g.index.array)index.push(base+i)
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index);g.computeVertexNormals()
  return g
}
// A web is a path in plan, drawn over its full height. `s` is measured along
// it from the types. The sheet closes round a back face without a picture.
function band(points,s0,thick){
  const pos=[],uv=[],index=[],n=points.length
  const inward=points.map((p,i)=>{
    const [ax,az]=points[Math.max(0,i-1)],[bx,bz]=points[Math.min(n-1,i+1)],d=Math.hypot(bx-ax,bz-az)
    return [p[0]-thick*(bz-az)/d*-1,p[1]-thick*(bx-ax)/d]
  })
  for(const [list,back] of [[points,false],[inward,true]]){
    let s=s0
    const base=pos.length/3
    list.forEach(([x,z],i)=>{
      if(i)s+=Math.hypot(points[i][0]-points[i-1][0],points[i][1]-points[i-1][1])
      for(const [y,v] of [[web.low,0],[web.high,back?0:1]]){pos.push(x,y,z);uv.push(s/span,v)}
      if(!i)return
      const [a,b,c,d]=[2*i-2,2*i-1,2*i,2*i+1].map(k=>base+k)
      index.push(...back?[a,c,b,b,c,d]:[a,b,c,b,d,c])
    })
  }
  const m=2*n
  for(let i=1;i<n;i++)for(const k of [0,1]){
    const [a,b]=[2*i-2+k,2*i+k],q=[a,b,m+a,b,m+b,m+a]
    index.push(...k?q.reverse():q)
  }
  for(const i of [0,n-1]){const [a,b]=[2*i,2*i+1],q=[a,m+a,b,b,m+a,m+b];index.push(...i?q.reverse():q)}
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pos,3));g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  g.setIndex(index);g.computeVertexNormals()
  return g
}
// Round belt over two pulleys which turn the same way.
function cord(a,ra,b,rb,y){
  const dx=b.x-a.x,dz=b.z-a.z,d=Math.hypot(dx,dz),mid=Math.atan2(dz,dx),lean=Math.acos((ra-rb)/d),points=[]
  for(let i=0;i<=16;i++){const q=mid+lean+(2*pi-2*lean)*i/16;points.push(new T.Vector3(a.x+ra*Math.cos(q),y,a.z+ra*Math.sin(q)))}
  for(let i=0;i<=16;i++){const q=mid-lean+2*lean*i/16;points.push(new T.Vector3(b.x+rb*Math.cos(q),y,b.z+rb*Math.sin(q)))}
  const loop=new T.CurvePath()
  points.forEach((p,i)=>loop.add(new T.LineCurve3(p,points[(i+1)%points.length])))
  loop.getPointAt=t=>{const u=t*points.length,i=Math.floor(u)%points.length;return points[i].clone().lerp(points[(i+1)%points.length],u%1)}
  return new T.TubeGeometry(loop,points.length,.3,6,true)
}
const flat=(points,depth,holes)=>extrude(points.map(([x,z])=>[x,-z]),depth,holes).rotateX(-pi/2)
const hole=(x,z,r)=>round(x,-z,r)

export function buildPrinter(m){
  const {brass,steel,rim,copper,iron,amber}=m
  const K=kit('Printer',m),{root,parts,piece,block,rod,collar,spring,line}=K
  root.userData.installed=true
  const fix=(...a)=>block('fixed',...a)

  // The types. Each bar is screwed to the front of its rack.
  const sheet=paint(),cut=new T.MeshStandardMaterial({map:dies(),metalness:.4,roughness:.45})
  const rows=Array.from({length:signRow+1},(_,i)=>{
    const y=height(i),body='type.'+i
    return [block(body,'Type bar '+i,i===signRow?copper:brass,platen.x-4.5*pitch,y,face-1.4,62.6,7,1.2),piece(body,'Types '+i,typeRow(i),cut,platen.x,y,face-.4)]
  })
  // The anvil takes the thrust on the tips of the rack teeth.
  block('anvil','Anvil',iron,platen.x,146.25,-100.52,12,280.5,5)
  block('point','Point stalk',steel,platen.x,210,-94.3,1.6,1.6,7.4);block('point','Point',rim,platen.x-1.6,210,face-.4,1.4,1.4,.8)
  block('point','Point foot',steel,platen.x-.9,210,face-1.2,2.8,1.6,.8)

  // Frame: two posts, a beam and four ways.
  const [left,right]=ways.x,beamZ=-46
  for(const x of ways.x){
    fix('Printer post '+x,iron,x,139,beamZ,4,278,4);fix('Printer foot '+x,brass,x,1,beamZ,8,2,10)
    for(const y of ways.y)rod('fixed','Way '+x+' '+y,steel,x,y,-69,.9,46,2)
    fix('Way hanger '+x,iron,x,278.6,-93.6,3,15.8,3.2);fix('Way block '+x,iron,x,2.1,-90,3,4.2,2.4)
  }
  fix('Printer beam',iron,(left+right)/2,276.5,beamZ,right-left-4,3,4)

  // The carriage and everything it carries.
  const C=new T.Group();C.name='Paper carriage';root.add(C)
  const ride=o=>{C.add(o);return o},axes={platen,...rolls}
  const outline=[[323.5,-83],[443,-83],[443,-57],[323.5,-57]]
  for(const [n,y] of [['top',273.5],['bottom',3]])
    ride(piece('carriage','Carriage plate '+n,flat(outline,2,Object.values(axes).map(a=>hole(a.x,a.z,1.02))),iron,0,y,0))
  for(const x of [left+3.5,right-3.5])ride(block('carriage','Carriage post '+x,iron,x,138.25,-66,3,268.5,4))
  for(const x of ways.x)for(const y of ways.y)ride(collar('carriage','Carriage bush '+x+' '+y,brass,x,y,-66,2,.92,5,2))
  const back=ways.x.map((x,i)=>ways.y.map(y=>spring('spring.'+i+'.'+y,'Carriage spring '+x+' '+y,x,y,0,2,1.4)))
  // Shafts turn in the two plates.
  function turning(body,name,{x,z},top){
    const g=new T.Group();g.position.set(x,0,z);C.add(g)
    const add=o=>{g.add(o);return o}
    add(rod(body,name+' shaft',steel,0,(top+1.4)/2,0,1,top-1.4))
    return {g,add}
  }
  const P=turning('platen','Platen',platen,283.4)
  // Cut finely, because the impression depends on how round it is.
  P.add(piece('platen','Platen',extrude(Array.from({length:90},(_,i)=>[R*Math.cos(i*pi/45),R*Math.sin(i*pi/45)]),tall,[round(0,0,1)]).rotateX(-pi/2),rim,0,mid,0))
  P.add(collar('platen','Platen pulley paper',brass,0,279.6,0,7,1,1.4,1));P.add(collar('platen','Platen pulley cloth',brass,0,282.2,0,7,1,1.4,1))
  const cog=Array.from({length:press.teeth*6+1},(_,i)=>i).flatMap(i=>{
    const a=i*2*half/6,q=(r,b)=>[r*Math.cos(b+half),r*Math.sin(b+half)]
    return i%6?[q(spiral(a),a)]:i===press.teeth*6?[]:[q(inner,a),q(outer,a)]
  })
  P.add(piece('ratchet','Paper ratchet',extrude(cog,2,[round(0,0,1)]).rotateX(-pi/2),copper,0,276.5,0))
  const spin=[[P,1]]
  for(const [id,kind,n] of [['paperRoll','roll','paper'],['paperSpool','spool','paper'],['clothRoll','roll','cloth'],['clothSpool','spool','cloth']]){
    const a=rolls[id],body=kind+'.'+n,name=(n==='paper'?'Paper ':'Cloth ')+kind,level=n==='paper'?279.6:282.2,s=turning(body,name,a,kind==='spool'?level+1:276)
    s.add(collar(body,name,n==='cloth'?m.cloth??iron:kind==='roll'?m.paper??rim:brass,0,mid,0,a.r-.02,1,tall,1))
    if(kind==='spool')s.add(collar(body,name+' pulley',brass,0,level,0,n==='paper'?2.4:2.2,1,1.4,1))
    else s.add(collar(body,name+' brake',copper,0,275.2,0,2.4,1,1.2,1))
    spin.push([s,R/a.r])
  }
  ride(piece('cord.paper','Paper cord',cord(platen,7.3,rolls.paperSpool,2.7,279.6),amber,0,0,0))
  ride(piece('cord.cloth','Cloth cord',cord(platen,7.3,rolls.clothSpool,2.5,282.2),amber,0,0,0))
  // Paper from its roll, round the platen and along the front to its spool.
  const r=R+film,wrap=Array.from({length:25},(_,i)=>{const a=pi/2+i*pi/24;return [platen.x+r*Math.cos(a),platen.z-r*Math.sin(a)]})
  const paper=new T.MeshStandardMaterial({map:sheet.map,roughness:.85,side:T.DoubleSide})
  const dark=new T.MeshStandardMaterial({color:0x201b26,roughness:.95,side:T.DoubleSide})
  ride(piece('paper','Paper',band([[rolls.paperRoll.x,near-film],...wrap,[rolls.paperSpool.x,far+film]],platen.x-rolls.paperRoll.x,.1),paper,0,0,0))
  ride(piece('cloth','Inked cloth',band([[rolls.clothRoll.x,near-ink],[rolls.clothSpool.x,near-ink]],0,.1),dark,0,0,0))

  // Two pawls lie along X, one on the frame and one on the carriage.
  const E=press.edge,z0=platen.z-reach,body=1.48 // the middle of its thickness
  const claw=(id,name,k)=>piece(id,name,flat(beak.map(([x,z])=>[platen.x+k*(E+x),z0+k*z]),1.6),amber,0,276.5,0)
  const pawl=[claw('pawl','Paper pawl',1),block('pawl','Pawl shoulder',brass,platen.x+13.5,276.5,z0+body,1.4,2.8,2.8)]
  fix('Pawl arm',iron,platen.x+20.4,276.7,(beamZ-2+z0+body+1.2)/2,2.4,2.6,beamZ-2-(z0+body+1.2))
  for(const s of [-1,1])fix('Pawl cheek '+s,iron,platen.x+18.2,276.5+s*1.3,z0+body,2.4,.7,4.4)
  const push=spring('pawlSpring','Pawl spring',platen.x,276.5,z0+body,0,1.36)
  const stop=[claw('detent','Paper detent',-1),block('detent','Detent shoulder',brass,platen.x-13.5,276.5,z0-body,1.4,2.8,2.8)].map(ride)
  for(const s of [-1,1])ride(block('carriage','Detent cheek '+s,iron,platen.x-18.2,276.5+s*1.3,z0-body,2.4,.7,4.4))
  ride(block('carriage','Detent post',iron,platen.x-18.2,276.4,z0-body-2.9,2.4,4.8,1.4))
  const latch=spring('detentSpring','Detent spring',platen.x,276.5,z0-body,0,1.36);ride(parts.get('Detent spring'))

  // The line from the camshaft draws the carriage back onto the types.
  const px=right-3.5,py=146,mouth=-80
  ride(block('carriage','Carriage lug',brass,px,py,-68.6,2.4,3,1.2))
  const core=rod('line','Carriage core',rim,px,py,0,.25,1,2)
  collar('fixed','Carriage ferrule',brass,px,py,mouth,1.2,.45,2,2)
  fix('Ferrule post printer',iron,right+3.5,135.4,mouth,2.4,270.8,2.4);fix('Ferrule arm printer',iron,(px+1.1+right+2.3)/2,py,mouth,right+2.3-px-1.1,1.6,1.6)
  const {x,b}=layout.prPress,y=shaft.pivot-b
  line('fixed','Sheath print',[[x,y,89.26],[x,y,98],[557,y,98],[557,y,-20],[450.6,y,-20],[450.6,y,-86],[450.6,py,-86],[px,py,-86],[px,py,mouth-1]],.45,3)

  return {root,parts,carriage:C,update(machine,t,displacement){
    const f=t.printer,state=f?.state??machine.printer??blankSheet(),u=f?.near??0,wind=f?.paper??0
    rows.forEach((list,i)=>{for(const o of list)o.position.x=(o.userData.home??=o.position.x)+displacement(i)})
    C.position.z=-u
    const lug=-69.2-u
    core.scale.y=lug-mouth-1;core.position.z=(lug+mouth+1)/2
    for(const two of back)for(const go of two)go(-88.8,-68.5-u)
    // The wheel stands still while the carriage goes, and turns as it returns.
    const turn=f?.wound??0
    for(const [s,ratio] of spin)s.g.rotation.y=(turn+state.turns)*2*half*ratio
    const out=pushed(turn,u-reach),hold=pushed(turn,reach)
    for(const o of pawl)o.position.x=(o.userData.home??=o.position.x)+out
    push(platen.x+14.2+out,platen.x+17)
    for(const o of stop)o.position.x=(o.userData.home??=o.position.x)-hold
    latch(platen.x-17,platen.x-14.2-hold)
    const lines=f?.struck?Object.assign(state.lines.slice(),{[state.at]:over(state.lines[state.at],f.struck)}):state.lines
    sheet.show(lines,state.at)
    sheet.map.offset.x=-(state.at+wind)*press.line/span
  }}
}
