// [CONCEIVED] Inspect the operation press and the four-key selector
// in the installed assembly, including the pieces hidden in cutaways.
import {fixture} from './transmission.js'
import {bounds,intersect,near,inspectPress,checkChain,installedReader} from './variable.js'
import {Machine} from '../core/machine.js'
import {cardStops,paper} from '../core/variable.js'
import {operators,operationGrid,operationFrame,readOperation} from '../core/operation.js'

function pinAgainst(box,pin,r,half){
  if(pin.z+half<=box.min.z+.00005||pin.z-half>=box.max.z-.00005)return false
  const gap=k=>Math.max(0,box.min[k]-pin[k],pin[k]-box.max[k])
  return Math.hypot(gap('x'),gap('y'))<r-.00005
}
export function inspectOperation(engine,m,stats={}){
  const v=engine.readers.operation,p=m.stroke.operation??m.operation
  // On the first Store stroke the real press is parked. The retained
  // output must still agree with the fully extracted end of the read.
  const phi=m.stroke.operation?m.phi:360
  const f=operationFrame(p,phi)
  const {frames,pins,tails}=inspectPress(v,p,f,phi,stats)
  checkChain(v)
  const boxes=new Map()
  for(const [name,o] of v.selector.parts){
    if(o.parent!==v.selector.root||!o.visible)throw Error('Disconnected '+name)
    const b=bounds(o,v)
    for(const [id,b2] of boxes)if(intersect(b,b2))throw Error(name+' strikes '+id)
    for(const [id,b2] of frames)if(intersect(b,b2))throw Error(name+' strikes '+id)
    for(let i=0;i<operationGrid.length;i++){
      const pin=pins(i)
      if(pinAgainst(b,pin,paper.pin,19*pin.length)||pinAgainst(b,tails(i),.69,.22))
        throw Error(name+' fouls operation pin '+i)
    }
    boxes.set(name,b)
  }
  const latch=boxes.get('Latch bar'),reset=boxes.get('Return comb')
  near(latch.min.y,-3.1+2.2*f.lift,'Selector keeper lift')
  near(latch.min.z,58.2,'Selector keeper seat')
  near(reset.max.z,57.2+f.reset,'Selector reset')
  for(const side of [-1,1]){
    const cheek=boxes.get('Cheek '+side)
    near(cheek.min.z,frames.get('Slideway '+side).max.z,'Selector mounting')
    near(side<0?cheek.max.x:cheek.min.x,25*side,'Selector cheek')
  }
  for(const side of [-1,1]){
    const face=side<0?'min':'max'
    near(latch[face].x,25*side,'Latch guide seat')
    near(reset[face].x,25*side,'Comb guide seat')
  }
  let engaged=''
  for(let i=0;i<4;i++){
    const {x,y}=operationGrid[i+6],key=boxes.get('Key '+i)
    const dog=boxes.get('Dog '+i),wing=boxes.get('Wing '+i),output=boxes.get('Output '+i)
    const travel=71-key.max.z
    near(travel,f.keys[i],'Key displacement '+i)
    near(key.min.x,x+2.5,'Key way '+i)
    near(key.min.y,y-.8,'Guide height '+i)
    near(wing.max.x,key.min.x,'Wing root '+i)
    near(wing.min.x,x+.48,'Wing clearance '+i)
    near(wing.max.z,55-travel,'Wing face '+i)
    near(dog.min.y,key.max.y,'Dog seat '+i)
    near(dog.min.z,60-travel,'Dog shoulder '+i)
    near(output.min.z,key.max.z,'Output seat '+i)
    for(const b of [dog,output]){
      near((b.min.x+b.max.x)/2,x+3.1,'Output alignment '+i)
    }
    near((output.min.y+output.max.y)/2,y,'Output height '+i)
    near((wing.min.y+wing.max.y)/2,y,'Wing height '+i)
    for(const z of [55.7,65]){
      near(boxes.get('Guide '+z+' 1').min.y,key.max.y,'Upper key guide')
      near(boxes.get('Guide '+z+' -1').max.y,key.min.y,'Lower key guide')
      near(boxes.get('Land '+i+' '+z+' 1').min.x,key.max.x,'Right key guide')
      near(boxes.get('Land '+i+' '+z+' -1').max.x,key.min.x,'Left key guide')
    }
    const cap=tails(i+6).z-.22
    if(phi<=285&&cap<55-.00005)near(cap,wing.max.z,'Lost driving contact '+i)
    if(phi>=15&&phi<=30&&p.previous[i])near(dog.min.z,reset.max.z,'Reset contact '+i)
    if(travel>2.79&&f.lift===0){
      near(dog.max.z,latch.min.z,'Keeper contact '+i)
      engaged+=operators[i]
    }
    if(phi>=270&&phi<=285&&!f.tips[i+6])throw Error('Unpressed selector')
    stats.keyChecks=(stats.keyChecks??0)+1
  }
  if(phi>=270){
    if(engaged!==p.locked)throw Error('Mill output disagrees with installed key')
    stats.seats=(stats.seats??0)+1
  }
}

export function auditOperation(step=.5){
  if(!(step>0&&step<=30))throw RangeError('Invalid operation reader step')
  const {engine}=fixture()
  const stats={step,poses:0,pins:0,passed:0,stopped:0,cases:0,full:0,
    neighbours:installedReader(engine,engine.readers.operation),operators:{},retained:0}
  const m=new Machine({bootstrap:true}),seen=new Set()
  while(!m.done){
    const p=m.stroke.operation
    if(p){
      const id=p.step<0?'back':p.prior>p.number?'seam':m.card.op
      const angles=new Set(cardStops)
      if(!seen.has(id)){
        seen.add(id)
        for(let a=0;a<360;a+=step)angles.add(a)
        stats.full++
      }
      for(const phi of [...angles].sort((a,b)=>a-b)){
        const old=m.phi
        if(phi===360)m.phi=phi
        else m.advance(phi-old)
        engine.readers.update(m,'engine')
        inspectOperation(engine,m,stats)
        if(phi===360)m.phi=old
      }
      stats.cases++
      stats.operators[p.locked]=(stats.operators[p.locked]??0)+1
    }else if(m.operation){
      if(readOperation(m.operation)!==m.card.op)throw Error('Lost Mill control')
      stats.retained++
    }
    m.step('cycle')
    if(p){
      engine.readers.update(m,'engine')
      inspectOperation(engine,m,stats)
    }
  }
  if(stats.full!==6||stats.cases!==120||stats.passed+stats.stopped!==10*stats.cases||
    stats.keyChecks!==4*stats.poses)throw Error('Incomplete operation sweep')
  return stats
}
