// [CONCEIVED] One sheathed line runs from the pin of every command rail to the
// camshaft of the Mill which obeys it. The pin pushes the wire, the wire pushes
// a plunger, and a spring at the far end sends both home when the fence lifts.
// Coordinates in mm, installed machine.
import {commandRails as rails} from '../core/command.js'
import {extrude,across,along,round} from './address.js'

// Where each line ends. The reader shaft carries the clutch bank as well.
export const ends={
  rear:[null,'zero','guardQ','guardP','signs'],
  decade:['shift','up','top','down','pick'],
  reader:['Q','subtract','width','divisor','second','test','J','P','count','compare','I','write','operand']
}
const mouth=35.5,front={reader:187,decade:68,rear:4}
// Each group of six pins has a level of its own. Within a level the lines turn
// off in step, so that none crosses another on its way to the left.
const level=k=>20+3.5*Math.floor(k/6)
const lane=k=>({signs:219,guardQ:213,zero:211,guardP:205,Q:217,subtract:215,width:207,divisor:193})[rails[k]]??[203,201,199,197,195,193][k%6]
export function way(id,x,z){
  const k=rails.indexOf(id),y=level(k),start=[[x,mouth,z],[x,y,z]]
  const place=Object.keys(ends).find(e=>ends[e].includes(id)),i=ends[place].indexOf(id)
  if(place==='decade'){
    // The first line steps forward, past a post of the control gantry.
    const out=74+3*i,h=66.5+4*i,l=i?z:z+3.2
    return {place,to:[front.decade,h,l],points:[...start,...(i?[]:[[x,y,l]]),[out,y,l],[out,h,l],[front.decade,h,l]]}
  }
  const l=lane(k)
  if(place==='reader'){
    const at=-113.5-4.5*i
    return {place,to:[at,275,front.reader],points:[...start,[x,y,l],[at,y,l],[at,275,l],[at,275,front.reader]]}
  }
  const at=-176.5-4.5*i
  return {place,to:[at,300,front.rear],points:[...start,[x,y,l],[at,y,l],[at,350,l],[at,350,-5],[at,300,-5],[at,300,front.rear]]}
}
const axis={reader:2,decade:0,rear:2},sense={reader:-1,decade:-1,rear:1}

export function buildMillLines(K,m,pins){
  const {brass,steel,rim,copper,iron,amber}=m,{piece,block,rod,collar,spring,line}=K
  const fix=(id,...a)=>block('fixed',id,iron,...a)
  const lines=rails.map((id,k)=>{
    const {x,z}=pins[k],{place,to,points}=way(id,x,z),a=axis[place],s=sense[place],B='command.plunger.'+id
    line('fixed','Mill line '+id,points,.4,4,k%2?copper:steel)
    collar('fixed','Mill ferrule in '+id,brass,x,mouth+1,z,.75,.3,2,1)
    const along=d=>to.map((v,i)=>i===a?v+s*d:v),part=(o,d)=>[o,to[a]+s*d]
    collar('fixed','Mill ferrule out '+id,brass,...along(1),.75,.3,2,a)
    const wire=rod('command.pin.'+id,'Mill wire '+id,steel,x,0,z,.15,1)
    const o=[part(rod(B,'Mill feeler '+id,steel,...along(2.25),.15,4.3,a),2.25),part(rod(B,'Mill button '+id,brass,...along(4.7),.8,.6,a),4.7),
      part(rod(B,'Mill plunger '+id,rim,...along(10),.22,10,a),10),part(block(B,'Mill key '+id,amber,...along(15.3),.9,.9,.9),15.3)]
    return {id,place,to,wire,o,a,s,push:spring('command.return.'+id,'Mill spring '+id,...to,a,.5)}
  })
  // Two bored plates carry the plungers of each place.
  for(const place of Object.keys(ends)){
    const own=lines.filter(l=>l.place===place),a=axis[place],s=sense[place]
    for(const d of [2.5,12.5]){
      const at=front[place]+s*d,name='Mill plate '+place+' '+d
      if(a===0)piece('fixed',name,across([[-154,62.5],[-154,82.5],[-145,82.5],[-145,84.5],[-137.5,84.5],[-137.5,80.5],[-143,80.5],[-143,62.5]],1,own.map(({to})=>round(-to[2],to[1],.3))),iron,at,0,0)
      else{
        const [lo,hi]=place==='reader'?[272.5,279.5]:[293,302.5],x=own.map(l=>l.to[0]),[from,till]=[Math.min(...x)-2,Math.max(...x)+2]
        piece('fixed',name,extrude([[from,lo],[from,hi],[till,hi],[till,lo]],1,own.map(({to})=>round(to[0],to[1],.3))),iron,0,0,at)
      }
    }
  }
  fix('Mill roof reader',-142.75,279.5,179.5,62.5,1,12)
  fix('Mill sill rear',-185.5,293.5,11.5,22,1,10)
  for(const y of [63,82])fix('Mill arm decade '+y,57.75,y,148.5,15.5,1,11)
  piece('fixed','Command block 38',along([[122.8,-157.6],[122.8,-133.4],[136.2,-133.4],[136.2,-157.6]],1,pins.map(({x,z})=>round(x,-z,.3))),iron,0,38,0)
  return down=>lines.forEach(({wire,o,a,s,to,push},k)=>{
    const p=down[k],top=42-p
    wire.scale.y=top-mouth;wire.position.y=(top+mouth)/2
    for(const [q,home] of o)q.position.setComponent(a,home+s*p)
    const near=to[a]+s*(5+p),far=to[a]+s*12
    push(Math.min(near,far),Math.max(near,far))
  })
}
