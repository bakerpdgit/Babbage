import {lanes} from '../core/decoder.js'
// [CONCEIVED] Separate working planes let the pickup pass over the
// fixed trunnion when the selected track is to be held.
export function buildLever({block,rod},{brass,copper,iron,steel,amber}){
  const box=(...args)=>block('fork',...args)
  const pin=(...args)=>rod('fork',...args,2)
  const x=157,y=359.5
  box('Bearing step',iron,158,354,55,2,8,5)
  box('Bearing block',brass,157.75,359.5,55,2.5,3,5)
  pin('Trunnion',steel,x,y,60.5,.5,6)
  const wrist=box('Wrist',copper,155,y,58.5,1.5,1.5,4)
  const input=pin('Input pin',steel,155,y,62,.45,3)
  // The index disc stands behind the left arm. The arm ends just beyond the
  // longest coded return, 15 mm out, so its tip stays clear of the rim.
  const left=-23,right=42,span=right-left,mid=(left+right)/2
  const lips=[[box('Walking beam',copper,x,y,64,span,3,1),mid,0]],ways=[],lift=[]
  for(const k of [-1,1]){
    lips.push([box('Short lip '+k,brass,x,y,62.75,4,.8,1.5),-3,k*.85])
    lips.push([box('Long lip '+k,brass,x,y,65.25,span,.9,1.5),mid,k*1.05])
    ways.push([box('Vertical way '+k,steel,x,361,66.75,1,64,1.5),k*1.1])
    lift.push([box('Lift way '+k,brass,x,y,68.25,62,1,1.5),k*1.1])
  }
  const stylus=pin('Pickup',steel,x,y,66.75,.6,4.5)
  const cap=pin('Pickup head',amber,x,y,69.5,1.4,1)
  const shoe=box('Travelling shoe',copper,x,394,66.75,4,2,1.5)
  const scale=box('Moving datum',brass,x,396,66.75,66,2,1.5)
  // Opposed blades from geometry/pitch-lock.js enter one of the two pitch
  // scales. The scales share a sliding centre web.
  const web=box('Scale web',brass,x,396,68.5,66,.5,2)
  // Each chuck is open between its cheeks for the two register blades.
  const cheeks=[[-.56,.88],[.575,.85]]
  cheeks.forEach(([dx,w],i)=>box('Fixed chuck '+i,iron,x+dx,398,68.75,w,1,1.5))
  const chuck=cheeks.map(([dx,w],i)=>[box('Moving chuck '+i,iron,x+dx,394,68.5,w,1,2),dx])
  const scales=[0,1].map(k=>{
    const stops=lanes.map(l=>l.stops[k]).sort((a,b)=>a-b)
    const z=68.35+.75*k,metal=k?copper:steel
    const blocks=[]
    for(const side of [-1,1]){
      for(let i=-1;i<stops.length;i++){
        const left=(stops[i]??(stops[0]-1))+.12
        const right=(stops[i+1]??(stops.at(-1)+1))-.12
        const dx=(left+right)/2
        const block=box('Scale '+k+' '+side+' '+i,metal,x+dx,396+side*.575,z,right-left,.65,.7)
        blocks.push({block,dx})
      }
    }
    return d=>{
      for(const {block,dx} of blocks)block.position.x=x+d.datum+dx
    }
  })
  box('Transom',iron,165,398,66.75,122,2,2.5)
  box('Case standard',iron,224,381.5,62.5,3,31,2.5)
  box('Case head',iron,224,398,63.5,3,2,4)
  box('Case return',iron,224,365,61,3,2,14)
  box('Case brace',iron,193,365,55,59,2,2)
  const bridge=box('Lift bridge',copper,127,y,70,2,4,2)
  const hanger=box('Lift hanger',brass,136.5,y,72,19,2,2)
  const arm=box('Lift arm',steel,147,y-22,72,2,46,2)
  const heel=box('Lift heel',brass,147,y-44,63.4,1.6,2,15.2)
  return d=>{
    const t=d.tilt,u=Math.sin(t),v=Math.cos(t)
    input.position.y=wrist.position.y=y-d.outputs.fork
    for(const [o,a,b] of lips){
      o.rotation.z=t
      o.position.x=x+a*v-b*u
      o.position.y=y+a*u+b*v
    }
    for(const [o,dx] of ways)o.position.x=x+d.pickup+dx
    for(const [o,dy] of lift)o.position.y=y+d.radius+dy
    shoe.position.x=stylus.position.x=cap.position.x=x+d.pickup
    scale.position.x=web.position.x=x+d.datum
    for(const [o,dx] of chuck)o.position.x=shoe.position.x+dx
    for(const move of scales)move(d)
    hanger.position.y=bridge.position.y=stylus.position.y=cap.position.y=y+d.radius
    arm.position.y=y+d.radius-22
    heel.position.y=y+d.radius-44
  }
}
