// [CONCEIVED] Rear collar plungers, retained slides, zero comb and
// withdrawable stops at the first and seventeenth crossbars.
import {snail} from './comparator.js'
import {stopDrive} from '../core/outputs.js'
import {probes,stops,trip,retained} from '../core/finish.js'
import {height} from '../core/transmission.js'
import {tooth} from '../core/contact.js'

export function buildFinish({instances,cube,iron,brass,rim,steel,copper,amber}){
  const batches=[]
  function part(name,material,n,geometry=cube){
    const put=instances(geometry,material,n,'Finish '+name)
    batches.push(put.batch)
    return (x,y,z,w=1,h=1,d=1,angle=0,on=false)=>{
      const i=put.batch.count++
      put(i,x,y,z,angle,w,h,d)
      if(material===copper){
        put.batch.setColorAt(i,on?amber.color:material.color)
        put.batch.instanceColor.needsUpdate=true
      }
    }
  }
  const cam=part('collars',brass,3,snail())
  const feeler=part('probes',rim,4),lug=part('heels',brass,4)
  const latch=part('slides',copper,4),clamp=part('clamps',steel,4)
  const guide=part('guides',iron,50),support=part('standards',iron,16)
  const blade=part('zero fingers',rim,16),flag=part('flags',copper,16)
  const cheeks=part('cheeks',brass,32)
  const bolt=part('stops',copper,2)
  return (s,t,signs,values,visible)=>{
    for(const b of batches){b.visible=visible;b.count=0}
    if(!visible)return
    const f=t.test
    const signsHeld=retained(s,t.phi,true),roundHeld=retained(s,t.phi,false)
    for(const [i,{id,x,row}] of probes.entries()){
      const y=height(row)+11.5,px=x+(id==='Q'?-2:2)
      // P already has the same collar for the magnitude comparator.
      if(id!=='P')cam(x,y,54,1,1,1,(i<2?signs[id]:values.Q[0])*tooth)
      const live=i<2?s.kind==='signs':s.reading?.which===id
      const k=i<2?i:0
      const slide=live?f:i<2?signsHeld:s.rounding?.which===id?roundHeld:null
      const dz=live?f.tips[k]:0,held=slide?.slides[k]??0
      feeler(px,y,33.1+dz,.5,.5,15)
      lug(px,y+.65,26.1+dz,.5,.8,1)
      latch(px,y+.65,27.6+held,.7,.8,2,0,held>trip)
      clamp(px,y+1.55-.25*(slide?.lock??0),29,.7,.5,5)
      for(const side of [-1,1]){
        guide(px+.6*side,y+.65,29,.5,2.5,8)
        guide(px,y+side*.5,33.5,.7,.5,1)
      }
      guide(px,y+2.15,29,2,.5,8)
      if(i<2){
        support(px,(y+2.4+285)/2,29,2,285-y-2.4,2)
        support(px,285.75,38,2,1.5,20)
      }else{
        const foot=i===2?-222:px
        support(foot,(y-1.6)/2,29,2,y-1.6,2)
        support((foot+px)/2,y-1.1,29,px-foot+2,1,2)
      }
    }
    // A pusher on each level meets the existing transfer pin only at zero.
    support(-270,135,64.5,1.5,270,1)
    for(let i=0;i<16;i++){
      const y=height(i)+12.8
      const dx=s.kind==='zero'?f.tips[i]:0
      blade(-276+dx,y,63.75,22,.5,.5)
      flag(-286.5+dx,y+.55,63.75,1,.6,.5,0,dx>12.675)
      for(const side of [-1,1])cheeks(-270,y+.5*side,63.5,1.5,.5,1)
    }
    for(const [i,key] of ['round','minus'].entries()){
      const lift=stopDrive(s,t.phi,!!i).travel/3
      const x=stops[key]+.75,y=height(i*16)
      bolt(x,y-5+3*lift,-60,1.5,6,1.5,0,lift===1)
      for(const side of [-1,1])guide(x+side*1.25,y-(i?5.5:5),-60,1,i?5:4,2)
      if(!i){
        for(const side of [-1,1])support(x+side*1.25,1.5,-60,1,3,2)
      }else{
        support(-230,128,-60,2,256,2)
        support((x-230)/2,257,-60,-230-x+3.5,2,2)
      }
    }
  }
}
