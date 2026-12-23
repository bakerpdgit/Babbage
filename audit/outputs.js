// [CONCEIVED] Inspect the decision gear in installed coordinates.
import {setOutputStroke} from './output-fixture.js'
import {fixture} from './transmission.js'
import {gather} from './rear.js'
import {measureHead} from './heads.js'
import {guides} from './train.js'
import {gap,candidates} from './scene.js'
import {Machine} from '../core/machine.js'
import {reading} from '../core/finish.js'
import {pitch} from '../core/contact.js'
const eps=.00007
const output=o=>o.body?.parent?.userData.outputs
export function collect(engine){
  const {scene,upper}=gather(engine)
  const parts=guides(engine.outputs.parts.values())
  for(const o of engine.outputs.parts.values()){
    if(!o.parent||!o.visible)throw Error('Missing '+o.name)
    if(o.userData.points)continue
    const p=measureHead(o)
    if(o.userData.coil){
      p.axis=1;p.r=.71;p.bore=.53
      p.x=o.position.x;p.z=o.position.z;p.a=p.c=p.r
    }
    parts.push(p)
  }
  const all=scene.filter(o=>o.body?.isMesh)
  for(const o of upper)if(o.y+o.b>=255||o.z+o.c>=-62&&o.z-o.c<=-52||
    o.z+o.c>=28&&o.z-o.c<=43||o.z+o.c>=61&&o.z-o.c<=65&&o.x+o.a>=-274&&o.x-o.a<=-264)all.push(o)
  all.push(...parts)
  return {all,parts,upper}
}
function visit(engine,fn,support=false){
  const data=collect(engine)
  const scene=support?data.all.map(o=>({...o,a:o.a+.0001,b:o.b+.0001,c:o.c+.0001})):data.all
  candidates(scene,(a,b)=>{
    if(!output(a)&&!output(b))return
    const cam=a.name.endsWith(' cam')?a:b,part=cam===a?b:a
    if(!support&&cam.name.endsWith(' cam')&&part.name===cam.name.replace(' cam',' knife'))return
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
    if(!output(a))known.add(a.body)
    if(!output(b))known.add(b.body)
    edges.push([a.body,b.body])
  },true)
  for(let count=-1;known.size!==count;){
    count=known.size
    for(const [a,b] of edges)if(known.has(a)||known.has(b)){known.add(a);known.add(b)}
  }
  return [...engine.outputs.parts.values()].filter(o=>!known.has(o)).map(o=>o.name)
}

