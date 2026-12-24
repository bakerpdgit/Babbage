import {rise} from '../core/control-train.js'
import {takeoff} from '../core/actuator.js'
import {dogTravel} from '../core/routing.js'
// [CONCEIVED] Spring-ended sheathed controls, four graduated key
// stops, and a sliding distributor with a single descending tappet.
import {pilots} from '../core/decision.js'
import {gaugeY,nose} from '../core/decoder-power.js'
import {stopDrive,signPosition} from '../core/outputs.js'
import {retained} from '../core/finish.js'

// How far the two pilots under the supervising barrel have fallen, in mm. The
// plate lets a sleeve through as its rail is pushed. A sleeve which is down
// props the plate open until the fence or rail below has lifted the pilot.
export function pilotFall(t){
  const s=t.supervisor,{register,drive}=t.barrel
  const free=id=>!s.rails[id]?0:t.phi>180?1:Math.max(0,Math.min(1,(s.rail-.72)/.2))
  return {entry:Math.min(register.drops[0]===0?register.depth:0,4*free('entry')),mill:Math.min(drive.rails[0],4*free('mill'))}
}
export function decisionInputs(s,t){
  const phi=t.phi,signs=s.kind==='signs'
  const sign=signs?s.reading:s.choice,order=s.probe?.order??s.counter?.order??sign?.order
  const release=s.kind==='count'||s.kind==='compare'&&s.axis==='P'&&order?.notch<0
  const seat=signPosition(s,t,signs?t.test:retained(s,phi)).seat
  const take=takeoff(phi)
  const j=s.counter?.axis==='J'?t.counter:null
  return {
    sign:sign?.opposed?3*(signs?take:seat):0,
    order:3*(order?.notch??0)*(s.probe?dogTravel(phi):1)*(release?1-rise(phi,315,345):s.choice?.order?seat:1),
    counter:j?.slides[0]??0,head:j?.y??11,
    decade:Math.min(2,t.selector?.lift??s.lift??0),
    guard:stopDrive(s,phi,false),minus:stopDrive(s,phi,true),
    fall:t.supervisor&&t.barrel?pilotFall(t):undefined
  }
}

