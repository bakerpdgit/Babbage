import {lanes} from '../core/decoder.js'
// [CONCEIVED] Separate working planes let the pickup pass over the
// fixed trunnion when the selected track is to be held.
export function buildLever({block,rod},{brass,copper,iron,rim,steel,amber}){
  const box=(...args)=>block('fork',...args)
  const pin=(...args)=>rod('fork',...args,2)
  const x=157,y=359.5
  box('Bearing step',iron,158,354,55,2,8,5)
  box('Bearing block',brass,157.75,359.5,55,2.5,3,5)
  pin('Trunnion',steel,x,y,60.5,.5,6)
  const wrist=box('Wrist',copper,155,y,58.5,1.5,1.5,4)
  const input=pin('Input pin',steel,155,y,62,.45,3)
  const beam=box('Walking beam',copper,x,y,64,84,3,1)
  const lips=[],ways=[],lift=[]
  for(const k of [-1,1]){
    lips.push([box('Short lip '+k,brass,x,y,62.75,4,.8,1.5),-3,k*.85])
    lips.push([box('Long lip '+k,brass,x,y,65.25,84,.9,1.5),0,k*1.05])
    ways.push([box('Vertical way '+k,steel,x,361,66.75,1,64,1.5),k*1.1])
    lift.push([box('Lift way '+k,brass,x,y,68.25,62,1,1.5),k*1.1])
  }
  const stylus=pin('Pickup',steel,x,y,66.75,.6,4.5)
  const cap=pin('Pickup head',amber,x,y,69.5,1.4,1)
  const shoe=box('Travelling shoe',copper,x,394,66.75,4,2,1.5)
  const scale=box('Moving datum',brass,x,396,66.75,66,2,1.5)
  // A pair of opposed locking blades proves both references on one
  // of the two pitch scales. The scales share a sliding centre web.
  const web=box('Scale web',brass,x,396,68.5,66,.5,2)
  const fixed=box('Fixed chuck',iron,x,398,68.75,2,1,1.5)
  const chuck=box('Moving chuck',iron,x,394,68.5,2,1,2)
  const scales=[0,1].map(k=>{
    const stops=lanes.map(l=>l.stops[k]).sort((a,b)=>a-b)
    const z=68.35+.75*k,metal=k?copper:steel
    const blocks=[],pins=[]
    for(const side of [-1,1]){
      for(let i=-1;i<stops.length;i++){
        const left=(stops[i]??(stops[0]-1))+.12
        const right=(stops[i+1]??(stops.at(-1)+1))-.12
        const dx=(left+right)/2
        const block=box('Scale '+k+' '+side+' '+i,metal,x+dx,396+side*.575,z,right-left,.65,.7)
        blocks.push({block,dx})
      }
      pins.push({side,pin:box('Lock '+k+' '+side,rim,x,396,z,.24,1,.6)})
    }
    return d=>{
      for(const {block,dx} of blocks)block.position.x=x+d.datum+dx
      for(const {pin,side} of pins){
        const h=.5+(d.bank===k?d.lock*.6:0)
        pin.scale.y=h
        pin.position.y=396+side*(1.5-h/2)
        pin.position.x=side===1?fixed.position.x:chuck.position.x
      }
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
    beam.rotation.z=t
    for(const [o,a,b] of lips){
      o.rotation.z=t
      o.position.x=x+a*v-b*u
      o.position.y=y+a*u+b*v
    }
    for(const [o,dx] of ways)o.position.x=x+d.pickup+dx
    for(const [o,dy] of lift)o.position.y=y+d.radius+dy
    shoe.position.x=stylus.position.x=cap.position.x=x+d.pickup
    scale.position.x=web.position.x=x+d.datum
    chuck.position.x=shoe.position.x
    for(const move of scales)move(d)
    hanger.position.y=bridge.position.y=stylus.position.y=cap.position.y=y+d.radius
    arm.position.y=y+d.radius-22
    heel.position.y=y+d.radius-44
  }
}
