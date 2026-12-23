// [CONCEIVED] Use installed solids in the common world coordinates.
import {collect,measureHead} from './heads.js'
import {guides,inspectTrain} from './train.js'
import {gap,candidates} from './scene.js'
import {fixture} from './transmission.js'
import {setOutputStroke} from './output-fixture.js'
import {Machine} from '../core/machine.js'
import {stations,tracks} from '../core/rear.js'
import {catchFrame} from '../core/limits.js'
import {reading} from '../core/finish.js'
import {inspectFinish} from './finish.js'
import {radii} from './comparator.js'
import {pitch} from '../core/contact.js'
const eps=.00007
function near(a,b,name){
  if(!(Math.abs(a-b)<eps))throw Error(name+' got '+a+' expected '+b)
}
const rear=o=>o.body?.parent?.userData.rearDrive
export function gather(engine){
  const {heads,upper,moving,solids}=collect(engine)
  const parts=guides(engine.rear.parts.values())
  for(const o of engine.rear.parts.values()){
    if(!o.parent||!o.visible)throw Error('Missing '+o.name)
    if(o.userData.points)continue
    const p=measureHead(o)
    if(o.userData.coil===1){
      p.axis=1;p.r=.84*o.scale.x;p.bore=.6*o.scale.x
      p.x=o.position.x;p.z=o.position.z;p.a=p.c=p.r
    }
    parts.push(p)
  }
  const scene=solids.filter(o=>o.body?.isMesh)
  for(const o of upper)if(o.y+o.b>258||o.z+o.c>=12&&o.z-o.c<=34||o.z+o.c>=63&&o.z-o.c<=70&&o.x+o.a>=-300&&o.x-o.a<=-270)scene.push(o)
  scene.push(...parts)
  return {scene,parts,heads,upper,moving}
}
function visit(engine,fn,support=false){
  const data=gather(engine)
  const scene=support?data.scene.map(o=>({...o,a:o.a+.0001,b:o.b+.0001,c:o.c+.0001})):data.scene
  candidates(scene,(a,b)=>{
    if(!rear(a)&&!rear(b))return
    const cam=a.name.startsWith('Rear cam ')?a:b,part=cam===a?b:a
    if(!support&&cam.name.startsWith('Rear cam ')&&part.name==='Rear knife '+cam.name.slice(9))return
    fn(a,b,gap(a,b))
  })
  return data
}
export function clashes(engine){
  const hits=new Set()
  visit(engine,(a,b,d)=>{if(d< -eps)hits.add(a.name+' / '+b.name+' '+d.toFixed(4))})
  return [...hits]
}
export function supports(engine){
  const known=new Set(),edges=[]
  visit(engine,(a,b,d)=>{
    if(d>.0003)return
    if(!rear(a))known.add(a.body)
    if(!rear(b))known.add(b.body)
    edges.push([a.body,b.body])
  },true)
  for(let count=-1;known.size!==count;){
    count=known.size
    for(const [a,b] of edges)if(known.has(a)||known.has(b)){known.add(a);known.add(b)}
  }
  return [...engine.rear.parts.values()].filter(o=>!known.has(o)).map(o=>o.name)
}


