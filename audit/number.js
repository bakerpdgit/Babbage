// [CONCEIVED] Both turns of the installed number press, including
// contact with the square pin heads and the shared setting transmission.
import {Box3,Vector3} from 'three'
import {Machine} from '../core/machine.js'
import {cardStops,paper} from '../core/variable.js'
import {lanes,punchNumber,shoulder} from '../core/number.js'
import {readStops} from '../core/kinematics.js'
import {pitch} from '../core/contact.js'
import {columns} from '../core/program.js'
import {fixture,inventory,verifyPose} from './transmission.js'
import {inspectPress,checkChain,bounds,intersect,installedReader,near} from './variable.js'

const zero=.00005
function solid(p,r,half){
  return new Box3(new Vector3(p.x-r,p.y-r,p.z-half),new Vector3(p.x+r,p.y+r,p.z+half))
}
export function inspectNumber(engine,m,stats={}){
  const v=engine.readers.number,p=m.stroke.numberPress,t=m.view,f=t.number
  const load=!!m.stroke.setting
  const {pins,tails,frames}=inspectPress(v,p,f,f.phase,stats,!load&&m.phi===270)
  checkChain(v)
  const boxes=new Map()
  for(const [name,o] of v.bankStops.parts){
    if(o.parent!==v.bankStops.root||!o.visible)throw Error('Missing '+name)
    const b=bounds(o,v)
    for(const [id,box] of boxes)if(intersect(b,box))throw Error(name+' against '+id)
    for(const [id,box] of frames)if(intersect(b,box))throw Error(name+' against '+id)
    boxes.set(name,b)
  }
  const rail=boxes.get('Lift rail')
  near(rail.max.y,30-f.rail,'Lifting rail')
  for(const side of [-1,1]){
    const post=boxes.get('Post '+side)
    near(post.min.z,frames.get('Slideway '+side).max.z,'Post foot')
    near(side<0?post.max.x:post.min.x,side*25,'Post bearing')
    near(side<0?rail.min.x:rail.max.x,side*25,'Lifting rail guide')
  }
  const stopBoxes=[...boxes].filter(([,b])=>b.min.y<5.71)
  const contacts=lanes.map(()=>0)
  const tail=v.parts.get('Pin tails').geometry.parameters
  near(tail.width,1.4,'Head width');near(tail.height,1.4,'Head height')
  near(tail.depth,.44,'Head length')
  for(const [i,{lane,end}] of v.points.entries()){
    const shaft=solid(pins(i),paper.pin,19),cap=solid(tails(i),.7,.22)
    for(const [name,b] of stopBoxes){
      if(intersect(b,shaft)||intersect(b,cap))throw Error(name+' strikes number pin '+i)
    }
    // The end pin stands below the sign slide and pulls a wire instead.
    if(end)continue
    const slide=boxes.get('Stop '+lane)
    if(Math.abs(slide.min.y-cap.max.y)<zero&&slide.min.x<cap.max.x&&slide.max.x>cap.min.x&&
        slide.min.z<cap.max.z&&slide.max.z>cap.min.z)contacts[lane]++
  }
  const measured=[]
  for(const [i,x] of lanes.entries()){
    const slide=boxes.get('Stop '+i),weight=boxes.get('Weight '+i)
    near(slide.min.x,x+.5,'Pin side gap')
    near(slide.min.x,boxes.get('Land '+i+' -1').max.x,'Left guide')
    near(slide.max.x,boxes.get('Land '+i+' 1').min.x,'Right guide')
    near(slide.min.z,boxes.get('Guide -1').max.z,'Front guide')
    near(slide.max.z,boxes.get('Guide 1').min.z,'Rear guide')
    near(slide.max.y,weight.min.y,'Weight seat')
    near((weight.min.x+weight.max.x)/2,x+.75,'Weight centre')
    near(6.7-slide.min.y,f.slides[i],'Stop throw')
    const ledge=boxes.get('Shoulder '+i),guide=boxes.get('Guide 1'),gap=ledge.min.y-guide.max.y,lift=weight.min.y-rail.max.y
    near(ledge.min.z,slide.max.z,'Shoulder root');near(guide.max.y+shoulder(i)-f.slides[i],ledge.min.y,'Shoulder height')
    if(gap<-zero||lift<-zero)throw Error('Slide '+i+' below its rest')
    // A slide lies on a head, on the rail or on its own shoulder.
    if(contacts[i]>1||!contacts[i]&&gap>zero&&lift>zero)throw Error('Missing number contact '+i)
    measured.push((5.7-slide.min.y)/2)
    stats.stops=(stats.stops??0)+1
    stats.contacts=(stats.contacts??0)+contacts[i]
  }
  if(load){
    if(m.phi<=210){
      near(10*measured[0]+measured[1],Number(m.stroke.axis.slice(1)),'Store selector')
      t.rows.forEach((r,i)=>near(r.stop,measured[i===16?2:18-i],'Rack stop '+i))
    }
    if(t.drive.back&&t.drive.receiver.seat)throw Error('Loaded receiver dragged on return')
    for(const r of t.rows)if(Math.abs(r.dx)>9*pitch+zero||Math.abs(r.slip)>9*pitch+zero||
      m.phi>=315&&Math.abs(r.dx)>zero)throw Error('Setting shoe beyond travel')
  }
}

// Verify the Store and Mill independently of the separately swept heads.
// Reader bodies change position during this pass, unlike an operand read.
function transmission(engine){
  engine.readers.root.visible=false
  try{return inventory(engine)}finally{engine.readers.root.visible=true}
}
export function auditNumber(step=.5){
  if(!(step>0&&step<=30))throw RangeError('Invalid number reader step')
  const {engine}=fixture(),home=transmission(engine)
  const stats={step,poses:0,pins:0,passed:0,stopped:0,cases:0,full:0,receivers:0,
    neighbours:installedReader(engine,engine.readers.number)}
  const render=new Set([0,45,60,120,180,195,240,270,300,315,360])
  const seen=new Set()
  let punched=0
  function sweep(m,dense){
    const load=m.stroke.kind==='load'
    const angles=new Set(load?[...readStops,...render]:cardStops)
    if(dense)for(let i=0;i<360;i+=step)angles.add(i)
    for(const phi of [...angles].sort((a,b)=>a-b)){
      const old=m.phi
      if(phi===360)m.phi=phi
      else m.advance(phi-old)
      if(load&&render.has(phi)){
        engine.update(m,true,'engine')
        verifyPose(home,transmission(engine),m)
        stats.receivers++
      }else engine.readers.update(m,'engine')
      inspectNumber(engine,m,stats)
      if(phi===360)m.phi=old
    }
    m.step('cycle')
  }
  for(const cfg of [{},{bootstrap:true},{numberCards:columns.map(id=>punchNumber(id,'-987.6543210987654'))}]){
    const m=new Machine(cfg)
    while(m.stroke.numberPress){
      const holes=m.stroke.numberPress.holes.join('')
      const dense=seen.size<6&&!seen.has(holes)||cfg.numberCards&&m.cycle===0
      if(dense)stats.full++
      seen.add(holes)
      punched+=m.stroke.numberPress.holes.filter(Boolean).length
      sweep(m,dense)
      sweep(m,dense)
      stats.cases++
    }
  }
  if(stats.cases!==26||stats.full!==7||stats.passed!==punched||
    stats.pins!==engine.readers.number.points.length*stats.poses||stats.stops!==lanes.length*stats.poses)
    throw Error('Incomplete number coverage')
  return stats
}
