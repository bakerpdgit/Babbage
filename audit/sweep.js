import {Bench,benchStops,crossing} from '../core/bench.js'
import {pitch} from '../core/kinematics.js'
import {candidates,gap,sceneAudit,tolerance} from './scene.js'

// Split reversals, cam dwells, all pitch stops and the half-pitch
// crossings at which a rollover follower can change direction. Include
// both sides of the snap actions and the quadrant extrema of the crank.
export function stations(step){
  if(!(step>0&&step<=5))throw RangeError('Use a step in (0,5] degrees')
  const stops=new Set([...benchStops,90,270,...Array.from({length:8},(_,i)=>22.5+45*i)])
  for(let j=1;j<18;j+=2)for(const back of [false,true])stops.add(crossing(j*pitch/2,back))
  const phases=new Set(stops)
  for(const p of stops)for(const offset of [-.0001,.0001])if(p+offset>0&&p+offset<360)phases.add(p+offset)
  for(let j=1;j<360/step;j++)phases.add(j*step)
  return [...phases].sort((a,b)=>a-b)
}

function save(s,h){
  h.x=s.x;h.y=s.y;h.z=s.z;h.a=s.a;h.b=s.b;h.c=s.c
  h.axis=s.axis;h.r=s.r;h.bore=s.bore
  h.spin=s.spin
}
// Coordinates of radial pins on the drums, pulleys and bell cranks
// are monotone between the quadrant/half-pitch boundaries above.
// For rotating non-round solids, bound the excursion of *each vertex*
// outside the chord by R Δθ²/8. Radii are conservative pivot-to-corner
// bounds in mm. The sector pivot only translates with the bail parked.
function spin(s,f){
  switch(s.body){
    case 'shaft':case 'camshaft':return f.angle
    case 'bail':return f.bail
    case 'liftElbow':case 'outputElbow':case 'inputElbow':
      return Math.asin(f.control.cams[s.body.slice(0,-5)].travel/8)
    case 'insertElbow':return Math.asin(f.control.cams.insert.travel/3)
  }
  if(s.body.startsWith('rocker.'))return Math.asin(f.rows[+s.body.at(-1)].warning/2)
  if(s.body.startsWith('sector.'))return f.bail
  return 0
}
function hull(s,h,u){
  const loX=Math.min(s.x-s.a,h.x-h.a),hiX=Math.max(s.x+s.a,h.x+h.a)
  const loY=Math.min(s.y-s.b,h.y-h.b),hiY=Math.max(s.y+s.b,h.y+h.b)
  const loZ=Math.min(s.z-s.c,h.z-h.c),hiZ=Math.max(s.z+s.c,h.z+h.c)
  u.x=(loX+hiX)/2;u.a=(hiX-loX)/2
  u.y=(loY+hiY)/2;u.b=(hiY-loY)/2
  u.z=(loZ+hiZ)/2;u.c=(hiZ-loZ)/2
  u.axis=s.axis===h.axis?s.axis:-1;u.r=s.r;u.bore=s.bore
  if(u.axis>=0){
    const d=Math.hypot(u.axis===0?0:s.x-h.x,u.axis===1?0:s.y-h.y,u.axis===2?0:s.z-h.z)/2
    u.r+=d;u.bore-=d
  }else if(s.spin!==h.spin){
    const horizontal=s.body==='bail'||s.body==='insertElbow'||s.body.includes('.')
    const radius=s.body==='shaft'?44:s.body==='camshaft'?31:s.body.startsWith('rocker.')?7:14
    const sag=radius*(s.spin-h.spin)**2/8
    u.a+=sag
    if(horizontal)u.c+=sag
    else u.b+=sag
  }
}

export function sweep(config,{step=1,visit,observe,until=360}={}){
  const rig=sceneAudit(),b=new Bench(config),angles=stations(step)
  let previous,boxes,last,parts
  for(const p of angles){
    if(p>until)break
    const frame=b.solve(p)
    parts=rig.pose(frame)
    observe?.(parts,frame)
    if(!previous){
      previous=parts.map(()=>({}))
      boxes=parts.map(s=>({body:s.body,index:s.index,id:s.id}))
    }
    for(const s of parts){
      if(s.body==='frame'){
        if(last===undefined)save(s,boxes[s.index])
        continue
      }
      s.spin=spin(s,frame)
      if(last!==undefined)hull(s,previous[s.index],boxes[s.index])
    }
    if(last!==undefined){
      candidates(boxes,(q,r)=>{
        if(gap(q,r)<-tolerance)visit(parts[q.index],parts[r.index],last,p,frame,q,r,previous[q.index],previous[r.index])
      })
    }
    for(const s of parts)if(last===undefined||s.body!=='frame')save(s,previous[s.index])
    last=p
  }
  return parts
}