export function inspectRear(engine,m,stats={}){
  const {parts,heads,upper,moving}=visit(engine,(a,b,d)=>{
    if(d< -eps)throw Error([a.name,b.name,m.stroke.kind,m.phi,d].join(' / '))
  })
  const map=new Map([...parts,...heads,...moving].map(o=>[o.name,o]))
  const find=id=>map.get(id)
  const finish=new Map()
  for(const p of upper)if(p.motion==='finish')finish.set(p.name+p.k,p)
  const at=(name,i)=>finish.get('Finish '+name+i)
  const shaft=find('Rear shaft'),angle=find('Control extension').body.rotation.y
  const flex=find('Rear flexible shaft').body
  const path=flex.geometry.parameters.path
  for(const [t,id,side] of [[0,'Reader shaft',-1],[1,'Rear shaft',-1]]){
    const end=path.getPoint(t).applyMatrix4(flex.matrixWorld),bar=find(id)
    near(end.x,bar.x+side*bar.a,id);near(end.y,bar.y,id);near(end.z,bar.z,id)
  }
  near(shaft.body.rotation.y,angle,'rear key')
  near(find('Reader shaft').body.rotation.y,-angle,'takeoff')
  for(const [i,{id,x,y}] of stations.entries()){
    for(const [j,key] of tracks.entries()){
      const name=id+' '+key,cam=find('Rear cam '+name),tip=find('Rear knife '+name)
      const cap=find('Rear cap '+name),rod=find('Rear follower '+name),coil=find('Rear spring '+name)
      near(cam.body.rotation.z,angle,name)
      near(cam.x,(stations[i].port??x)-6+j*4,name);near(cam.y,shaft.y,name);near(cam.z,shaft.z,name)
      for(const p of [tip,cap,rod,coil]){
        near(p.x,cam.x,p.name);near(p.z,cam.z,p.name)
      }
      near(tip.y-tip.b,cap.y+cap.b,tip.name)
      for(const p of [rod,coil]){
        near(p.y-p.b,293,p.name);near(p.y+p.b,cap.y-cap.b,p.name)
      }
      // Project the cut vertices into the follower plane at the shaft
      // angle. At a half-degree sample the central vertex meets the tip.
      const k=Math.round(-angle*360/Math.PI)
      if(Math.abs(k+angle*360/Math.PI)<1e-7){
        const rim=cam.body.geometry.parameters.shapes.curves
        const c=Math.cos(angle),s=Math.sin(angle)
        for(let a=-5;a<=5;a++){
          const v=rim[(k+a+720)%720].v1
          const dz=Math.abs(v.x*c-v.y*s),h=shaft.y+v.x*s+v.y*c
          if(!a){near(dz,0,name);near(h,tip.y+tip.b,tip.name)}
          if(h<tip.y+tip.b-2*tip.b*dz/tip.c-eps)throw Error('Knife flank '+name)
        }
      }
    }
    const push=find(id+' push rod'),follower=find('Rear cap '+id+' approach')
    const lift=y+1.5-push.y+push.b
    const selected=id==='A'?m.stroke.kind==='zero':i<2?m.stroke.kind==='signs':m.stroke.reading?.which===id
    near(lift,selected?300.15-follower.y:0,push.name)
    near(push.y+push.b,290,push.name)
    if(i<4){
      const tip=find(id+' point'),spring=find(id+' buffer'),ram=find(id+' ram'),cup=find(id+' cup')
      const clamp=at('clamps',i),tongue=find(id+' clamp tongue')
      near(tip.z+tip.c,at('probes',i).z-7.5,id+' heel')
      near(spring.z+spring.c,tip.z-tip.c,spring.name)
      near(spring.z-spring.c,cup.z+cup.c,spring.name)
      near(cup.z-cup.c,ram.z+ram.c,ram.name)
      near(ram.z+ram.c,20+lift*2.5/1.5,ram.name)
      near(tongue.z+tongue.c,clamp.z-clamp.c,tongue.name)
      near(tongue.y,clamp.y,tongue.name)
      if(spring.c*2<.96)throw Error('Bound '+id)
    }else{
      const spine=find('Zero spine'),draw=find('Zero draw')
      near(spine.x,-291+lift*13/1.5,spine.name)
      near(draw.x+draw.a,spine.x-spine.a,draw.name)
      for(let k=0;k<16;k++){
        const row='Zero '+k+' ',spring=find(row+'spring'),nose=find(row+'nose')
        const finger=at('zero fingers',k),flag=at('flags',k)
        const slide=find(row+'slide'),brake=find(row+'brake'),tab=find(row+'tab')
        near(nose.x+nose.a,finger.x-finger.a,nose.name)
        near(spring.x-spring.a,spine.x+.4,row);near(spring.x+spring.a,nose.x-nose.a,row)
        near(finger.y,nose.y,nose.name);near(finger.z,nose.z,nose.name)
        near(tab.y,brake.y,tab.name)
        if(spring.a*2<.96)throw Error('Bound '+row)
        if(selected&&m.phi>=150&&m.phi<=180)near(slide.x-slide.a,flag.x+flag.a,row)
        if(selected&&m.phi>=180&&m.phi<=300){
          near(slide.y+slide.b,brake.y-brake.b,brake.name)
          near(slide.x+285,m.stroke.reading.held[k],slide.name)
        }
      }
    }
  }
  const wheel=find('Barring rim'),extension=find('Control extension')
  near(wheel.x,extension.x,'rim');near(wheel.y,extension.y,'rim')
  near(wheel.body.rotation.z,angle,'rim key')
  for(let i=0;i<12;i++){
    const p=find('Grip '+i)
    near(p.x,wheel.x+9*Math.cos(angle+i*Math.PI/6),p.name)
    near(p.y,wheel.y+9*Math.sin(angle+i*Math.PI/6),p.name)
    near(p.z-p.c,wheel.z+wheel.c,p.name)
  }
  const stem=find('Cutoff stem'),pin=find('Trip pin'),spring=find('Release spring')
  const rod=find('Release rod'),bush=find('Release bush'),seat=find('Pin seat')
  const c=catchFrame(m.stroke,m.phi,m.view)
  near(stem.z+stem.c,260-(c?.cutoff??0),'trip travel')
  near(pin.y-pin.b,-11.4+(c?.pin??.2),'trip pin')
  near(rod.x,bush.x,'guide X');near(rod.z,bush.z,'guide Z')
  near(rod.y-rod.b,seat.y+seat.b,'rod');near(rod.y+rod.b,find('Rearm knob').y-.4,'knob')
  near(pin.y+pin.b,seat.y-seat.b,'pin')
  near(spring.y+spring.b,bush.y-bush.b,'release spring')
  near(spring.y-spring.b,seat.y+seat.b,'release spring')
  if(spring.b*2<.96)throw Error('Bound release spring')
  if(pin.y-pin.b<stem.y+stem.b-eps)near(pin.z-pin.c,stem.z+stem.c,'seated pin')
  if(m.stroke.recovery)inspectTrain(engine,m)
  stats.poses=(stats.poses??0)+1
  stats.contacts=(stats.contacts??0)+20
}

