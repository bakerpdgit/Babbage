// [CONCEIVED] The lifting rail lowers the nineteen weighted slides.
import * as T from 'three'
import {lanes,numberGrid,shoulder} from '../core/number.js'

export function buildStops(group,{brass,steel,iron,red,gold}){
  const root=new T.Group(),parts=new Map(),cube=new T.BoxGeometry()
  group.add(root)
  function block(name,material,x,y,z,w,h,d){
    const o=new T.Mesh(cube,material)
    o.position.set(x,y,z)
    o.scale.set(w,h,d)
    o.name=name
    root.add(o)
    parts.set(name,o)
    return o
  }
  for(const side of [-1,1]){
    // The cheeks butt against the two fixed slideways on the press.
    block('Post '+side,iron,side*26.5,11,52,3,40,5.4)
    block('Guide '+side,brass,0,8.25,52.42+side*.6,50,2.5,.8)
  }
  const rail=block('Lift rail',red,0,29.7,53.6,50,.6,.8)
  const bars=lanes.map((x,i)=>{
    for(const side of [-1,1])block('Land '+i+' '+side,steel,x+.75+side*.5,8.25,52.42,.5,2.5,.4)
    const slide=block('Stop '+i,i<3?gold:steel,x+.75,18.35,52.42,.5,23.3,.4)
    const weight=block('Weight '+i,i===2?red:brass,x+.75,30.35,53.12,1.6,.7,1.8)
    // It lands on the rear guide when no head has caught the slide.
    const ledge=block('Shoulder '+i,steel,x+.75,10.1+shoulder(i),52.87,.5,1.2,.5)
    return {slide,weight,ledge}
  })
  function update(f,view){
    rail.position.y=29.7-(f?.rail??0)
    bars.forEach(({slide,weight,ledge},i)=>{
      const drop=f?.slides[i]??0
      slide.position.y=18.35-drop
      weight.position.y=30.35-drop
      ledge.position.y=10.1+shoulder(i)-drop
    })
    parts.get('Guide 1').visible=view!=='numberStops'
  }
  return {root,parts,update}
}

// Ink records the punched field, independently of the physical reading.
export function numberCaption(holes){
  const fields=lanes.map(()=>[])
  numberGrid.forEach(({lane,row},i)=>{if(holes[i])fields[lane]?.push(row)})
  // A nine and a minus have no hole.
  fields.forEach((a,i)=>{if(!a.length)a.push(i===2?5:9)})
  if(fields.some(a=>a.length>1))return 'Unreadable card'
  const digits=fields.flat().join('')
  return 'V'+Number(digits.slice(0,2))+'    '+(digits[2]==='5'?'−':'+')+
    digits.slice(3,6)+'.'+digits.slice(6)+(holes[182]?'  last':'')
}
export function fieldLines(ctx){
  ctx.font='bold 15px Georgia'
  ctx.fillStyle='#72451b'
  for(const [i,x] of lanes.entries()){
    ctx.fillText(i<2?'V':i===2?'±':i<6?['H','T','U'][i-3]:String(i-5),540*(.5+x/50.8),83)
    if([2,3,6].includes(i)){
      ctx.fillStyle=i===6?'#ae4725':'#bb9257'
      ctx.fillRect(540*(.5+(x-1.2)/50.8)-1,75,2,230)
      ctx.fillStyle='#72451b'
    }
  }
  for(let i=0;i<10;i++)ctx.fillText(String(i),520,320*(.5-(5-2*i)/30.8))
}
