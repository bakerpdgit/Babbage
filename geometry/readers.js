import * as T from 'three'
import {buildPress,punchedSheet,readerSupports} from './variable.js'
import {punchOperation} from '../core/operation.js'
import {punchVariable} from '../core/variable.js'
import { engraving } from './carriage.js'
import { readout } from '../core/machine.js'

const pi=Math.PI, quarter=pi/2
const mod=(i,n)=>(i%n+n)%n

// [CONCEIVED] Reusable letterpress surfaces on perforated stock.
function sheet(width,height){
  const canvas=document.createElement('canvas')
  canvas.width=width
  canvas.height=height
  const ctx=canvas.getContext('2d')
  const map=new T.CanvasTexture(canvas)
  map.colorSpace=T.SRGBColorSpace
  map.anisotropy=8
  const material=new T.MeshStandardMaterial({map,alphaTest:.5,roughness:.78,side:T.DoubleSide})
  let last
  return {material,print(key,draw){
    if(key===last)return
    last=key
    ctx.fillStyle='#f2dfb3'
    ctx.fillRect(0,0,width,height)
    ctx.strokeStyle='#a57c4b'
    ctx.lineWidth=3
    ctx.strokeRect(10,10,width-20,height-20)
    ctx.textAlign='center'
    ctx.textBaseline='middle'
    ctx.fillStyle='#332516'
    draw(ctx)
    map.needsUpdate=true
  }}
}