export function inspectCrossbars(engine){
  const {upper,parts}=gather(engine)
  // The full travel of either crossbar can pass between samples.
  // A nine-tooth stroke is the extreme in both directions.
  for(const bar of upper)if(bar.name==='Crossbars'){
    const swept={...bar,a:bar.a+9*pitch}
    for(const part of parts)if(gap(swept,part)< -eps)
      throw Error('Crossbar sweep through '+part.name)
  }
}
export function auditRear(step=.5){
  if(!(step>0&&step<=30))throw RangeError('Invalid sweep')
  const {engine}=fixture()
  inspectCrossbars(engine)
  const stats={step,solids:engine.rear.parts.size,strokes:0,trips:0,poses:0,contacts:0}
  const lands=radii(engine,'Finish collars')
  const check=(m,support=false)=>{
    engine.update(m,true,'engine')
    inspectRear(engine,m,stats)
    if(support){
      const loose=supports(engine)
      if(loose.length)throw Error('Unsupported at '+m.phi+' '+loose.join(', '))
    }
  }
  for(const [id,d,full] of [['signs',5,true],['P',4,true],['Q',5,true],['zero',1,true],
    ['zero',0,false],['P',9,false],['Q',0,false]]){
    const m=new Machine(),axis=id==='signs'?'I':id==='zero'?'A':id
    if(id==='zero')m.axes.A.digits=m.axes.A.digits.map((_,i)=>i%2?d:0)
    else if(id==='signs')m.axes.J.sign=-1
    else m.axes[axis].digits[id==='P'?12:0]=d
    const readingPlan=reading(m.axes,id,[],'*')
    setOutputStroke(m,{kind:id===axis?'guard':id,axis,direction:1,reading:readingPlan,counts:m.axes[axis].digits.map(()=>0)})
    const phases=new Set([0,30,60,90,120,150,180,210,240,270,300,315,330,345,351,360])
    if(full)for(let phi=0;phi<360;phi+=step)phases.add(phi)
    for(const phi of [...phases].sort((a,b)=>a-b)){
      if(phi<360)m.advance(phi-m.phi)
      else m.phi=360
      check(m,[0,150,180,270,345].includes(phi))
      inspectFinish(engine,m,{poses:0,contacts:0,pins:0,stops:0},lands)
    }
    stats.strokes++
  }
  for(const limitTrial of ['carry','product','quotient']){
    const m=new Machine({limitTrial})
    try{m.run()}catch(e){if(e.kind!=='limit')throw e}
    if(!m.steam.tripped)throw Error('Missed cutoff')
    const start=m.phi,run=360-start
    const values=new Set([0,run,run+10,run+20,run+30])
    for(let i=0;i<run+30;i+=step)values.add(i)
    for(const d of [...values].sort((a,b)=>a-b)){
      m.rearm(d-(m.stroke.recovery?.position??0))
      check(m,d===0||d===run||d===run+10||d===run+30)
    }
    if(m.steam.tripped||m.steam.valve)throw Error('Incomplete recovery')
    stats.trips++
  }
  // Include retained readings, interacting strokes and inactive drives.
  const m=new Machine(),seen=new Set()
  while(!m.done){
    const s=m.stroke,id=s.rounding?'round':s.kind+(s.kind==='clear'||s.kind==='read'?s.axis:'')
    if(!seen.has(id)){
      seen.add(id)
      for(const phi of [0,30,90,150,180,210,255,270,300,315,330,345]){
        m.advance(phi-m.phi);check(m)
      }
    }
    m.step('cycle')
  }
  stats.serviceCases=seen.size
  return stats
}