export function decisionGear({box,pin,conduit,collar},{iron,brass,steel,copper,rim,amber}){
  const line=(id,path)=>conduit('power',id,path,.16,.7)
  function core(o,a,b,key='z'){
    o.position[key]=(a+b)/2
    o.scale.y=b-a
  }
  const keys=[]
  box('Pin support',iron,166,152,208,42,1,1)
  for(let j=0;j<4;j++){
    const x=148+4*j,y=138+6*j,z=nose(j+1)-.5
    const rod=pin('Key pickup '+j,steel,x,y,0,.16,1,2)
    const stop=box('Entry pin '+j,rim,x,0,z,1,1,1)
    const lifter=pin('Key lifter '+j,copper,x,0,z,.25,1)
    collar('power','Key bush '+j,brass,x,152,z,.6,.25,1,1)
    box('Key tie '+j,iron,x,152,(z+.6+207.5)/2,.65,.65,207.5-z-.6)
    line('Key line '+j,[[x,y,142],[x,y,151],[x,160,151],[x,160,z],[x,152.5,z]])
    keys.push(u=>{
      core(rod,135.9-u,142)
      stop.position.y=148.8-u
      core(lifter,stop.position.y+.5,151.5,'y')
      stop.material=u===2.8?amber:rim
    })
  }

  // Each latch terminates in its own receiver. A selected latch pushes
  // against a common, spring-returned fence. The opposite edge carries
  // one tappet which can descend onto only one of the four outlets.
  box('Pilot bed',iron,211.5,180,188,29,2,18)
  box('Pilot standard',iron,198,89.5,196,2,179,2)
  box('Pilot foot',brass,198,2,198,5,4,2)
  box('Pilot cap',iron,211.5,186,188,29,2,18)
  box('Pilot back',iron,211.5,184.6,196,29,.8,2)
  box('Pilot sill',iron,211.5,181.4,196,29,.8,2)
  const beam=box('Pilot fence',copper,211.5,183,193,29,4,1)
  const toe=box('Distributor toe',rim,226.6,181.5,193,1.2,4,1)
  const taps=pilots.map((name,i)=>{
    const x=199.5+i*2.6
    const o=pin('Pilot '+name,steel,x,183,0,.34,1,2)
    const shaft=pin('Pilot extension '+name,steel,x,183,0,.34,1,2)
    collar('power','Pilot bush '+name,brass,x,183,196,1.2,.34,2)
    return v=>{
      const u=v.plungers[i]
      core(o,193.5-u,195)
      core(shaft,195,212.75-u)
      o.material=u?amber:steel
    }
  })
  const returns=[]
  for(let j=0;j<4;j++){
    const z=190-3*j,y=gaugeY(j)+2,x=240-3*j
    const coreRod=pin('Outlet '+j,steel,226.6,0,z,.32,1)
    const pad=pin('Outlet cap '+j,copper,226.6,0,z,.56,.5)
    collar('power','Outlet bush '+j,brass,226.6,173,z,.65,.32,2,1)
    box('Outlet tie '+j,iron,224.5,173,z,2.9,1,.65)
    line('Outlet line '+j,[[226.6,172,z],[226.6,169,z],[x,169,z],[x,169,158-j],
      [x,y,158-j],[186,y,158-j],[186,y,162]])
    returns.push(d=>{
      pad.position.y=179.25-d
      core(coreRod,174,179-d,'y')
      pad.material=d===2?amber:copper
    })
  }
  box('Outlet rack',iron,222.5,173,185.5,1,2,12)
  box('Outlet stay',iron,222.5,176.5,185.5,1,5,1)

  // A row of pilot-line terminals on the rear side of the reduction
  // case. The row-index spindles enter the other side of this case.
  const send=[]
  function route(id,path){
    const i=pilots.indexOf(id),x=200.15+2.6*i
    // The clutch tubes cross this space at even heights.
    const [a,h]=path.at(-1),z=309+i*4,y=371+i*2
    line('Pilot line '+id,[...path,[a,h,z],[a,y,z],[x,y,z],[x,266,z],[x,266,194.75],[x,242.5,194.75]])
  }
  for(const [name,x] of [['sign',-211],['order',-197]]){
    const shoe=box('Pilot shoe '+name,copper,x,286,183.6,.6,.6,.8)
    const push=pin('Pickup '+name,steel,0,286,183.6,.15,1,0)
    route(name,[[x+5,286,183.6],[x+6,286,183.6]])
    send.push(inputs=>{
      shoe.position.x=x+(inputs?.[name]??0)
      core(push,shoe.position.x+.3,x+5,'x')
    })
  }
  const tab=box('Counter tab',rim,0,0,65.0375,.35,.3,1.925)
  const blade=box('Counter blade',copper,0,139,66.2,.35,260,.4)
  const push=pin('Pickup counter',steel,0,268,66.2,.12,1,0)
  // Rise above the comparator bridge.
  route('counter',[[-337,268,66.2],[-338,268,66.2],[-338,273,66.2]])
  const rod=pin('Pickup decade',steel,-24,0,71.7,.16,1)
  // Pass in front of the bearing plate and over the flywheel.
  route('decade',[[-24,3,71.7],[-24,2,71.7],[-22,2,71.7],[-22,2,84],[-22,7,84]])
  route('width',[[-131.107,285,180]])
  for(const [name,x,side] of [['guard',-246,-244],['minus',-264,-266]]){
    const pull=pin('Pickup '+name,steel,x,300,0,.18,1,2)
    const stud=pin('Trip toe '+name,copper,x,300,0,.45,.5,2)
    const tail=pin('Trip tail '+name,steel,x,300,0,.14,1,2)
    // Step aside from the bell tube and the draw cam.
    route(name,[[x,300,44],[x,300,47],[side,300,47]])
    send.push(inputs=>{
      const gate=inputs?.[name]?.gate??0
      stud.position.z=41-3*gate
      core(pull,36,stud.position.z-.25)
      core(tail,stud.position.z+.25,44)
    })
  }
  const home=pin('Home pilot',steel,140,0,147,.16,1)
  const rail=pin('Early pilot',steel,159,0,116.5,.16,1)
  // The supervising barrel holds each pilot up by its sleeve until the
  // stroke may enter the Mill.
  const held=[collar('power','Home collar',brass,140,0,147,.6,.16,4.2,1),collar('power','Early collar',brass,159,0,116.5,.6,.16,4.2,1)]
  route('entry',[[140,68,147],[140,70,147],[135,70,147]])
  route('advance',[[159,331,116.5],[159,343,116.5]])
  return (f,inputs)=>{
    const {valve,dogs}=f.drive
    keys.forEach((set,j)=>set(f.keys?.[j]??0))
    for(const set of taps)set(valve)
    beam.position.z=toe.position.z=190-valve.travel
    toe.position.y=181.5-2*valve.engage
    returns.forEach((move,i)=>move(dogs[i]))
    for(const move of send)move(inputs)
    tab.position.x=blade.position.x=-327.55+(inputs?.counter??0)
    tab.position.y=(inputs?.head??11)+.65
    core(push,-337,blade.position.x-.175,'x')
    core(rod,3,8+(inputs?.decade??0),'y')
    // Alone on the bench nothing holds the pilots up.
    const fall=inputs?.fall??{entry:f.register.drops[0]===0?f.register.depth:0,mill:f.drive.rails[0]},low=[60.3-fall.entry,323.5-fall.mill]
    core(home,low[0],68,'y')
    core(rail,low[1],331,'y')
    held.forEach((o,i)=>{o.position.y=low[i]+[4.7,4.5][i]})
  }
}
