// [CONCEIVED] Retained slides, drop fences and the two
// takeoffs for ordinary and conditional moves. All dimensions in mm.
import {lanes,fitted} from '../core/decoder.js'
import {rowY,rows,spare} from '../core/barrel.js'
import {tracks} from '../core/barrel-drive.js'

export function buildDecoder({block,rod},{brass,copper,iron,rim,steel,amber}){
  const box=(...args)=>block('decoder',...args)
  const pin=(...args)=>rod('decoder',...args,2)
  const tray=[],slides=[],fences=[]
  function part(list,name,metal,x,y,z,w,h,d){
    const o=box(name,metal,x,y,z,w,h,d)
    list.push({o,y,z})
    return o
  }
  for(let i=0;i<rows;i++){
    const y=rowY(i),list=[]
    slides.push(list)
    if(i===spare)continue
    const metal=i<5?copper:brass
    part(list,'Anvil '+i,steel,138,y,115,1,1,9)
    part(list,'Code slide '+i,metal,153.5,y,120,32,1,1)
  }
  for(const x of [138.5,169]){
    for(let i=0;i<=16;i++)
      part(tray,'Land '+x+' '+i,iron,x,i?rowY(i)-3:32.25,121.25,1,i?5:2.5,4)
    part(tray,'Retaining post '+x,steel,x,80,123.75,1,96,1)
  }
  // The common lifting bail supports each matching fence at its lug.
  // A blocked tooth leaves its lug above the bail.
  const bails=[],clamp=box('Retainer',copper,137,79,121.25,1,92,4)
  for(let j=0;j<3;j++){
    const y=34+j*30
    part(tray,'Gate guide '+j,iron,154,y+17,125,31,2,1)
    const bar=box('Bail '+j,brass,154,y+10,126.5,31,1,2)
    bails.push(bar)
  }
  const spine=box('Bail back',steel,139.25,74,128,.5,62,1)
  for(const y of [42,112]){
    part(tray,'Runner '+y,brass,170.75,y,125,2.5,2,9)
    for(const k of [-1,1])box('Runner stop '+y+' '+k,iron,171,y+k*2,125,2,2,10)
  }
  for(let j=0;j<3;j++)for(const {id,x,teeth,bank} of fitted[j].map(id=>lanes[id])){
    const list=[],bottom=rowY(j*5),n=j+'.'+id
    const spine=part(list,'Fence '+n,steel,x,bottom+17,124,.7,24.6,1)
    part(list,'Lug '+n,steel,x,bottom+11,126,.7,1,3)
    for(let i=0;i<5;i++)if(5*j+i!==spare){
      // Adjacent fields can drop independently at the same address.
      const h=bottom+6*i,z=120+teeth[i],tx=x+(j%2?.2:-.2)
      part(list,'Tooth '+n+'.'+i,brass,tx,h+2.65,z,.36,4.3,.7)
      part(list,'Crook '+n+'.'+i,copper,tx,h+5.1,(z+123.5)/2,.36,.6,123.5-z)
    }
    if(!j){
      const z=bank?130.5:116.5
      part(list,'Shank '+id,steel,x,35.35,124,.7,6.7,1)
      part(list,'Toe '+id,bank?copper:brass,x,31.75,(124+z)/2,.7,.5,Math.abs(z-124)+1)
      part(list,'Dog '+id,brass,x,30,z,.7,3,1)
    }
    fences.push({list,spine,j,id})
  }
  const banks=[0,1].map(k=>{
    const z=k?137:116.5,high=k?334:323,name=k?'late':'early'
    const rail=box('Selector rail '+name,brass,155.65,26,k?134:119,32.3,1,8)
    const draw=box('Bank rod '+name,steel,171.4,158,z,.8,263,.8)
    const pivot=pin('Bank pivot '+name,brass,181.4,290,z-2,.6,4)
    const input=pin('Bank input '+name,copper,171.4,290,z-2,.5,4)
    const output=pin('Bank output '+name,copper,161.4,290,z-2,.5,4)
    const levers=[-1,1].map(sign=>box('Rocker '+name+' '+sign,brass,170.4,290,z-3,20,1,2))
    box('Rocker bearing '+name,iron,182.4,290,z+.5,3,2,1)
    const link=box('Rocker neck '+name,brass,180.3,290,z-1.5,1,3,1)
    const transfer=box('Bank lift '+name,steel,161.4,0,z,.8,high-291,.8)
    const beam=box('Bank beam '+name,copper,96.9,high,z,130,1,1)
    const lids=[]
    for(const [id,x] of tracks){
      const a=x+(k?3:-3)
      // A tee on the spacer runs lengthwise between the lips.
      const floor=high-3
      const post=box('Gate stem '+a,steel,a,0,0,.6,floor-316,1)
      const foot=box('Gate foot '+a,rim,a,0,0,1,1,1)
      const upper=box('Gate roof '+a,brass,a,0,0,1.4,1,z-98.5)
      const lower=[-1,1].map(sign=>box('Gate sill '+a+' '+sign,brass,a+sign*.5,0,0,.4,1,z-98.5))
      const jaw=box('Gate web '+a,iron,a,0,z,1.4,3,1)
      lids.push({post,foot,upper,lower,jaw,id})
    }
    return d=>{
      const travel=d.rails[k],t=Math.atan2(travel,20),c=Math.cos(t),s=Math.sin(t)
      draw.position.y=158-travel/2
      rail.position.y=26-travel/2
      input.position.y=290-travel/2
      output.position.y=290-travel
      link.rotation.z=t
      link.position.x=pivot.position.x-1.1*c
      link.position.y=pivot.position.y-1.1*s
      levers.forEach((o,i)=>{
        const sign=2*i-1
        o.rotation.z=t
        o.position.x=pivot.position.x-11*c-sign*s
        o.position.y=pivot.position.y-11*s+sign*c
      })
      transfer.position.y=(high+290)/2-travel
      beam.position.y=high-travel
      for(const {post,foot,upper,lower,jaw,id} of lids){
        const h=high-3-travel
        post.position.y=(h+316-travel)/2
        post.position.z=101+d.yokes[id]
        foot.position.y=h+.5
        foot.position.z=post.position.z
        for(const o of [upper,...lower])o.position.z=(98+z-.5)/2
        upper.position.y=h+1.5
        for(const o of lower)o.position.y=h-.5
        jaw.position.y=h+1
      }
    }
  })
  box('Rocker mounting',iron,173.7,290,55,21.4,2,2)
  box('Rocker bracket',iron,184.4,290,82,2,2,52)
  box('Rocker post',iron,184.4,290,123,1,2,30)
  return f=>{
    const {back,slides:values,depth,drops}=f.register
    clamp.position.x=137-f.register.open
    clamp.position.z=121.25+back
    spine.position.y=74-depth
    spine.position.z=128+back
    bails.forEach((o,i)=>{
      o.position.y=44+30*i-depth
      o.position.z=126.5+back
    })
    for(const {o,z} of tray)o.position.z=z+back
    slides.forEach((list,i)=>{
      for(const {o,z} of list)o.position.z=z+back+values[i]
    })
    for(const {list,spine,j,id} of fences){
      const match=id===drops[j]
      spine.material=match?amber:steel
      for(const {o,y,z} of list){
        o.position.z=z+back
        o.position.y=y-(match?depth:0)
      }
    }
    for(const move of banks)move(f.drive)
  }
}