function near(a,b,key){
  if(!(Math.abs(a-b)<eps))throw Error(key+' expected '+b+' measured '+a)
}
export function inspectOutputs(engine,m,stats={}){
  const {all,upper}=visit(engine,(a,b,d)=>{
    if(d< -eps)throw Error([a.name,b.name,d.toFixed(4),m.stroke.kind,m.phi].join(' / '))
  })
  const map=new Map(all.map(o=>[o.name,o]))
  const get=name=>map.get(name)
  const mounted=new Map()
  for(const p of upper)if(p.motion==='finish'||p.name==='Crossbars')mounted.set(p.name+p.k,p)
  const s=m.stroke,phi=m.phi
  const rise=[]
  for(const [i,id] of [...'IJPQ'].entries()){
    const tip=get(id+' takeoff'),slide=mounted.get('Finish slides'+i)
    near(tip.x,slide.x,id+' takeoff')
    near(tip.z-tip.c,slide.z+slide.c,id+' contact')
    if(Math.abs(tip.y-slide.y)+tip.b>slide.b+eps)throw Error('Missed '+id+' slide')
    rise.push(slide.z-27.6)
  }
  const rocker=get('Reversing rocker'),theta=-rocker.body.rotation.y
  near(rocker.z,35.925,'J datum')
  for(const [id,side] of [['Direct',1],['Reverse',-1]]){
    const pin=get(id+' pin'),pad=get(id+' table')
    near(pin.x,rocker.x+6*side*Math.cos(theta),pin.name)
    near(pin.z,rocker.z+6*side*Math.sin(theta),pin.name)
    near(pin.z,pad.z,pad.name)
    for(const sign of [-1,1]){
      const cheek=get(id+' cheek '+sign)
      near(pin.z+sign*pin.r,cheek.z-sign*cheek.c,cheek.name)
    }
  }
  near(get('Direct table').z,34+rise[1],'J follower')
  near(get('Reverse table').z,37.85-rise[1],'J mirror')
  near(get('I table').z,34+rise[0],'I follower')
  const beam=get('Sign beam'),slope=-beam.body.rotation.y
  const live=s.kind==='signs',choice=live?s.reading:s.choice
  const held=choice&&(!live||phi>=240)&&phi<=300
  const reversed=choice?.op==='-'
  for(const [id,k] of [['I',-1],['J',1]]){
    const pin=get(id+' beam stud'),shoe=get(id+' shoe'),head=get(id+' head')
    near(pin.x,beam.x+25*k*Math.cos(slope),pin.name)
    near(pin.z,beam.z+25*k*Math.sin(slope),pin.name)
    near(shoe.z+shoe.c,head.z-head.c+.3,head.name)
    near(pin.y-pin.b,head.y+head.b,head.name)
    if(held){
      const table=get((k<0?'I':reversed?'Reverse':'Direct')+' table')
      near(shoe.x,table.x,shoe.name)
      near(shoe.z-shoe.c,table.z+table.c,shoe.name)
    }
    near(get(id+' signal').z-get(id+' signal').c,head.z+head.c,id+' sender')
    near(get(id+' flag').y,311.2-(pin.z-35.4),id+' relay')
  }
  if(held){
    near(50*Math.sin(slope),(reversed?3.85-rise[1]:rise[1])-rise[0],'difference')
    if(choice.read&&choice.opposed!==(Math.abs(50*Math.sin(slope))>.375))throw Error('Wrong beam indication')
  }
  // Measure the ends of the actual curved tubes, including any
  // installation transform. A support elsewhere cannot prove coupling.
  function end(name,t,x,y,z){
    const body=get(name).body
    const p=body.geometry.parameters.path.getPoint(t).applyMatrix4(body.matrixWorld)
    near(p.x,x,name+' X');near(p.y,y,name+' Y');near(p.z,z,name+' Z')
  }
  for(const id of ['I','J','P','Q','Zero']){
    const stem=get(id+' receiver'),piston=get(id+' piston'),flag=get(id+' flag')
    const guard=id==='P'||id==='Q'
    const sheath=id+(guard?' conduit':' sleeve')
    const tip=get(id+(guard?' takeoff':' signal'))
    end(sheath,0,tip.x+(id==='Zero'?tip.a:0),tip.y,tip.z+(id==='Zero'?0:tip.c))
    end(sheath,1,stem.x,stem.y+stem.b,stem.z)
    for(const pin of [stem,piston]){
      near(pin.x,flag.x,pin.name);near(pin.z,flag.z,pin.name)
    }
    near(stem.y-stem.b,flag.y+flag.b,stem.name)
    near(piston.y+piston.b,flag.y-flag.b,piston.name)
    const housing=get((guard?'round':'minus')+' receiver')
    near(piston.y-piston.b,housing.y+housing.b,piston.name)
  }
  const bar=get('Decision bar')
  for(const y of [20,269]){
    const guide=get('Front cheek '+y)
    near(bar.z-bar.c,guide.z+guide.c,guide.name)
  }
  near(bar.y-bar.b,get('Bar shoe 20').y,'Decision bar foot')
  near(bar.y+bar.b,get('Zero signal').y+.5,'Decision bar crown')
  let max=-271.65
  for(let i=0;i<16;i++){
    const toe=get('Toe '+i),slide=get('Zero '+i+' slide')
    near(toe.x,bar.x,toe.name)
    near(toe.y,slide.y,toe.name)
    near(toe.z-toe.c,bar.z+bar.c,toe.name)
    near(toe.z+toe.c-(slide.z-slide.c),.5,toe.name+' face overlap')
    max=Math.max(max,slide.x+slide.a)
  }
  near(bar.x-bar.a,max,'zero bar')
  near(get('Zero signal').x-get('Zero signal').a,bar.x+bar.a,'zero cable')
  near(get('Zero flag').y,311.2-max-271.65,'zero receiver')
  const shaft=get('Rear shaft')
  for(const [i,id] of ['round','minus'].entries()){
    const cam=get(id+' cam'),knife=get(id+' knife'),cap=get(id+' cap')
    near(cam.body.rotation.z,shaft.body.rotation.y,id+' cam phase')
    near(cam.y,shaft.y,id+' bearing');near(cam.z,shaft.z,id+' bearing')
    near(knife.x,cam.x,knife.name);near(knife.z,cam.z,knife.name)
    const angle=cam.body.rotation.z,k=Math.round(-angle*360/Math.PI)
    if(Math.abs(k+angle*360/Math.PI)<1e-7){
      const rim=cam.body.geometry.parameters.shapes.curves
      for(let j=-5;j<=5;j++){
        const v=rim[(k+j+720)%720].v1
        const dz=Math.abs(v.x*Math.cos(angle)-v.y*Math.sin(angle))
        const h=shaft.y+v.x*Math.sin(angle)+v.y*Math.cos(angle)
        if(!j)near(h,knife.y+knife.b,knife.name)
        if(h<knife.y+knife.b-2*knife.b*dz/knife.c-eps)throw Error('Knife flank '+id)
      }
    }
    near(knife.y-knife.b,cap.y+cap.b,cap.name)
    const button=get(id+' button'),spacer=get(id+' spacer'),fork=get(id+' fork')
    near(fork.z-fork.c,spacer.z+spacer.c,fork.name)
    near(spacer.y-spacer.b,button.y+button.b,id+' button')
    const active=i?s.stamp:s.rounding
    if(active&&phi<=210){
      near(spacer.z,cam.z,id+' gate')
      near(spacer.y+spacer.b,cap.y-cap.b,id+' pressure')
    }
    const core=get(id+' core'),lug=get(id+' lug'),bolt=mounted.get('Finish stops'+i)
    const lifter=get(id+' lifter'),housing=get(id+' receiver')
    near(fork.z+fork.c,housing.z-housing.c,fork.name)
    near(lifter.y+lifter.b,button.y-button.b,lifter.name)
    end(id+' output',0,lifter.x,290,lifter.z)
    end(id+' output',1,core.x,core.y-core.b,core.z)
    const h=2*(297.2-button.y)
    near(core.y-core.b,1.6+256*i,id+' ferrule')
    near(core.y+core.b,lug.y-lug.b,core.name)
    near(lug.x,bolt.x,lug.name);near(lug.z-lug.c,bolt.z+bolt.c,lug.name)
    near(bolt.y,5+256*i+h,bolt.name)
    const bar=mounted.get('Crossbars'+i*32)
    near(bolt.x-bolt.a,-303+(i?5:1)*pitch,id+' face')
    if(active&&phi>=(i?85:65)&&phi<=120){
      near(h,3,id+' lift')
      near(bar.x+bar.a,bolt.x-bolt.a,id+' stop')
      stats.seats=(stats.seats??0)+1
    }
    if(!active||phi>=210)near(h,0,id+' park')
    if(get(id+' spring').b*2<.72)throw Error('Bound '+id)
  }
  for(const [i,id] of ['P','Q'].entries())near(get(id+' flag').y,311.2-rise[i+2],id+' cable')
  stats.poses=(stats.poses??0)+1
}

