import {drive as D,zeroPin} from '../core/transfer-drive.js'
import {height,signRow} from '../core/transmission.js'
import {tooth} from '../core/contact.js'
import {gearGeometry,rackGeometry,rackPreload} from './gears.js'

// [CONCEIVED] The selector rod moves a pair of forks in each thrust groove.
// A second comb slides radially to present the source's zero abutments.
export function buildTransferDrive({instances,sleeve,cube,round,iron,brass,rim,steel,copper}){
  const groups=[]
  function batch(name,material,n=340,geometry=cube){
    const put=instances(geometry,material,n,name)
    const group={put,count:0}
    groups.push(group)
    return (...args)=>put(group.count++,...args)
  }
  const neck=batch('Thrust necks',steel,372,sleeve(3.6,5,.95,'socket'))
  const cap=batch('Thrust lips',copper,372,sleeve(3.6,6,.4,'socket'))
  const pin=batch('Zero pins',copper,340,round)
  const tine=batch('Selector forks',rim,744)
  const bridge=batch('Fork backs',brass,372)
  const rod=batch('Selector rods',steel,22)
  const knob=batch('Selector heads',copper,22)
  const rail=batch('Catch rails',brass,20)
  const catchBlade=batch('Zero catches',copper)
  const guides=batch('Selector guides',iron,462)
  const draw=batch('Drawbars',steel,17)
  const spine=batch('Drawbar spine',iron,1)
  const pad=batch('Slip pads',copper,34)
  const cheeks=batch('Shoe cheeks',brass,34)
  const shoes=batch('Shoe seats',brass,17)
  const fences=batch('Home jaws',copper,2)
  const runners=batch('Jaw guides',iron,6)
  const actuator=batch('Reversing rack',brass,1,rackGeometry({teeth:25}))
  const bearing=batch('Drive supports',iron,12)
  const heel=batch('Rack heel',brass,1)
  const shaft=batch('Reversing shaft',steel,1,round)
  const key=batch('Drive key',copper,1)
  const gear=batch('Reversing pinion',rim,2,gearGeometry({depth:1.48,segments:16,bore:2.2}))
  let cut,row,drive
  function begin(frame,slice,place,displacement){
    cut=slice;row=place;drive=frame.drive
    for(const b of groups)b.count=0
    const dx=drive?.x??0
    const {axis,z}=D
    const limits=drive?.jaws??[axis-61.5,axis+61.5]
    const base=cut?height(row)-1.5:3,top=cut?height(row)+9:274
    for(const x of limits)fences(x,(base+top)/2,3,0,3,top-base,5)
    if(cut){
      // Include a section of the bottom guide at the cutting plane.
      runners(axis,base-1,3,0,135,2,9)
      for(const side of [-1,1])runners(axis,base+.6,3+side*3.5,0,135,1.2,2)
    }else{
      for(const y of [1.5,275.5]){
        runners(axis,y,3,0,135,3,9)
        for(const side of [-1,1])runners(axis,y===1.5?4:273,3+side*3.5,0,135,2,2)
      }
      // Support the jaw cap and the pinion journal outside the slides.
      for(const side of [-1,1])bearing(axis+side*66,138.5,3,0,3,271,5)
      bearing(-218,140,-45,0,6,280,6)
      bearing(-257.5,282,-45,0,97,4,6)
      bearing(axis,282,-37,0,8,4,10)
      // A stationary C guide bears on the uncut back of the top rack.
      bearing(-218,144,-19,0,6,288,6)
      bearing(-260,287,-19,0,88,2,4)
      bearing(axis,291,-20,0,8,6,3)
      for(const y of [288.75,293.25])bearing(axis,y,-22.5,0,8,1.5,2)
      shaft(axis,288.25,z-10,2,8.5,2)
      gear(axis,290.24,z-10,tooth/2+(drive?.angle??0)-rackPreload)
      gear(axis,291.76,z-10,tooth/2+(drive?.angle??0)+rackPreload)
      key(axis,294,z-10,drive?.angle??0,10,3,3)
      actuator(axis+dx,291,z,0)
      // The 25-tooth rack is 25π mm either side of its centre.
      heel((D.spine-1.5+axis-25*Math.PI)/2+dx,291,z+3.5,0,81.5-25*Math.PI,3,2)
    }
    const lo=cut?height(row)+4:13,hi=cut?height(row)+9:292.5
    spine(D.spine+dx,(lo+hi)/2,z,0,2.9,hi-lo,5)
    for(let i=0;i<=signRow;i++){
      if(cut&&row!==i)continue
      const x=axis+displacement(i),y=height(i)
      draw(axis+dx,y+6,z,0,157.1,3,4)
      shoes(x,y+2.75,z,0,10,2.5,7)
      for(const side of [-1,1]){
        pad(x,y+6+side*1.75,z,0,10,.5,4)
        cheeks(x,y+6,z+side*2.75,0,10,4,1.5)
      }
    }
  }
  function station(port,seat,source){
    const {x,z,bank}=port,e=-bank.side,drop=D.clutchGap*seat
    const tip=source&&drive?drive.tip:12.5
    const lo=cut?height(row)+1.5:7,hi=cut?height(row)+14:295
    rod(x,(lo+hi)/2-drop,z+e*14,0,1,hi-lo,1.6)
    const end=cut?hi:284
    const bottom=cut?lo:7.4
    if(port.id!=='P')rail(x-e*2,(bottom+end)/2,z+e*(tip+8.6),0,1.2,end-bottom,1.2)
    if(!cut){
      knob(x,296-drop,z+e*14,0,3,2,3)
      for(const y of [7.9,283]){
        // Open slots support each long rod without sharing its swept volume.
        for(const side of [-1,1])guides(x+side*1.6,y,z+e*13,0,1.6,1,4)
        guides(x,y,z+e*11.6,0,1.6,1,1.2)
        guides(x,y,z+e*15.7,0,4.8,1,1.4)
        for(const side of [-1,1])guides(x-e*2+side*1.1,y,z+e*19.2,0,1,1,5.6)
      }
      for(const [y,h] of [[6.7,1.4],[285,2]]){
        for(const side of [-1,1])guides(x+side*2.2,y,z+e*16,0,2.8,h,12)
        guides(x,y,z+e*11.5,0,1.6,h,3)
        guides(x,y,z+e*18.5,0,1.6,h,7)
      }
      guides(x,286.25,z+e*10.5,0,7.2,.5,1)
    }
    return tip
  }
  function wheel(port,y,seat,value,tip){
    const {x,z,bank}=port,e=-bank.side
    const lower=y+D.forkY-D.clutchGap*seat
    neck(x,lower+.475,z,value*tooth)
    cap(x,lower+1.15,z,value*tooth)
    for(const side of [-1,1])tine(x+side*5.55,lower+.475,z+e*6,0,.8,D.forkDepth,12)
    bridge(x,lower+.475,z+e*12.6,0,11.9,D.forkDepth,1.2)
    if(port.id==='P')return
    const p=zeroPin(value,bank.side)
    pin(x+p.x,y+12.8,z+p.z,0,D.pinRadius,1.4,D.pinRadius)
    catchBlade(x-e*(D.catchX+1),y+12.8,z+e*(tip+4),0,2,1,8)
  }
  return {begin,station,wheel,end(){
    for(const {put,count} of groups)put.batch.count=count
  }}
}
