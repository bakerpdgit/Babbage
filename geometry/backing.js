// [CONCEIVED] The backing gear, hung below the card camshaft at the right.
// Wires from the last pins of the variable card slide noses into the path of
// two bars. The bars tip a rocker, whose three notches remember whether the
// cards run on, stop here or go back. Coordinates in mm, installed machine.
import * as T from 'three'
import {gear} from '../core/backing.js'
import {controls,controlWord} from '../core/program.js'
import {zeroBar,barStroke} from '../core/outputs.js'
import {travel} from '../core/card-drive.js'
import {kit} from './kit.js'
import {pivot,steepest,rockerAngle,buttonPush,barSide} from './rocker.js'
export {pivot,steepest} from './rocker.js'
import {across,along,extrude,round,wordX,rowY} from './address.js'

const pi=Math.PI
export const rows={exit:171,back:143,stop:126,limit:114,sweep:102,landB:171,landF:143}
export const left={plate:500,post:511,z:69.5},right={plate:533,post:521,z:60}
const judged=['exit','back','stop','limit','sweep'],landed=['landF','landB']
const clear={exit:58.7,back:58.7,stop:61,limit:61.5,sweep:61} // nose tips at rest

// The button bears on the fork at its lower edge, 4.5 mm above the pivot. The
// toe bears on the stem with its face, or with its corner once that has risen.
function forkAngle(push){
  let v=Math.atan(push/4.5)
  for(let i=0;i<6;i++)v=Math.atan((push-.6+.6/Math.cos(v))/4.5)
  return v
}
const toePush=v=>Math.min(6,7.1*Math.cos(v)-1.2*Math.sin(v))*Math.tan(v)+1.2/Math.cos(v)-1.2