export function inspectTravel(engine){
  const {parts,upper}=collect(engine)
  // Bound the complete two-way rack displacement. The only permitted
  // entries are the bolt faces, calibrated at the actual working strokes.
  for(const bar of upper)if(bar.name==='Crossbars'){
    const swept={...bar,a:bar.a+9*pitch}
    for(const o of parts)if(gap(swept,o)< -eps)throw Error('Crossbar sweep through '+o.name)
  }
}
export function auditOutputs(step=.5){
  if(!(step>0&&step<=30))throw RangeError('Invalid sweep')
  const {engine}=fixture()
  inspectTravel(engine)
  const stats={step,solids:engine.outputs.parts.size,poses:0,seats:0,strokes:0}
  function run(m,stroke,full){
    setOutputStroke(m,stroke)
    const angles=new Set([0,15,30,60,65,85,105,120,150,180,195,210,225,240,270,285,300,315,330,345,355,360])
    if(full)for(let i=0;i<360;i+=step)angles.add(i)
    for(const phi of [...angles].sort((a,b)=>a-b)){
      if(phi<360)m.advance(phi-m.phi)
      else m.phi=360
      engine.update(m,true,'engine')
      inspectOutputs(engine,m,stats)
      if([0,180,225,270,330,360].includes(phi)){
        const loose=supports(engine)
        if(loose.length)throw Error('Unsupported '+phi+' '+loose.join(', '))
      }
    }
    m.tick(360)
    stats.strokes++
  }
  function sample(m,which,full,choice,op='+'){
    const axis=which==='signs'?'I':which==='zero'?'A':which
    const p=reading(m.axes,which,[],op)
    run(m,{kind:which===axis?'guard':which,axis,reading:p,choice,signRequest:-1,direction:1,counts:m.axes[axis].digits.map(()=>0)},full)
    return p
  }
  for(const [a,b,op] of [[1,1,'-'],[-1,1,'+'],[-1,-1,'-'],[1,-1,'+']]){
    const m=new Machine()
    m.axes.I.sign=a;m.axes.J.sign=b
    const choice=sample(m,'signs',b===1,null,op)
    if(a===-1&&b===1){
      m.axes.A.digits[15]=1
      const result=sample(m,'zero',true,choice)
      run(m,{kind:'stamp',axis:'A',direction:1,result,choice},true)
    }
  }
  for(const id of ['P','Q'])for(const digit of [4,5,9]){
    const m=new Machine()
    m.axes[id].digits[id==='Q'?0:12]=digit
    const p=sample(m,id,id==='P'?digit===4:digit===5)
    if(p.raise)run(m,{kind:'add',axis:'A',direction:1,rounding:p},digit===5&&id==='Q')
  }
  // Include every zero toe independently and the veto with no raised toe.
  for(let i=-1;i<16;i++){
    const m=new Machine()
    if(i>=0)m.axes.A.digits[i]=9
    sample(m,'zero',false)
  }
  const m=new Machine(),seen=new Set()
  while(!m.done){
    const s=m.stroke,key=s.rounding?'round':s.kind+(['read','clear','add','subtract','write'].includes(s.kind)?s.axis:'')
    if(!seen.has(key)){
      seen.add(key)
      for(const phi of [0,30,90,150,180,210,255,270,300,315,330,345]){
        m.advance(phi-m.phi)
        engine.update(m,true,'engine')
        inspectOutputs(engine,m,stats)
      }
    }
    m.step('cycle')
  }
  stats.serviceCases=seen.size
  return stats
}
