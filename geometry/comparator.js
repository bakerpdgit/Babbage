// [CONCEIVED] A radial snail on each upper collar bears against one
// straight plunger. Looking along +Z the aligned land is normal to it.
import {Shape,Path,ExtrudeGeometry} from 'three'
import {banks,land,comb} from '../core/comparator.js'
import {tooth} from '../core/contact.js'

export function snail(){
  const face=new Shape(),hole=new Path()
  for(let d=0;d<10;d++){
    const radius=land(d)/Math.cos(tooth/2)
    for(const edge of [-.5,.5]){
      const a=(d+edge)*tooth
      const x=-radius*Math.sin(a),y=-radius*Math.cos(a)
      if(!d&&edge<0)face.moveTo(x,y)
      else face.lineTo(x,y)
    }
  }
  face.closePath()
  hole.absarc(0,0,11,0,Math.PI*2,false)
  face.holes.push(hole)
  const g=new ExtrudeGeometry(face,{depth:.8,bevelEnabled:false,curveSegments:16})
    .translate(0,0,-.4).rotateX(-Math.PI/2)
  g.userData.journal={r:land(9)/Math.cos(tooth/2),bore:11}
  return g
}

export function buildComparator({instances,cube,round,sleeve,iron,brass,rim,copper,steel,amber}){
  const sets=[]
  function batch(name,material,n,geo=cube){
    const put=instances(geo,material,n,'Compare '+name)
    sets.push(put.batch)
    return (x,y,z,w=1,h=1,d=1,a=0,highlight=false)=>{
      const i=put.batch.count++
      put(i,x,y,z,a,w,h,d)
      if(name==='feelers'||name==='shoes'||name==='index'){
        put.batch.setColorAt(i,highlight?amber.color:material.color)
        put.batch.instanceColor.needsUpdate=true
      }
    }
  }
  const cam=batch('snails',copper,64,snail())
  const pins=batch('feelers',rim,64),guide=batch('guide',iron,180)
  const bail=batch('bails',brass,4),shoe=batch('shoes',brass,12)
  const shoulder=batch('bridge',brass,8),zero=batch('zero stop',copper,1)
  const pivot=batch('pivot',steel,1,round),pin=batch('pin',steel,1,round)
  const ring=batch('hub',brass,1,sleeve(.7,2,1))
  const fork=batch('slot',rim,3),beam=batch('pointer',rim,1)
  const clamp=batch('clamp',copper,1,sleeve(.7,2,.6))
  const scale=batch('scale',iron,1),tick=batch('graduations',rim,19)
  const flag=batch('index',copper,1)
  function update(s,t,values,hide,guard=false){
    for(const set of sets){set.count=0;set.visible=!hide}
    if(hide)return
    const b=t.beam,p=s.probe
    const left=b?.left??0,right=b?.right??0
    for(const [k,{x,z,offset,id}] of banks.entries()){
      const travel=k===1?right:left
      const y=b?.heights[k]??comb.home
      const tip=k===1?p?.b:p?.a
      const selected=tip?.bank===k
      // The two cheeks and the horizontal lands form a slotted guide.
      for(const sign of [-1,1]){
        guide(x+2+sign*.75,133,135.5,1,266,1)
        if(sign>0)guide(x+7.5,131.5,143,1,263,8)
        else guide(x+5.5,131.5,146,3,263,1)
      }
      for(let row=0;row<16;row++){
        const cy=21.5+16*row
        const active=selected&&tip.row===row
        const dz=active?Math.max(0,travel-comb.play):0
        const low=z+comb.rest
        if(!guard||id==='P'&&!offset&&row<=12)cam(x,cy,z,1,1,1,values[id][offset+row]*tooth)
        pins(x+2,cy,(low+139)/2-dz,.5,.5,139-low,0,active)
        for(const sign of [-1,1])guide(x+2,cy+sign*.5,135.5,.5,.5,1)
      }
      if(k===1)zero(x+2,comb.home,135.85,.5,1.2,1.7)
      // A cross-slide bears against the back of a constant-depth bail.
      // The three left slides share a yoke, with idle shoes in blank gaps.
      const hi=k===1?263:267
      bail(x+6,(hi+6)/2,144-travel,2,hi-6,2)
      shoe(x+2,y,140.3-travel,1,1.5,1.4,0,selected)
      shoe(x+4,y,142-travel,5.5,1.5,2,0,selected)
    }
    shoulder(-246,268,144-left,226,2,2)
    shoulder(-290,270,147-left,2,2,8)
    shoulder(-290,273.25,150-left,2,4.5,2)
    shoulder(-302,264,147-right,2,2,8)
    shoulder(-302,269.25,148.5-right,2,8.5,1)
    const z=150-left,angle=b?.angle??0
    pivot(-290,277.5,z,.7,4,.7)
    ring(-290,276,z,1,1,1,-angle)
    clamp(-290,277.8-(b?.clamp??0),z)
    pin(-302,273.75-3*(b?.pin??0),150-right,.6,6.5,.6)
    const c=Math.cos(angle),sn=Math.sin(angle)
    const lever=(put,x,d,w,depth)=>put(-290+x*c-d*sn,276,z+x*sn+d*c,w,1,depth,-angle)
    for(const side of [-1,1])lever(fork,-8.4,side,13.6,.8)
    lever(fork,-15.6,0,.8,2.8)
    lever(beam,17.5,0,31.4,1.4)
    // The graduated plate travels with the left reference.
    shoulder(-258,270,147-left,2,2,8)
    shoulder(-258,273,z,1.6,4,1.6)
    scale(-258,275.2,z,4,.4,10)
    for(let i=-9;i<=9;i++)tick(-256.8,275.45,z+.4*i,i===0?1.5:.8,.1,.12)
    flag(-290+comb.arm*c,276.7,z+comb.arm*sn,.5,.4,.25,-angle,b?.decision!=null)
  }
  return update
}