export function buildReaders(){
  const root=new T.Group()
  const metal=color=>new T.MeshStandardMaterial({color,metalness:.73,roughness:.31})
  const gold=metal(0xe6b560),brass=metal(0xbb8740),bronze=metal(0x90572d)
  const iron=metal(0x243435),steel=metal(0x98a8ab),red=metal(0xbd5126)
  const cube=new T.BoxGeometry(),rod=new T.CylinderGeometry(1,1,1,32)
  const pin=new T.CylinderGeometry(1,1,1,10),plane=new T.PlaneGeometry()
  function place(parent,o,x,y,z){
    parent.add(o)
    o.position.set(x,y,z)
    return o
  }
  const group=(parent,x,y,z)=>place(parent,new T.Group(),x,y,z)
  // Batch repeated machining details in the local frame of each moving body.
  const batches=new Map(),matrix=new T.Object3D()
  function part(p,geometry,mat,x,y,z,w,h,d,rx=0,ry=0,rz=0){
    if(!batches.has(p))batches.set(p,new Map())
    const local=batches.get(p),key=geometry.id+'-'+mat.id
    if(!local.has(key))local.set(key,{geometry,mat,poses:[]})
    matrix.position.set(x,y,z)
    matrix.scale.set(w,h,d)
    matrix.rotation.set(rx,ry,rz)
    matrix.updateMatrix()
    local.get(key).poses.push(matrix.matrix.clone())
  }
  const box=(p,m,...args)=>part(p,cube,m,...args)
  const cyl=(p,m,x,y,z,r,h,rz=0)=>part(p,rod,m,x,y,z,r,h,r,0,0,rz)
  function label(p,text,x,y,z,w,h){
    const o=place(p,new T.Mesh(plane,engraving(text,768,144)),x,y,z)
    o.scale.set(w,h,1)
  }

  // [HISTORICAL] A stud barrel operates a bank of levers.
  // [CONCEIVED] 25 detents, one per operation, with a coded selector comb.
  const base=group(root,-115,0,-8),barrel=group(base,0,0,0)
  const step=2*pi/25,contact=.84
  for(const [y,r,h,m] of [[4,46,8,iron],[9,44,2,gold],[13,39,6,bronze],
      [20,13,14,steel],[94,34,136,brass],[177,10,23,steel],[190,8,4,gold],[194,5,4,bronze]])
    cyl(y===94?barrel:base,m,0,y,0,r,h)
  for(const y of [21,167]){
    cyl(barrel,iron,0,y,0,37,7)
    for(const dy of [-4,4])cyl(barrel,gold,0,y+dy,0,38,1.8)
    cyl(barrel,bronze,0,y+5,0,35,1)
  }
  for(const x of [-44,44]){
    cyl(base,brass,x,92,0,3,184)
    for(const y of [6,15,172,184])cyl(base,gold,x,y,0,5,5)
  }
  box(base,iron,0,179,0,98,7,14)
  box(base,brass,0,183,0,98,1,14)
  label(base,'CONTROL   BARREL',0,179,7.1,70,7)
  const comb=group(base,0,0,0)
  comb.rotation.y=contact
  cyl(comb,steel,0,88,54,2,176)
  for(const y of [6,171])box(comb,iron,0,y,50,9,6,15)
  const levers=[]
  for(let row=0;row<16;row++){
    const y=34+8*row
    cyl(barrel,bronze,0,y-4,0,34.25,.65)
    const arm=group(comb,0,y,54)
    box(arm,brass,0,0,-9,3,2.6,18)
    box(arm,steel,0,0,-18.8,3,3,2.4)
    box(arm,bronze,-9,0,0,18,2.6,3)
    cyl(arm,gold,0,0,0,3,4)
    cyl(arm,red,-18,0,0,1.9,4)
    levers.push(arm)
  }
  const studs=new T.InstancedMesh(pin,gold,25*16)
  barrel.add(studs)
  let coding=[]
  function setStuds(cards){
    const words=cards.map(c=>1<<'+-*/'.indexOf(c.op)|c.a.id<<4|c.b.id<<9|
      Number(c.a.restore)<<14|Number(c.b.restore)<<15)
    if(words.every((word,i)=>word===coding[i]))return
    coding=words
    studs.count=0
    words.forEach((word,i)=>{
      const a=contact+(i+1)*step
      for(let j=0;j<16;j++)if(word&(1<<j)){
        matrix.rotation.set(quarter,a,0,'YXZ')
        matrix.position.set(36*Math.sin(a),34+j*8,36*Math.cos(a))
        matrix.scale.set(1.9,5,1.9)
        matrix.updateMatrix()
        studs.setMatrixAt(studs.count++,matrix.matrix)
      }
    })
    studs.instanceMatrix.needsUpdate=true
    studs.computeBoundingSphere()
  }

  // [HISTORICAL] Separate operation, variable and number card trains.
  // [CONCEIVED] Eight visible links over two equal square prisms. The
  // straight runs translate with the corners so link pitch stays at 34.
  const decks=[]
  const presses=[]
  for(const [i,name] of ['OPERATION','VARIABLE','NUMBER'].entries()){
    const frame=group(root,-32+i*70,0,-10)
    const drums=[66,134].map(y=>{
      const drum=group(frame,0,y,0)
      if(y===134){
        presses[i]=buildPress(frame,drum,{gold,steel,brass,iron,bronze,red},name.toLowerCase())
        return drum
      }
      box(drum,iron,0,0,0,48,33,33)
      cyl(drum,steel,0,0,0,3,68,quarter)
      return drum
    })
    presses[i].mounts=readerSupports(frame,drums[0],{iron,bronze,brass,gold})
    for(const x of [-31,31]){
      box(frame,brass,x,81,4.7,2,162,.6)
      for(const y of [5,15,162,173])cyl(frame,gold,x,y,0,4,6)
    }
    box(frame,iron,0,166,0,66,12,9)
    label(frame,name,0,166,4.6,58,10)
    const links=Array.from({length:8},()=>{
      const link=group(frame,0,0,0),paper=sheet(540,320)
      const card=place(link,new T.Mesh(plane,paper.material),0,0,.4)
      card.position.z=.33
      for(const x of [-26,26]){
        box(link,bronze,x,0,0,1.7,31.3,.66)
        cyl(link,gold,x,17,0,1.35,4,quarter)
      }
      return {link,paper,card}
    })
    Object.assign(presses[i],{frame,links,drums})
    decks.push((position,print)=>{
      const whole=Math.floor(position),a=(position-whole)*quarter
      for(const drum of drums)drum.rotation.x=a
      const y=17*(Math.cos(a)-Math.sin(a)),z=17*(Math.cos(a)+Math.sin(a))
      const points=[[134+y,z],[100+y,z],[66+y,z],[66-z,y],
        [66-y,-z],[100-y,-z],[134-y,-z],[134+z,-y]]
      points.forEach(([u,v],j)=>{
        const [b,c]=points[(j+1)%8]
        const n=whole-(j>4?j-8:j)
        const {link,paper,card}=links[mod(n,8)]
        link.position.set(0,(u+b)/2,(v+c)/2)
        link.rotation.x=Math.atan2(v-c,u-b)
        print(paper,n,card)
      })
    })
  }

  // [CONCEIVED] Flag driven by the latched zero test and a sloping
  // proof sheet showing the four result columns at machine precision.
  box(root,iron,163,40,-10,8,80,12)
  cyl(root,brass,163,6,-10,11,12)
  part(root,rod,gold,163,77,0,7,18,7,quarter)
  const flag=group(root,163,77,10)
  box(flag,brass,0,22,0,4,48,3)
  box(flag,red,0,46,0,15,12,5)
  label(flag,'0',0,46,2.6,10,10)
  box(root,iron,163,54,0,35,12,9)
  label(root,'RUN-UP',163,54,4.6,34,10)
  const desk=group(root,38,31,53)
  desk.rotation.x=-.76
  box(desk,iron,0,0,0,132,68,7)
  for(const x of [-63,63]){
    box(desk,brass,x,0,4,4,68,2)
    box(root,iron,38+x,24,40,6,48,10)
  }
  for(const y of [-32,32]){
    cyl(desk,bronze,0,y,5,3,140,quarter)
    for(const x of [-65,65])cyl(desk,gold,x,y,5,4,6,quarter)
  }
  const tape=sheet(1200,600)
  place(desk,new T.Mesh(plane,tape.material),0,0,3.6).scale.set(120,60,1)
  for(const [parent,local] of batches)for(const {geometry,mat,poses} of local.values()){
    const mesh=new T.InstancedMesh(geometry,mat,poses.length)
    poses.forEach((pose,i)=>mesh.setMatrixAt(i,pose))
    parent.add(mesh)
  }
  batches.clear()

  const [operation,variable,number]=presses
  return {root,operation,variable,number,update(m,view){
    const {cards}=m.config
    setStuds(cards)
    const active=m.card?.number??0
    const indexing=m.stroke.kind==='index'
    const prior=indexing?(m.trace.at(-1)?.number??0):active
    const t=m.view
    const position=t.reader?.position??prior+(active-prior)*t.index
    variable.update(t.reader,view)
    operation.update(t.operation,view,m.operation)
    barrel.rotation.y=-position*step
    const word=coding[mod(Math.round(position)-1,25)]
    levers.forEach((arm,i)=>{
      const stud=(word & (1<<i))!==0
      arm.rotation.y=-((1-t.comb)*.88+t.comb*(stud ? .56 : 0))
    })
    // Keep the entire flag arc outboard of the number chain.
    flag.rotation.z=m.runUp?0:-.55
    for(let i=0;i<2;i++)decks[i](position,(paper,n,mesh)=>{
      const template=cards[mod(n-1,25)]
      const c=template.number===active?m.card:template
      const selected=c.number===active
      // Looking down the selector would otherwise show the preceding
      // sheet directly behind the keys with a contradictory operator.
      mesh.visible=i!==0||view!=='keys'||selected
      const station=i===0?m.stroke.operation:m.stroke.reader
      const held=i===0?m.operation:m.variable
      const strip=n===station?.number?station:n===held?.number?held:null
      const holes=strip?.holes??(i===0?punchOperation(c):punchVariable(c))
      punchedSheet(mesh,paper,holes,c.number,selected,i===0?'operation':'variable')
      mesh.position.x=strip?.offset??0
    })
    const p=m.stroke.numberPress
    number.update(t.number,view)
    decks[2](t.number?.position??m.numbers.length,(paper,n,mesh)=>{
      const active=p?.number===n
      const holes=active?p.holes:m.numbers[mod(n-1,m.numbers.length)]
      mesh.visible=view!=='numberStops'||active
      punchedSheet(mesh,paper,holes,n,active,'number')
      mesh.position.x=active?p.offset:0
    })
    const values=[21,22,23,24].map(i=>readout(m.axes['V'+i]))
    tape.print(values.join('|'),ctx=>{
      ctx.font='bold 64px Georgia'
      ctx.fillText('B E R N O U L L I    •    N O T E   G',600,79)
      ctx.fillRect(50,130,1100,4)
      ctx.font='bold 76px monospace'
      values.forEach((value,i)=>{
        ctx.fillText('V'+(21+i),150,202+i*104)
        ctx.fillText(value.padStart(18),693,202+i*104,860)
      })
    })
  }}
}