export function buildBacking(m){
  const {brass,steel,rim,copper,iron,amber}=m
  const k=kit('Backing gear',m),{root,parts,piece,block,rod,collar,swing,spring,line}=k
  root.userData.installed=true
  const fix=(...a)=>block('fixed',...a),moves=[]
  const shift=(o,dx=0,dy=0,dz=0)=>{const h=o.userData.home??=o.position.clone();o.position.set(h.x+dx,h.y+dy,h.z+dz)}
  function wire(id,axis,mouth,at,r=.25,body='line.'+id){
    const o=rod(body,'Wire '+id,rim,...at,r,1,axis)
    return p=>{o.position.setComponent(axis,(p+mouth)/2);o.scale.y=Math.max(.01,Math.abs(mouth-p))}
  }
  const ferrule=(id,at,axis)=>collar('fixed','Ferrule '+id,brass,...at,1,.4,2,axis)
  const conduit=(id,points,mat=steel)=>line('fixed','Sheath '+id,points,.45,3,mat)

  // Frame between two posts of the card camshaft.
  for(const y of [186,161.5,131,122,104,91])fix('Gear rail '+y,iron,516.5,y,21,35,3,2)
  const wall=(side,y0,holes)=>piece('fixed','Gear wall '+(side===left?'left':'right'),
    across([[-72,y0],[-72,190],[-22,190],[-22,y0]],1.6,holes),iron,side.plate,0,0)
  wall(left,94,[...judged.map(j=>round(-63.1,rows[j]+3.1,.4)),round(-47,114,.4),round(-47,160,.4)])
  wall(right,98,landed.map(j=>round(-54.6,rows[j]+3.1,.4)))

  // The two bars hang on their levers and run on guide rods.
  function bar(id,name,x,z,lever,low){
    const o=[rod(id,name+' pin',steel,x,lever,69.5,.55,3.4,0),
      ...[-1,1].map(s=>block(id,name+' fork '+s,brass,x+s*1.35,lever-1.7,69.5,.7,5,1.6)),
      block(id,name+' bridge',brass,x,lever-4.6,(z+69.5)/2,3.4,.8,Math.abs(69.5-z)+2.4),
      block(id,name+' neck',steel,x,(lever-5+188.2)/2,z,1.6,lever-5-188.2,3),
      block(id,name,steel,x,(low+2.2+183.8)/2,z,1.6,183.8-low-2.2,3)]
    for(const y of [186,low]){
      o.push(collar(id,name+' bush '+y,brass,x,y,z,2.2,1,6,2))
      rod('fixed',name+' way '+y,steel,x,y,52,1,60,2)
    }
    return o
  }
  const judge=bar('judgeBar','Judge bar',left.post,left.z,197,91)
  const land=bar('landBar','Landing bar',right.post,right.z,202,131)

  // A wire slides each nose across its bar. The stud of the nose rides in
  // a channel, so the bar can carry the nose along without pulling the wire.
  const noses={}
  function nose(j){
    const side=landed.includes(j)?right:left,s=side===left?1:-1,y=rows[j],own=side===left?judge:land
    const B='nose.'+j,W='line.'+j,B0=side===left?'judgeBar':'landBar'
    const face=side.z-1.5,c0=side.post-s*6.4,z=face-(side===left?4.9:3.9),deep=side===left?10.4:8.4
    for(const q of [-1,1])own.push(block(B0,'Nose lip '+j+' '+q,brass,side.post,y+q*1.2,face-1.35,3,.8,2.7),
      block(B0,'Nose keeper '+j+' '+q,brass,side.post,y+q*.87,face-2.3,3,.5,.8))
    const tip=side===left?clear[j]:43.5,front=face-2.65,wide=side===left?.7:1
    const body=[block(B,'Nose tongue '+j,steel,c0+s*3,y,face-.9,7.6,1.6,1.6),block(B,'Nose block '+j,steel,c0+s*3.4,y,face-2.175,6.8,1,.95),
      block(B,'Nose '+j,amber,c0+s*6.4,y,(front+tip)/2,wide,1,front-tip),block(B,'Nose stud '+j,rim,c0,y+1.6,face-.9,1.6,1.6,1.4)]
    const ride=[...[-1,1].map(q=>block(W,'Channel '+j+' '+q,copper,c0+q*1.15,y+2.05,z,.6,1.5,deep)),
      block(W,'Channel roof '+j,copper,c0,y+3.1,z,2.9,.6,deep),collar(W,'Channel bush '+j,brass,c0,y+5,z,1.6,.6,2.4,0)]
    const wall=side.plate+s*.8,end=c0+s*(2.5+1.2)
    rod('fixed','Channel way '+j,steel,(wall+end+s*.8)/2,y+5,z,.6,Math.abs(end+s*.8-wall),0)
    collar('fixed','Channel stop '+j,brass,end+s*.4,y+5,z,1.3,.6,.8,0)
    const coil=spring(W+'.spring','Channel spring '+j,0,y+5,z,0,.95),core=wire(j,0,wall,[0,y+3.1,z])
    ferrule(j,[side.plate-s*1.8,y+3.1,z],0)
    noses[j]=(pull,out)=>{
      const x=s*(gear.wire-pull)
      for(const o of ride)shift(o,x)
      for(const o of body)shift(o,x,0,-out)
      const a=c0+x-s*1.2;coil(Math.min(wall,a),Math.max(wall,a));core(c0+x-s*1.45)
    }
  }
  for(const j of [...judged,...landed])nose(j)

  // A pin which passes the thrust on. It slides in its plate against a coil.
  function pin(j,x,y,rear,own){
    const B='pin.'+j,len=57-rear
    const o=[rod(B,'Thrust pin '+j,steel,x,y,rear+len/2,.4,len,2),collar(B,'Pin head '+j,amber,x,y,56.5,.7,.4,1,2),collar(B,'Pin ring '+j,brass,x,y,45.6,.8,.4,.8,2)]
    const coil=spring(B+'.spring','Pin spring '+j,x,y,0,2,.55),c=parts.get('Pin spring '+j)
    return (dx,push)=>{for(const q of o)shift(q,dx,0,-push);c.position.x=x+dx;coil(48,56-push)}
  }
  // Run-up latch: a plate with one pin for each way.
  const plate=(points,holes)=>extrude(points,2,holes)
  const latch=[piece('latch','Run-up latch',plate([[508,139],[508,175],[510.5,175],[511,174.6],[511.5,175],[511.75,175],[512.25,174.6],[512.75,175],[515,175],[515,139]],
    [round(511,171,.42),round(512.25,143,.42)]),copper,0,0,47)]
  for(const y of [165,149]){
    latch.push(collar('latch','Latch bush '+y,brass,511.5,y,44,2,.7,5,0))
    rod('fixed','Latch way '+y,steel,516.5,y,44,.7,31.4,0)
  }
  latch.push(block('latch','Latch lug',copper,505.1,164.8,47,5.8,1.2,1.6),block('latch','Latch hook',rim,502.9,163.2,47,.8,2.2,1.6),
    block('latch','Latch arm',copper,517.4,154.9,47,4.8,1.2,1.6),rod('latch','Latch roller',rim,519,157,47,.8,3,1))
  const pins={exit:pin('exit',511,171,40.8),back:pin('back',512.25,143,40.8)}
  // Its lever doubles the short throw of the zero bar.
  const lever=swing('latchLever',503.85,157,47)
  lever.collar('Latch lever hub',brass,0,0,0,1.2,.5,1.9,2)
  for(const s of [-1,1])lever.block('Latch lever '+s,copper,0,3.4,s*.65,.8,4.8,.5)
  lever.rod('Latch lever tip',rim,0,6,0,.5,1.8,2)
  rod('fixed','Latch lever pivot',steel,503.85,157,47.9,.5,4.8,2);fix('Lever holder',iron,502.7,157,49.65,3.8,2,1.4)
  const leverPull=[block('line.latch','Latch button',brass,504.65,160,47,.8,.9,.7)],leverWire=wire('latch',0,500.8,[0,160,47])
  ferrule('latch',[498.2,160,47],0)
  const click=[piece('latchClick','Latch click',extrude([[-.45,.8],[.45,.8],[.45,.45],[0,0],[-.45,.45]],1.2),amber,511,174.6,47),rod('latchClick','Click stem',steel,511,177.1,47,.5,3.4,1)]
  const clickPush=spring('latchClick.spring','Click spring',511,0,47,1,.75)
  collar('fixed','Click bush',brass,511,177.2,47,1.3,.5,1.2,1);fix('Click arm',iron,505.3,177.2,47,9,1.2,1.6);fix('Click seat',iron,506.6,182.5,47,11.6,1.6,2.4)
  // The wedge of the landing bar.
  land.push(block('wedge','Wedge arm',steel,518.4,157,60,3.6,2,2.4),piece('wedge','Reset wedge',along([[516.1,-59],[516.1,-49],[516.7,-49],[518.2,-52],[518.2,-59]],2),rim,0,157,0))

  // The rocker and its three notches.
  const R=swing('rocker',0,pivot.y,pivot.z)
  rod('fixed','Rocker axle',steel,516.5,pivot.y,pivot.z,1.2,31.4,0)
  for(const x of [502,528.4])collar('fixed','Rocker ring '+x,brass,x,pivot.y,pivot.z,2,1.2,1.4,0)
  R.collar('Rocker hub',brass,515.2,0,0,2.4,1.2,24.6,0)
  for(const s of [-1,1]){
    R.block('Rocker arm '+s,copper,510,s*9.4,0,4,14.2,2.4);R.block('Rocker pad '+s,rim,510,s*pivot.arm,.75,9,5,1.5)
    R.block('Landing arm '+s,copper,521,s*9.4,0,1.2,14.2,2.4);R.block('Landing pad '+s,rim,521,s*pivot.arm,.75,1.2,5,1.5)
  }
  const radius=a=>8-.7*Math.max(0,...[-1,0,1].map(i=>1-Math.abs(a-i*steepest)/(4.5*pi/180)))
  const spread=[...Array.from({length:21},(_,i)=>(i-10)*3.4*pi/180),...[-1,0,1].flatMap(i=>[-1,0,1].map(j=>i*steepest+j*4.5*pi/180))].sort((a,b)=>a-b)
  const sector=[[-2.2,-2],...spread.map(a=>[radius(a)*Math.cos(a),radius(a)*Math.sin(a)]),[-2.2,2]]
  R.g.add(piece('rocker','Rocker sector',across(sector,1.6,[round(0,0,1.2)]),rim,526.5,0,0))
  const runClick=[piece('runClick','Run click',across([[0,0],[.5,-.45],[1,-.45],[1,.45],[.5,.45]],1.4),amber,526.5,157,0),rod('runClick','Run stem',steel,526.5,157,-2.4,.6,2.8,2)]
  const runPush=spring('runClick.spring','Run spring',526.5,157,0,2,.8)
  collar('fixed','Run bush',brass,526.5,157,25.7,1.4,.6,1.2,2);fix('Run bush arm',iron,526.5,159.1,24,1.6,1.4,4.4);fix('Run spring seat',iron,526.5,158,21,3,6,2)

  // Halt bar and sweep bar: plates on two rods each, pushed by the judge bar.
  function plunger(id,name,y0,y1,at,pad){
    const ways=[505.5,516.5],o=[piece(id,name,extrude([[504.5,y0],[504.5,y1],[517.5,y1],[517.5,y0]],2,ways.map(x=>round(x,at,.8))),copper,0,0,42.5),
      block(id,name+' pad',rim,511,pad,49.75,1,1.6,12.5),block(id,name+' arm',copper,519.5,at,42.5,4.2,1.6,1.6)]
    const coils=ways.map((x,i)=>{
      o.push(collar(id,name+' bush '+i,brass,x,at,42.5,1.8,.8,6,2))
      rod('fixed',name+' way '+i,steel,x,at,35,.8,26,2);collar('fixed',name+' stop '+i,brass,x,at,46,1.5,.8,1,2)
      return spring(id+'.spring.'+i,name+' spring '+i,x,at,0,2,1.2)
    })
    const w=id==='haltBar'?'trip':'pawls',core=wire(w,2,57.2,[521,at,0])
    ferrule(w,[521,at,58],2);fix('Ferrule arm '+w,iron,527,at,58,10.4,1.4,1.4)
    return d=>{for(const q of o)shift(q,0,0,-d);for(const c of coils)c(22,39.5-d);core(43.3-d)}
  }
  const halt=plunger('haltBar','Halt bar',110,129,122,126),sweep=plunger('sweepBar','Sweep bar',100,106.5,104,102)
  // The index line of V3 draws one more pin aside while V3 shows 1 to 4.
  const home=[piece('pin.home','Home plate',plate([[506.5,111.2],[506.5,117.6],[513,117.6],[513,111.2]],[round(511,114,.42)]),copper,0,0,47)]
  for(const y of [110,118.8]){
    home.push(collar('pin.home','Home bush '+y,brass,509.5,y,47,1.2,.6,5,0));rod('fixed','Home way '+y,steel,508.9,y,47,.6,16.2,0)
  }
  collar('fixed','Home stop',brass,512.7,110,47,1.2,.6,1.2,0)
  const homePin=pin('home',511,114,44),homePush=spring('pin.home.return','Home spring',0,110,47,0,.9),homeWire=wire('home',0,500.8,[0,114,47])
  ferrule('home',[498.2,114,47],0)

  // Lines from the last pins of the variable card.
  const spots=controls.map(j=>{const i=controls.indexOf(j);return [j,wordX(controlWord+Math.floor(i/6)),rowY(i%6)]})
  const bored=(id,z,r,mat)=>piece('fixed',id,extrude([[309.6,118.4],[309.6,141],[315.6,141],[315.6,118.4]],1.4,spots.map(([,x,y])=>round(x,y,r))),mat,0,0,z)
  bored('Hook guide',130.8,.78,brass);bored('Hook ferrules',146.8,.4,iron)
  for(const z of [130.8,146.8])fix('Hook arm '+z,iron,320.8,120.1,z,10.4,2,1.4)
  fix('Hook bracket',iron,325,120.1,136.75,2,2,21.5)
  const hooks=spots.map(([j,x,y])=>{
    const bead=[rod('hook.'+j,'Hook '+j,steel,x,y,120.85,.2,31.9,2),rod('hook.'+j,'Hook bead '+j,amber,x,y,136.3,.48,1,2)]
    const W='line.'+j+'.hook',cage=[collar(W,'Hook collar '+j,brass,x,y,126.5,.7,.28,1,2),collar(W,'Hook cage '+j,copper,x,y,132.5,.7,.54,11,2),
      rod(W,'Hook cap '+j,brass,x,y,138.5,1.1,1,2)]
    const coil=spring(W+'.spring','Hook spring '+j,x,y,0,2,1),core=rod(W,'Hook wire '+j,rim,x,y,0,.25,1,2)
    return tips=>{
      const i=controls.indexOf(j),d=tips?.[6*controlWord+i]??0,p=Math.max(0,Math.min(gear.wire,d-gear.slack))
      for(const o of bead)shift(o,0,0,-d)
      for(const o of cage)shift(o,0,0,-p)
      coil(131.5,138-p);core.position.z=(139-p+146.1)/2;core.scale.y=7.1+p
    }
  })
  const order=['print','stop','back','exit','limit','sweep','landF','landB']
  const pass={exit:172,landB:172}
  // The print hook works a finger of the supervising barrel alone.
  for(const [j,x,y] of spots)if(j!=='print'){
    const z=163+1.2*order.indexOf(j),side=landed.includes(j)?right:left,s=side===left?1:-1
    const X=side===left?495:540,Y=rows[j]+3.1,q=pass[j]??Y,D=side===left?63.1:54.6
    conduit(j,[[x,y,147.6],[x,y,z],[X,y,z],[X,q,z],...(q===Y?[]:[[X,q,106],[X,Y,100]]),[X,Y,D],[side.plate-s*2.9,Y,D]],s>0?steel:copper)
  }

  // From the zero bar of the Mill to the lever of the run-up latch.
  const clip=block('line.latch.zero','Zero clip',brass,-271.9,110,62.1,.5,1.2,.8),zeroWire=wire('zero',0,-275.2,[0,110,62.1],.2,'line.latch.zero')
  ferrule('zero',[-276.2,110,62.1],0);fix('Zero ferrule arm',iron,-280.6,110,55.7,8.8,1.4,2.4);fix('Zero ferrule post',iron,-276.8,110,59.2,1.2,1.4,4.6)
  conduit('latch',[[-277.2,110,62.1],[-280,110,62.1],[-280,14,62.1],[-280,14,118],[-280,27,118],[-280,27,192],[-280,3,192],[475,3,192],[475,150,192],[475,150,47],[475,160,47],[497.1,160,47]],copper)
  // From the index bar of the Store selector to the home pin.
  ferrule('home.end',[452,334,-119.8],0);fix('Ferrule arm home',iron,452,334,-122.15,1.6,1.6,2.9)
  const indexEnd=wire('home.end',0,451.8,[0,334,-119.8],.25,'line.home.index')
  conduit('home',[[452.9,334,-119.8],[468,334,-119.8],[468,334,8],[468,114,8],[468,114,47],[497.1,114,47]],brass)

  // To the reversing bar of the variable chain. The fork of the rocker can
  // leave the button behind, so running on does not disturb the bar.
  for(const s of [-1,1])R.block('Reverse fork '+s,copper,517.5+s*.65,4.4,0,.7,4.6,2)
  const button=block('reverseLine','Reverse button',brass,517.5,161.3,37.5,2.2,1,.8),rearWire=wire('reverse',2,32.8,[517.5,161.3,0],.25,'reverseLine')
  ferrule('reverse',[517.5,161.3,32],2);fix('Reverse ferrule arm',iron,519.2,161.3,27.5,1.4,1.4,11)
  conduit('reverse',[[517.5,161.3,31],[517.5,161.3,26],[517.5,215,26],[244,215,26],[244,176.7,26],[244,176.7,53],[245.4,176.7,53]],copper)
  collar('fixed','Ferrule reversing bar',brass,246.4,176.7,53,1,.4,2,0)
  for(const s of [-1,1])fix('Reversing foot '+s,iron,247.7,176.5,53+s*2.2,4.2,1,1)
  fix('Reversing yoke',iron,246.4,176.5,53,1.4,1,5.4)
  const barWire=wire('reverse.end',0,247.4,[0,176.7,53],.2,'reverseLine.bar'),barPush=spring('reverseLine.spring','Reversing spring',0,176.7,53,0,.45)
  fix('Reversing stop',iron,263.3,177,53,.8,2,2.4)

  // To the lifter behind the two pawls of the moving address.
  const lifter=[rod('lifter','Lifter bar',steel,366.2,352,-121.6,.45,18,0),...[363.5,370].map((x,i)=>rod('lifter','Lifter stem '+i,steel,x,352,-128,.5,12.8,2)),
    block('lifter','Lifter yoke',brass,366.75,352,-134.9,8,1.6,1)]
  piece('fixed','Lifter hanger',extrude([[362.1,350.4],[362.1,364],[371.9,364],[371.9,350.4]],2,[round(363.5,352,.5),round(370,352,.5)]),iron,0,0,-129)
  ferrule('pawls.end',[366.75,352,-140],2);fix('Lifter ferrule post',iron,366.75,359.8,-140,2,13.6,1.6);fix('Lifter ferrule arm',iron,366.75,365.5,-134.8,2,2,9.6)
  const lifterWire=wire('pawls.end',2,-139.2,[366.75,352,0],.25,'line.pawls.end'),lifterPush=spring('lifter.spring','Lifter spring',366.75,352,0,2,.8)
  conduit('pawls',[[521,104,59],[521,104,110],[560,104,110],[560,352,110],[560,352,-150],[366.75,352,-150],[366.75,352,-140.9]])

  // To a second stop valve in the steam pipe.
  collar('valve.body','Stop valve body',brass,166,9,252,5,2.2,10,1)
  const stem=rod('valve.body','Stop valve stem',steel,166,9,258.8,.8,4,2)
  for(const s of [-1,1])fix('Valve cheek '+s,iron,166+s*1.9,12.5,261.55,.8,5.5,9.3)
  rod('fixed','Valve pivot',steel,166,14.2,263,.6,4.6,0)
  const V=swing('valve',166,14.2,263)
  V.collar('Valve hub',brass,0,0,0,1.3,.6,2,0);V.block('Valve lower arm',copper,0,-3.1,0,1.6,3.8,1.2);V.block('Valve toe',rim,0,-5.8,-.3,1.6,2.6,1.8)
  for(const s of [-1,1])V.block('Valve fork '+s,copper,s*.6,3.6,0,.5,4.8,1.2)
  const pull=block('line.trip.end','Valve button',brass,166,19.4,262,1.8,1.4,.8),valveWire=wire('trip.end',2,269.7,[166,19.4,0],.25,'line.trip.end')
  const stemPush=spring('valve.spring','Valve spring',166,9,0,2,1.15)
  ferrule('trip.end',[166,19.4,270.7],2);fix('Valve ferrule arm',iron,167.6,17,268.4,.8,5,6.6)
  conduit('trip',[[521,122,59],[521,122,100],[521,19.4,100],[521,19.4,284],[166,19.4,284],[166,19.4,271.7]])

  const rest={bar:0,land:0,pull:{},set:0,trip:0,pawls:0,run:0}
  return {root,parts,rocker:R.g,angle:0,pawls:0,update(machine,t){
    const s=machine.stroke,f=t.backing??rest,tips=t.held?.tips??t.reader?.tips
    // The zero bar throws the latch while it is still being tested.
    const thrown=s.kind==='zero'&&t.test?.slides?zeroBar(t.test.slides)/barStroke:0,set=Math.max(f.set,thrown)
    for(const o of judge)shift(o,0,0,-f.bar)
    for(const o of land)shift(o,0,0,-f.land)
    for(const j of judged)noses[j](f.pull[j]??0,f.bar)
    for(const j of landed)noses[j](f.pull[j]??0,f.land)
    // Thrust pins, and the rocker which they and the landing noses move.
    const dx=-gear.latch*set,full=j=>f.pull[j]===gear.wire
    for(const o of latch)shift(o,dx)
    const push=(j,on)=>full(j)&&on?Math.max(0,f.bar-1.7):0
    const a=push('exit',set===0),b=push('back',set===1)
    pins.exit(dx,a);pins.back(dx,b)
    const angle=this.angle=rockerAngle(f,s.landing?.run)
    R.g.rotation.x=-angle
    const z=pivot.z-radius(angle)
    runClick[0].position.z=z;runClick[1].position.z=z-2.4;runPush(22,z-3.8)
    const d=buttonPush(angle)
    button.position.z=37.5+d;rearWire(37.1+d)
    const over=barSide(angle);barWire(249.8+over);barPush(247.4,249.8+over)
    // Latch lever and click.
    const slope=Math.asin(thrown*barStroke/3)
    lever.g.rotation.z=slope
    shift(leverPull[0],-3*Math.sin(slope));leverWire(504.25-3*Math.sin(slope))
    const off=Math.min(Math.abs(dx),Math.abs(dx+gear.latch)),lift=.4*Math.min(1,off/.5)
    click[0].position.y=174.6+lift;click[1].position.y=177.1+lift;clickPush(178.8+lift,181.7)
    clip.position.x=-271.9+thrown*barStroke;zeroWire(-272.15+thrown*barStroke)
    // Stop and sweep.
    const trip=Math.max(0,f.trip),lift2=3*(f.pawls??0)
    halt(trip);sweep(lift2)
    const index=t.address?.shifts.index??0
    // A nose which has gone in keeps the pin from coming back.
    const draw=f.kind==='judge'&&full('limit')&&f.shift>0&&f.bar>4.5?Math.max(index,1.2):index
    for(const o of home)shift(o,-draw)
    homePin(-draw,f.halting&&full('limit')&&!f.shift?Math.max(0,f.bar-4.5):0)
    homePush(500.8,507-draw);homeWire(506.5-draw);indexEnd(404-index)
    hooks.forEach(h=>h(tips))
    for(const o of lifter)shift(o,0,0,-lift2)
    lifterWire(-135.4-lift2);lifterPush(-139,-135.4-lift2)
    this.pawls=Math.max(0,lift2-2)
    const shut=machine.steam?.tripped&&s.kind==='judge'?gear.push:trip,v=forkAngle(shut),toe=toePush(v)
    V.g.rotation.x=v
    pull.position.z=262+shut;valveWire(262.4+shut)
    const pushed=Math.max(0,toe-1);stem.scale.y=4-pushed;stem.position.z=258.8-pushed/2;stemPush(257,261.8-toe)
  }}
}
