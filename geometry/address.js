// [CONCEIVED] The Store selector. Feelers in front of the variable pins and
// the slides of the number card pull notched bars along the top of the
// Store. One sprung plate enters and puts its lug over its own selector
// rod. Digit stops stand at the right-hand end. Coordinates in mm in the
// installed machine; depth `a` is measured backwards from the origin.
import * as T from 'three'
import {columns} from '../core/program.js'
import {plates,size,flat,snail,pressBar} from '../core/address.js'
import {delivered,travel,cardStroke} from '../core/card-drive.js'
import {laneOf,lanes} from '../core/number.js'
import {pitch,tooth} from '../core/contact.js'
import {height,signRow} from '../core/transmission.js'
import {outlets} from './card-drive.js'
import {kit,toothed} from './kit.js'

const pi=Math.PI
export const order=['code.0','code.1','code.2','code.3','code.4','index','tens','units','turns']
export const barY=Object.fromEntries(order.map((k,j)=>[k,309+5*j]))
export const way=k=>k==='index'?-1:1 // the index bar is pulled to the left
const column=id=>48*(columns.indexOf(id)-8)
export const plateX=p=>column(p.column)+('tens' in p.teeth?-2.5:'index' in p.teeth?2.5:'turns' in p.teeth?7.5:-7.5)
export const stations=[-400,-264,-120,24,168,312,400]
export const spine={front:113.8,back:111,tip:117.2,bars:117.5}
export const bank={x:516,z:-82,face:455.53,out:8.5}
export const wordX=w=>268.2+2.4*w
export const rowY=i=>138.5-3.45*i

export const path=points=>{
  const p=new T.Path()
  points.forEach(([x,y],i)=>p[i?'lineTo':'moveTo'](x,y))
  p.closePath()
  return p
}
export const rect=(x0,y0,x1,y1)=>path([[x0,y0],[x0,y1],[x1,y1],[x1,y0]])
export const round=(x,y,r)=>path(Array.from({length:24},(_,i)=>[x+r*Math.cos(-i*pi/12)/Math.cos(pi/24),y+r*Math.sin(-i*pi/12)/Math.cos(pi/24)]))
export function extrude(points,depth,holes=[]){
  const s=new T.Shape()
  points.forEach(([x,y],i)=>s[i?'lineTo':'moveTo'](x,y))
  s.closePath();s.holes.push(...holes)
  return new T.ExtrudeGeometry(s,{depth,bevelEnabled:false,curveSegments:8}).translate(0,0,-depth/2)
}
// A plate across the machine: [depth a, y], thickness along X.
export const across=(points,depth,holes)=>extrude(points,depth,holes).rotateY(pi/2)
// A bar along the machine: [x, depth a], thickness along Y.
export const along=(points,depth,holes)=>extrude(points,depth,holes).rotateX(-pi/2)

// The bar is cut from the same table which the solver reads.
function notched(k){
  const cuts=plates.filter(p=>k in p.teeth).map(p=>plateX(p)-way(k)*p.teeth[k]).sort((a,b)=>a-b)
  const f=spine.bars,w=size.notch/2,points=[[-404,123.5],[-404,f]]
  for(const x of cuts)points.push([x-w,f],[x-w,121.3],[x+w,121.3],[x+w,f])
  points.push([404,f],[404,123.5])
  return along(points,3)
}
function blade(p){
  const {front:f,back:b,tip}=spine,top='turns' in p.teeth?362:357,out=[[b,299.5],[f,299.5]]
  for(const k of order)if(k in p.teeth)out.push([f,barY[k]-1],[tip,barY[k]-1],[tip,barY[k]+1],[f,barY[k]+1])
  out.push([f,top],[b,top])
  // A ledge carries the spring of the lug. Two tails run in the combs behind.
  out.splice(2,0,[f,306.5],[115.3,306.5],[115.3,307.2],[f,307.2])
  for(const y of [348,305])out.push([b,y+1],[106,y+1],[106,y-1],[b,y-1])
  return across(out,size.plate)
}
// Rack with sloping teeth on the side of greater z.
function rack(length,step,width,h=1.1){
  const n=Math.floor(length/step),out=[[0,width/2],[0,-width/2]]
  for(let i=0;i<n;i++)out.push([step*(i+.14),-width/2],[step*(i+.39),-width/2-h],[step*(i+.61),-width/2-h],[step*(i+.86),-width/2])
  out.push([length,-width/2],[length,width/2])
  return out
}

export function buildAddress(m){
  const {brass,steel,rim,copper,iron,amber}=m
  const k=kit('Store selector',m),{root,parts,piece,block,rod,collar,swing,spring,line}=k
  root.userData.installed=true
  const fix=(...a)=>block('fixed',...a),moves=[]
  // Visible wire between a moving pin and the mouth of its sheath.
  function wire(id,axis,mouth,at,r=.25){
    const o=rod('line.'+id,'Wire '+id,rim,...at,r,1,axis)
    return p=>{o.position.setComponent(axis,(p+mouth)/2);o.scale.y=Math.max(.01,Math.abs(mouth-p))}
  }
  const ferrule=(id,at,axis)=>collar('fixed','Ferrule '+id,brass,...at,1,.4,2,axis)
  const conduit=(id,points,mat=steel)=>line('fixed','Sheath '+id,points,.45,3,mat)

  // Frame on the top rail of the Store.
  const slots=[...order.map(j=>rect(117.4,barY[j]-1.6,123.6,barY[j]+1.6)),rect(118.8,301.2,121.6,305.3),
    rect(113.7,352.9,120.2,356.1),rect(113.7,358.9,120.2,361.6),round(119.5,366,1.5),round(114.8,373,1.5)]
  for(const [i,x] of stations.entries()){
    const foot=i&&i<6?294.5:301
    piece('fixed','Selector frame '+i,across([[98,foot],[98,378],[128,378],[128,298.5],[117.4,298.5],[117.4,foot]],2,slots),iron,x,0,0)
  }
  const slotted=y=>{
    const out=[[-400,103],[-400,110.4]]
    for(const x of plates.map(plateX).sort((a,b)=>a-b))out.push([x-.66,110.4],[x-.66,104.5],[x+.66,104.5],[x+.66,110.4])
    out.push([400,110.4],[400,103])
    return piece('fixed','Plate comb '+y,along(out,3),brass,0,y,0)
  }
  slotted(305);slotted(348)
  fix('Spring rail',iron,0,330,-100.5,800,3,1)
  fix('Rear rail',iron,11.5,365.5,-129,887,3,2)

  // Notched bars.
  const slide={}
  for(const j of order){
    const o=piece('bar.'+j,'Bar '+j,notched(j),j==='turns'?copper:j==='index'?brass:steel,0,barY[j],0)
    slide[j]=[o]
    const s=way(j),reach={index:9.6,tens:21,units:21}[j]??4,x=s*(404+reach/2+.6)
    if(j==='turns')continue
    // The button of the wire can leave its eye, but cannot pass it.
    slide[j].push(block('bar.'+j,'Bar cage '+j,steel,x,barY[j],-122.9,reach+1.2,2,1),
      ...[-1,1].map(q=>block('bar.'+j,'Bar eye '+j+' '+q,steel,s*(404+reach+.6),barY[j]+q*.95,-120.6,1.2,1,5.2)))
    const push=spring('spring.'+j,'Bar spring '+j,0,barY[j],-126,0,.9)
    const at=j==='units'?370:384 // a figure moves the units bar up to 18 mm
    const lug=block('bar.'+j,'Bar lug '+j,brass,s*at,barY[j],-125,1.2,2,4)
    slide[j].push(lug)
    const stop=s*396
    fix('Spring stop '+j,iron,s*397.55,barY[j],-126,3.1,3,5)
    moves.push(f=>{const x=s*(at+.6+f.shifts[j]);push(Math.min(x,stop),Math.max(x,stop))})
  }
  moves.push(f=>{for(const j of order)for(const o of slide[j])o.position.x=(o.userData.home??=o.position.x)+way(j)*f.shifts[j]})

  // Plates with their springs and sliding lugs.
  const sheets=plates.map(p=>{
    const x=plateX(p),B='plate.'+p.id,n=' '+p.id
    const o=piece(B,'Plate'+n,blade(p),'tens' in p.teeth?copper:'index' in p.teeth||'turns' in p.teeth?rim:brass,x,0,0)
    const lug=[block('lug.'+p.id,'Lug'+n,amber,x,300.5,-115.75,size.plate,3.3,3.9)]
    const lift=spring('lugSpring.'+p.id,'Lug spring'+n,x,0,-114.7,1,.5)
    const push=spring('plateSpring.'+p.id,'Plate spring'+n,x,330,0,2,.9)
    return (f,drop)=>{
      const z=-(f.inside.includes(p.id)?f.depth:Math.min(.25,size.entry*(1-f.bail)))
      o.position.z=z
      const down=f.inside.includes(p.id)&&f.depth===size.entry?Math.max(0,drop-.35):0
      for(const q of lug){q.position.z=-115.75+z;q.position.y=300.5-down}
      lift(302.15-down,306.5);parts.get('Lug spring'+n).position.z=-114.7+z
      push(-111+z,-101)
      return down
    }
  })
  // Each selector rod has a broad cap, so four plates can reach it.
  const caps=columns.map(id=>block('cap.'+id,'Selector cap V'+id,brass,column(id),297.75,-120,17.5,1.5,3))

  // Press bar, its lifting links and rock shaft.
  const press=block('pressBar','Press bar',steel,0,303.75,-120.2,802,2.5,2.6)
  const P=swing('pressShaft',0,366,-119.5),B=swing('bailShaft',0,373,-114.8)
  P.rod('Press shaft',steel,14.5,0,0,1.5,857,0);B.rod('Bail shaft',steel,14.5,0,0,1.5,861,0)
  const links=[-300,-132,132,300].map((x,i)=>{
    P.block('Press arm '+i,copper,x,0,-3.4,1.2,1.4,5.2)
    P.rod('Press pin '+i,steel,x+.9,0,-5.5,.4,3,0)
    const o=[block('pressBar','Press link '+i,steel,x+2.2,334.5,-125,1,64,1.6),block('pressBar','Press foot '+i,steel,x+2.2,303.4,-123.4,1,1.8,4.8)]
    return o
  }).flat()
  const lifts=[-396,-128,128,284].map((x,i)=>{
    B.block('Bail arm '+i,copper,x,-7.8,0,1.2,13.2,1.4)
    B.rod('Bail pin '+i,steel,x+.9,-15.5,0,.4,3,0)
    B.block('Bail toe '+i,copper,x,-14.9,0,1.2,2.2,1)
    return [-1,1].map(s=>block('bail','Bail fork '+i+' '+s,brass,x+2.2,357.4,-116+s*.9,1,2.8,.8)).concat(block('bail','Bail step '+i,brass,x+2.2,355.9,-116,1,.8,2.6))
  }).flat()
  const bail=[block('bail','Bail bar',steel,0,354.5,-115.05,802,3,2.5),...lifts]
  moves.push((f,drop)=>{
    press.position.y=303.75-drop
    for(const o of links)o.position.y=(o.userData.home??=o.position.y)-drop
    P.g.rotation.x=-Math.asin(drop/5.5)
    const z=-size.entry*(1-f.bail)
    for(const o of bail)o.position.z=(o.userData.home??=o.position.z)+z
    B.g.rotation.x=Math.asin((1.2-z)/15.5)
    let sunk=null
    for(const [i,move] of sheets.entries()){const d=move(f,drop);if(d)sunk=plates[i].column}
    caps.forEach((o,i)=>{o.position.y=297.75-(columns[i]===sunk?Math.max(0,drop-size.play):0)})
  })
  // End arms, each pulled forward by its own wire. The button bears on the
  // flat back of the arm at a fixed height, so its place follows the angle.
  const bailArm=14.6,behind=(z,len,a)=>z-len*Math.tan(a)-.7/Math.cos(a)-.4*Math.tan(Math.abs(a))-.42
  const ends=[['nmBail',B,405,373-bailArm],['adBail',B,409,373-bailArm],['stPress',P,413,349.8]].map(([id,shaft,x,y])=>{
    const top=shaft===B?373:366,len=top-y
    for(const s of [-1,1])shaft.block('End arm '+id+' '+s,copper,x+s*.8,-len/2-1,0,.8,len+2,1.4)
    const o=block('line.'+id,'Wire button '+id,brass,x,y,0,2.4,.8,.8)
    const w=wire(id,2,-105.4,[x,y,0]);ferrule(id,[x,y,-105.6],2)
    return [id,o,w]
  })
  // The restore lug lets the hold arm reach the press shaft.
  const hold=swing('holdArm',0,366,-119.5)
  hold.collar('Hold hub',brass,425,0,0,2.4,1.5,2,0);hold.block('Hold arm',copper,425.6,-8,0,1.6,12.4,1.4)
  hold.block('Hold pad',copper,423.7,-15.6,0,2.8,1.6,1.4)
  P.block('Dog arm',copper,417,-8.2,0,1.6,16.4,1.4);P.block('Dog bridge',copper,417,-15.6,2.4,1.6,1.6,5.8);P.block('Dog toe',copper,420.2,-15.6,4.9,8,1.6,1.4)
  // The lug rides on the toe of the dog. A fork below moves it aside.
  const ride=swing('restore',420.6,366,-119.5)
  ride.block('Restore lug',amber,0,-15.6,2.45,2,1.8,3.4);ride.block('Lug hook',amber,0,-14.4,3.5,2,.7,5.5)
  ride.block('Lug lip',amber,0,-15.15,5.95,2,2.2,.6);ride.block('Lug tail',amber,0,-17.7,2.45,2,2.6,2)
  const stem=[-1,1].map(s=>block('restore.slide','Restore finger '+s,steel,420.6+s*1.35,347.6,-115.7,.6,1.6,4.6))
  stem.push(block('restore.slide','Restore slide',steel,426.8,346.4,-116,16.6,.8,1.4),block('restore.slide','Restore spring lug',steel,434.6,346.4,-115,1,1.6,3))
  piece('fixed','Restore guide',across([[113.6,344.6],[113.6,358.4],[121,358.4],[121,347],[117.6,347],[117.6,344.6]],2,[rect(115.2,345.9,116.8,346.9)]),iron,430,0,0)
  const back=spring('restore.spring','Restore spring',0,346.4,-114.2,0,.6)
  fix('Restore stop',iron,441,347.1,-114.2,1.2,4.4,2);fix('Restore stop arm',iron,435.6,348.6,-114.2,12,1.4,2)
  piece('fixed','Shaft hanger',across([[111,358],[111,378],[131,378],[131,358]],2,[round(119.5,366,1.5),round(114.8,373,1.5)]),iron,430,0,0)
  collar('fixed','Shaft collar',brass,427.85,366,-119.5,3,1.5,2.4,0)
  const holdPull=[block('line.stHold','Wire button stHold',brass,425.6,350.4,0,2.4,.8,.8),wire('stHold',2,-105.4,[425.6,350.4,0])]
  for(const s of [-1,1])hold.block('Hold fork '+s,copper,425.6+s*.8,-15.6,0,.8,2.8,1.4)
  ferrule('stHold',[425.6,350.4,-105.6],2)
  fix('Front plate',iron,412.5,353.5,-103.8,27,13,1.2);fix('Front plate arm',iron,402,353.5,-100,4,13,8)

  // Ferrules for the wires which come in from the right.
  const right=['code.0','code.1','code.2','code.3','code.4','tens','units']
  fix('Line plate',iron,452,330,-124.6,2,72,2);fix('Line plate arm',iron,452,365.5,-126.5,2,3,5.8)
  const rightWires=right.map(j=>{
    ferrule(j,[452,barY[j],-119.8],0);fix('Ferrule arm '+j,iron,452,barY[j],-122.3,1.6,1.6,3.2)
    const o=block('line.'+j,'Wire button '+j,brass,0,barY[j],-119.8,.8,1.6,1.6)
    return [j,o,wire(j,0,451.8,[0,barY[j],-119.8])]
  })
  ferrule('restore',[452,346.4,-116],0);fix('Ferrule arm restore',iron,452,346.4,-120.3,1.6,1.6,7)
  const restoreWire=wire('restore',0,451.8,[0,346.4,-116])
  // The index wire comes in from the left.
  fix('Index plate',iron,-423,349,-124,1.6,36,3);fix('Index plate foot',iron,-423,334,-121.8,1.6,1.6,3)
  fix('Index plate arm',iron,-423,366,-126.5,1.6,2,5)
  ferrule('index',[-423,334,-119.8],0)
  const indexButton=block('line.index','Wire button index',brass,0,334,-119.8,.8,1.6,1.6),indexWire=wire('index',0,-422.8,[0,334,-119.8])
  moves.push((f,drop,t)=>{
    const hAd=f.pull.adBail,hNm=f.pull.nmBail,hP=f.pull.stPress,hH=f.pull.stHold
    for(const [id,o,w] of ends){
      // Pins on the end arms swing as the arms do; a slack wire waits.
      const p=id==='stPress'?behind(-119.5,16.2,-Math.asin(hP*size.press/5.5)):behind(-114.8,bailArm,Math.asin((1.2+size.entry*(1-(id==='adBail'?hAd:hNm)))/15.5))
      o.position.z=p;w(p)
    }
    hold.g.rotation.x=-Math.asin(hH*size.press/5.5)
    const q=behind(-119.5,15.6,-Math.asin(hH*size.press/5.5))
    holdPull[0].position.z=q;holdPull[1](q)
    const x=2.5*f.restore
    for(const o of stem)o.position.x=(o.userData.home??=o.position.x)+x
    ride.g.position.x=420.6+x;ride.g.rotation.x=P.g.rotation.x
    back(435.1+x,440.4);restoreWire(435.1+x)
    for(const [j,o,w] of rightWires){
      const reach={tens:21,units:21}[j]??4,x=404+reach-.5+f.pull[j];o.position.x=x;w(x)
    }
    const i=-(404+9.6-.5+f.pull.index);indexButton.position.x=i;indexWire(i)
  })

  // Ratchet which advances code 26 when its plate leaves.
  const kickBar=block('kick','Kick bar',steel,346,360.25,-115.3,112,2.3,2)
  const kickLink=[block('kick','Kick link',steel,352,362.6,-123.35,1.6,2.4,17.9),...[-1,1].map(s=>block('kick','Kick fork '+s,brass,352,360.6,-130.85+s*.95,1.6,1.8,.9))]
  const crank=new T.Group();crank.position.set(360,0,-130.85);root.add(crank)
  const C=o=>{crank.add(o);return o}
  C(rod('crank','Crank post',steel,0,355.7,0,1,16.3,1))
  C(block('crank','Crank upper arm',copper,-4,358,0,9,1.2,1.6));C(rod('crank','Crank pin',steel,-8,359.8,0,.5,3,1))
  C(block('crank','Crank lower arm',copper,0,349,2.4,1.6,1.2,6.4))
  const claw=block('kick.pawl','Kick pawl',amber,360,349,-124.45,.7,1.4,1.5)
  // The backing gear lifts both pawls by their ears.
  const ears=[block('kick.pawl','Kick pawl ear',amber,360,351.2,-124.5,.7,3,.9),block('hold.pawl','Hold pawl ear',amber,373,351.2,-124.5,.8,3,.9)]
  fix('Crank bracket',iron,360,365.4,-130.85,4,3,3.6);collar('fixed','Crank bush',brass,360,362.8,-130.85,2,1,2.4,1)
  fix('Hold pawl post',iron,373,357,-129,1.6,16,1.6);const keep=block('hold.pawl','Hold pawl',amber,373,349,-125.95,.8,1.4,4.5)
  const teeth=[...Array(4)].map((_,i)=>block('bar.turns','Ratchet tooth '+i,rim,358.7-2*i,349,-123.95,.7,2.4,.9))
  slide.turns.push(...teeth)
  const teeth2=[...Array(4)].map((_,i)=>block('bar.turns','Hold tooth '+i,rim,373.75-2*i,349,-123.95,.7,2.4,.9))
  slide.turns.push(...teeth2)
  const kickBack=spring('kick.spring','Kick spring',300,360.25,0,2,.8),homeTurn=spring('spring.turns','Bar spring turns',0,349,-126,0,.9)
  fix('Kick spring stop',iron,300,364,-103.6,2,9,1);fix('Kick spring arm',iron,305.4,367.5,-103.6,12.6,2,2)
  slide.turns.push(block('bar.turns','Bar lug turns',brass,384,349,-125,1.2,2,4));fix('Spring stop turns',iron,397.55,349,-126,3.1,3,5)
  moves.push(f=>{
    const d=f.kick
    kickBar.position.z=-115.3-d
    for(const o of kickLink)o.position.z=(o.userData.home??=o.position.z)-d
    const a=Math.asin(d/8);crank.rotation.y=-a
    claw.position.x=360-6.4*Math.sin(a)
    // Each pawl gives way when a tooth passes behind it.
    const lifted=(o,list)=>Math.max(f.pawls,list.some(t=>Math.abs(t.position.x-o.position.x)<.69)?1:0)
    claw.position.z=-130.85+6.4*Math.cos(a)-lifted(claw,teeth);keep.position.z=-125.95-lifted(keep,teeth2)
    ears[0].position.x=claw.position.x;ears[0].position.z=claw.position.z-.05;ears[1].position.z=keep.position.z+1.45
    kickBack(-114.3-d,-104.1);homeTurn(384.6+f.shifts.turns,396)
  })

  // Snail on the units drum of V3, with its feeler and multiplying lever.
  const s3=column(3),shape=[]
  for(let n=0;n<10;n++)for(const e of [-1,1]){
    const a=(n*36+e*18)*pi/180,r=flat(n)/Math.cos(pi/10)
    shape.push([r*Math.sin(a),r*Math.cos(a)])
  }
  const cam=piece('snail','Index snail',along(shape,1.2,[round(0,0,10.62)]),rim,s3,225,-106)
  const fx=s3-2.5
  const fy=225,L=-148
  const feeler=[rod('follower','Index feeler',steel,fx,fy,-132.4,.4,26.2,2),collar('follower','Feeler collar',brass,fx,fy,-137,1.2,.4,1,2),block('follower','Feeler bridge',brass,fx,fy,-145.4,2.8,1.4,.8),
    ...[-1,1].map(s=>block('follower','Feeler fork '+s,brass,fx+s*1.1,fy,L+.1,.6,1.4,4.6)),rod('follower','Feeler pin',steel,fx,fy,L,.35,2.8,0),block('follower','Feeler yoke',brass,fx,fy,L-2.4,2.8,1.4,.8)]
  const feelPush=spring('follower.spring','Feeler spring',fx,fy,0,2,.75)
  fix('Feeler post',iron,fx-6,124.5,-145,3,249,3);fix('Feeler foot',brass,fx-6,1.4,-145,8,2.8,8)
  fix('Feeler guide',iron,fx-2.6,fy,-130,3.4,3,1.6);fix('Feeler guide arm',iron,fx-6,fy,-136.7,3,3,14.6)
  fix('Feeler stop',iron,fx-2.6,fy,-141.9,3.4,3,1.2)
  collar('fixed','Feeler bush',brass,fx,fy,-130,1.3,.4,1.6,2);collar('fixed','Feeler rest',brass,fx,fy,-141.9,1.3,.4,1.2,2)
  // The lever makes four of one, so a small snail still spaces the notches.
  const lever=swing('indexLever',fx,fy-5,L)
  lever.rod('Index lever pivot',steel,-2.3,0,0,.7,7,0);lever.block('Index lever',copper,0,10.1,0,1,21.8,1)
  piece('fixed','Lever bracket',across([[-L-3,fy-7],[-L-3,fy-3],[-L+1.6,fy-3],[-L+1.6,fy-7]],2.4,[round(-L,fy-5,.7)]),iron,fx-5.4,0,0)
  const lineIn=[...[-1,1].map(s=>block('line.lever','Index fork '+s,brass,fx+s*1,fy+15,L-.6,.6,1.4,3)),rod('line.lever','Index pin',steel,fx,fy+15,L,.35,2.6,0),block('line.lever','Index yoke',brass,fx,fy+15,L-2.4,2.6,1.4,.8)]
  const leverWire=wire('lever',2,L-9.4,[fx,fy+15,0]),backWire=wire('hold',2,L-9.4,[fx,fy,0])
  piece('fixed','Feeler plate',extrude([[fx-8,fy-1.5],[fx-8,fy+16.5],[fx+1.5,fy+16.5],[fx+1.5,fy-1.5]],1.2,[round(fx,fy,.4),round(fx,fy+15,.4)]),iron,0,0,L-9.6);fix('Feeler plate arm',iron,fx-6,fy+20,L-3.8,3,3,12)
  ferrule('lever',[fx,fy+15,L-9.6],2);ferrule('hold',[fx,fy,L-9.6],2)
  // The bail shaft lets the feeler in while the plates are out.
  for(const s of [-1,1])B.block('Feeler arm '+s,copper,-404.6+s*.8,-8.25,0,.8,16.5,1.4)
  const armButton=block('line.feeler','Wire button feeler',brass,-404.6,373-bailArm,0,2.4,.8,.8),armWire=wire('feeler',2,-105.4,[-404.6,373-bailArm,0])
  fix('Left plate',iron,-405,357.5,-103.8,8,6,1.2);fix('Left plate arm',iron,-402,357.5,-100.5,3,6,6)
  ferrule('feeler',[-404.6,373-bailArm,-105.6],2)
  moves.push((f,drop,t,turn)=>{
    cam.rotation.y=turn
    const e=f.feeler // advance of the snail feeler
    for(const o of feeler)o.position.z=(o.userData.home??=o.position.z)+e
    feelPush(-141.3,-137.5+e)
    lever.g.rotation.x=Math.atan(e/5)
    for(const o of lineIn)o.position.z=(o.userData.home??=o.position.z)+4*e
    leverWire(L-2.8+4*e);backWire(L-2.8+e)
    const q=behind(-114.8,bailArm,B.g.rotation.x);armButton.position.z=q;armWire(q)
  })

  // Feeler carriage before the variable pins.
  for(const [i,x] of [259,325].entries()){
    // The legs stand outside the output desk.
    const leg=i?362:220
    fix('Carriage leg '+i,iron,leg,32,123.8,3,64,4.4);fix('Carriage foot '+i,brass,leg,1.4,123.8,8,2.8,10)
    fix('Carriage beam '+i,iron,(leg+x)/2,62.5,123.8,Math.abs(leg-x)+3,3,4.4);fix('Carriage post '+i,iron,x,107,123.8,2,90,4.4)
    fix('Carriage arm '+i,iron,x,145,123,2,4,22)
    fix('Step bearing '+i,iron,x,148.1,121.6,2,2.2,16)
    for(const [z,w] of [[114.95,.8],[118.5,2.1]])fix('Step cheek '+i+' '+z,iron,x,150.2,z,2,2.6,w)
    fix('Trip post '+i,iron,x,i?155.7:160,122,2,i?7.6:16,3)
    fix('Trip rest '+i,iron,x,154.55,122,2,.8,7.4)
    fix('Feel rod seat '+i,iron,x,144.9,135,2,3,2.4)
  }
  for(const z of [114,130])rod('fixed','Carriage rod '+z,steel,292,145,z,.9,68,0)
  const bored=(y0,y1,depth,r)=>extrude([[-2.5,y0],[-2.5,y1],[2.5,y1],[2.5,y0]],depth,Array.from({length:6},(_,i)=>round(0,rowY(i),r)))
  const car=[piece('carriage','Carriage block',across([[-110,142],[-110,148],[-134,148],[-134,142]],5,[round(-114,145,.95),round(-130,145,.95)]),brass,0,0,0),...[111,133].map(z=>piece('carriage','Feeler guide '+z,bored(118.7,142.1,2,.4),brass,0,0,z)),
    block('carriage','Pawl post',brass,0,154.9,122,1.6,13.8,1.6),block('carriage','Pawl beam',brass,0,153.6,122,1.6,1.2,9.8),block('carriage','Pawl cap',brass,0,161.6,122,1.6,.8,13)]
  for(const z of [116.4,127.6])for(const s of [-1,1])car.push(block('carriage','Pawl cheek '+z+' '+s,brass,s*.78,153.6,z+(z<122?.1:-.1),.6,1.2,1.6))
  const homeSpring=spring('carriage.spring','Home spring',0,145,130,0,1.35)
  // Both pawls hang over the trip bars and drop behind the teeth.
  const claws=[['step',116.4,119.6],['keep',127.6,124.4]].map(([n,z,b])=>[[block('pawl.'+n,'Carriage pawl '+n,amber,0,154.4,z,.9,6,1.2),
    block('pawl.'+n,'Pawl hook '+n,amber,0,156.9,(z+b)/2,.9,1,Math.abs(z-b)+1.4)],spring('pawlSpring.'+n,'Pawl spring '+n,0,0,z,1,.5)])
  const saw=(lead,length,n)=>{
    const out=[[lead,-1],[lead,1]]
    for(let i=0;i<n;i++)out.push([2+2.4*i,i?2:1],[2+2.4*i,1],[2.95+2.4*i,1])
    out.push([2+2.4*n,2],[2+2.4*n,1],[length,1],[length,-1])
    return extrude(out,2)
  }
  const stepBar=[piece('stepBar','Step bar',saw(-6.95,66,21),copper,260.95,150.2,116.4),block('stepBar','Step bar stop',copper,254.6,150.2,118.4,1,2,2.4)]
  piece('fixed','Keeper bar',saw(-2.95,65,21),steel,260.95,150.2,127.6)
  const stepBack=spring('stepBar.spring','Step spring',0,150.2,118.8,0,.7)
  ferrule('adStep',[330.4,150.2,116.4],0);fix('Step ferrule arm',iron,328,147.9,118.6,8,1.8,3);fix('Step ferrule foot',iron,330.4,148.7,117.6,1.6,1.6,3)
  const tripBar=[...[119.6,124.4].map((z,i)=>block('tripBar','Trip bar '+i,rim,290.5,155.65,z,73,1.5,1.2)),block('tripBar','Trip bridge',rim,254.6,155.65,122,1.4,1.5,6)]
  ferrule('varTrip',[254.6,164,122],1);fix('Trip ferrule arm',iron,256.8,167.4,122,6,1.4,2);fix('Trip ferrule web',iron,254.6,165.8,123.4,1.6,4,1)
  const comb=[piece('comb','Feeler comb',bored(119.3,141.1,1.5,.4),copper,0,0,158.75),block('comb','Comb riser',copper,0,142,158.75,3,2.4,3.1),
    ...[157.6,159.9].map((z,i)=>block('comb','Comb lip '+i,copper,0,144.6,z,3,3,.8))]
  const probes=Array.from({length:6},(_,i)=>{
    const y=rowY(i),B='feeler.'+i
    return [[rod(B,'Feeler '+i,steel,0,y,133.28,.35,55.5,2),block(B,'Feeler lug '+i,amber,0,y+.95,129.5,.8,1.5,1),collar(B,'Feeler shoulder '+i,brass,0,y,147.5,.9,.35,1,2),collar(B,'Feeler head '+i,brass,0,y,160,.9,.35,1,2)],
      spring('feelerSpring.'+i,'Feeler coil '+i,0,y,0,2,.65)]
  })
  const feelBar=[piece('feelBar','Feel bar',extrude([[-37.2,-1.5],[-37.2,1.5],[37.2,1.5],[37.2,-1.5]],1.5,[round(-33.4,0,.75),round(32.6,0,.75)]),steel,292.4,144.9,158.75)]
  const feelBack=[259,325].map((x,i)=>{rod('fixed','Feel rod '+i,steel,x,144.9,148.5,.7,28,2);return spring('feelSpring.'+i,'Feel spring '+i,x,144.9,0,2,1.2)})
  ferrule('adFeel',[328.4,144.9,134.5],2);fix('Feel ferrule arm',iron,327.4,146.4,134.5,3.4,1.2,2)
  // Rails take the lost motion of the feelers to the sheathed wires.
  const rails=Array.from({length:6},(_,i)=>{
    const y=rowY(i)+1.25
    for(const [n,x] of [261.6,322.4].entries())for(const s of [-1,1])fix('Rail land '+i+' '+n+' '+s,iron,x,y+s*.7,118.4,1.4,.45,5.6)
    ferrule('rail.'+i,[328.4,y,126.4],2)
    return [block('rail.'+i,'Code rail '+i,i===5?copper:steel,294.6,y,119,68.4,.9,2),wire('rail.'+i,2,125.6,[328.4,y,0])]
  })
  for(const [n,x] of [261.6,322.4].entries()){
    fix('Rail bracket '+n,iron,x,130.8,121.6,1.4,25,1);fix('Rail tie '+n,iron,n?323.4:260.8,130.8,122.4,1.6,25,1)
  }
  fix('Rail ferrules',iron,330.2,130.8,126.4,1.6,24,2);fix('Rail ferrule arm',iron,327.6,118.2,125,6.8,1.6,2.4)
  moves.push((f,drop,t,turn,trip)=>{
    const x=wordX(f.carriage)
    const put=(o,dx=0,dy=0,dz=0)=>{const h=o.userData.home??=o.position.clone();o.position.set(h.x+dx,h.y+dy,h.z+dz)}
    for(const o of car)put(o,x)
    homeSpring(x+2.5,324)
    // A pawl rides up the slope of each tooth and drops behind it.
    const climb=r=>r<.06||r>2.39?0:Math.min(1.02,(r-.05)/1.45+.02)
    const frac=(f.carriage-f.start)*size.word,back=(f.carriage-f.start-f.step)*size.word
    for(const [[o,spring],r] of [[claws[0],f.resting?0:back],[claws[1],f.resting?0:frac]]){
      const up=Math.max(climb(r),trip)
      for(const q of o)put(q,x,up)
      spring(157.4+up,161.2)
    }
    for(const n of ['step','keep'])parts.get('Pawl spring '+n).position.x=x
    for(const o of stepBar)put(o,2.4*f.step)
    stepBack(255.1+2.4*f.step,258)
    for(const o of tripBar)put(o,0,trip)
    const z=-travel.feel*f.feel
    for(const o of comb)put(o,x,0,z)
    for(const o of feelBar)put(o,0,0,z)
    for(const go of feelBack)go(136.2,158+z)
    probes.forEach(([o,coil],i)=>{
      const e=f.probe[i]
      for(const q of o)put(q,x,0,-e)
      parts.get('Feeler coil '+i).position.x=x
      coil(148-e,158+z)
      const p=i===5?2.5*f.restore:f.shifts['code.'+i]
      put(rails[i][0],0,0,-p);rails[i][1](120-p)
    })
    trainWires.adStep(326.95+2.4*f.step);trainWires.adFeel(158+z);trainWires.varTrip(156.4+trip)
  })
  const trainWires={adStep:wire('adStep.end',0,329.6,[0,150.2,116.4]),adFeel:wire('adFeel.end',2,135.4,[328.4,144.9,0]),varTrip:wire('varTrip.end',1,163.2,[254.6,0,122])}

  // Digit stops. Each figure on a number card sets one bar in the path of
  // its Store rack. The whole bank comes forward only while wheels are set.
  const B2='bank',s2=[],inBank=o=>{s2.push(o);return o}
  const rows=Array.from({length:signRow+1},(_,i)=>height(i)),{x:bx,z:bz}=bank
  fix('Annex',iron,529.5,-6,-50,153,12,160)
  for(const [i,x] of [502.6,529.4].entries())inBank(piece(B2,'Stop upright '+i,across([[75,6],[75,278],[99.5,278],[99.5,6]],2,
    rows.flatMap(y=>[rect(91,y-1.55,97.8,y+1.55),rect(84.7,y+2.75,87,y+4.25)])),iron,x,0,0))
  inBank(block(B2,'Stop base',iron,523.8,5.4,-88,46,2,26));inBank(block(B2,'Stop head',iron,523.8,278.6,-88,46,2,26))
  inBank(rod(B2,'Stop post',steel,bx,142,bz,1.4,273,1))
  inBank(piece(B2,'Stop ferrules',across([[81,6],[81,278],[89,278],[89,6]],1.6,rows.map(y=>round(86.28,y+3.5,.4))),brass,545,0,0))
  const wheels=rows.map((y,i)=>{
    const g=[inBank(piece('stopPinion.'+i,'Stop pinion '+i,toothed(10,10,2.2,1.8,1.55).rotateX(-pi/2),i===signRow?copper:brass,bx,y,bz)),
      inBank(piece('stopPinion.'+i,'Stop spur '+i,toothed(3.183,10,1.4,.9,1.55).rotateX(-pi/2),steel,bx,y+3.5,bz)),
      inBank(collar('stopPinion.'+i,'Stop sleeve '+i,brass,bx,y+1.95,bz,2.3,1.56,1.7,1))]
    inBank(collar(B2,'Stop rest '+i,brass,bx,y-1.6,bz,2.3,1.4,1,1))
    const bar=inBank(piece('stopRack.'+i,'Stop bar '+i,along(rack(80,pitch,4.6,1.8).map(([x,q])=>[x,q+95.35]),3),i===signRow?copper:steel,0,y,0))
    const small=inBank(piece('stopLine.'+i,'Stop slide '+i,along(rack(26,2,1.2,.9).map(([x,q])=>[x,q+86.28]),1.2),rim,0,y+3.5,0))
    const core=inBank(rod('stopLine.'+i,'Stop wire '+i,rim,0,y+3.5,-86.28,.25,1,0))
    const tail=rod('stopTail.'+i,'Stop tail '+i,steel,0,y+3.5,0,.45,1,0)
    return {g,bar,small,core,tail,y}
  })
  for(const [i,x] of [506,540].entries()){
    rod('fixed','Bank way '+i,steel,x,2.2,-92,.9,64,2)
    for(const z of [-125.5,-58.5])fix('Way block '+i+' '+z,iron,x,1.8,z,4,3.6,3)
    for(const z of [-98,-78])inBank(collar(B2,'Bank bush '+i+' '+z,brass,x,2.2,z,2.2,.9,4,2))
  }
  const bankBack=spring('bank.spring','Bank spring',540,2.2,0,2,1.5)
  rod('fixed','Top way',steel,bx,282,-92,.9,56,2);inBank(collar(B2,'Top bush',brass,bx,282,-88,2.4,.9,8,2))
  for(const z of [-120,-65])fix('Gantry hanger '+z,iron,bx,285.6,z,3,8.8,2)
  fix('Gantry rail',iron,bx,290.5,-92.5,3,3,57);fix('Gantry beam',iron,466,290.5,-102,104,3,4)
  inBank(block(B2,'Bank lug',brass,522,5.4,-101.6,2,2,1.4))
  ferrule('nmStops',[522,5.4,-114],2);fix('Bank ferrule post',iron,522,2.2,-114,2,4.6,2)
  const stopWire=wire('nmStops.end',2,-113.2,[522,5.4,0])
  piece('fixed','Line post',across([[75,0],[75,276],[83,276],[83,0]],2,rows.map(y=>round(81.2,y+3.5,.4))),iron,576,0,0)
  moves.push((f,drop,t)=>{
    const out=bank.out*(1-f.stops)
    for(const o of s2){const h=o.userData.home??=o.position.clone();o.position.z=h.z+out}
    wheels.forEach(({g,bar,small,core,tail,y},i)=>{
      const s=f.slides?.[laneOf(i)]??0,x=bank.face+pitch*(s-1)/2
      bar.position.x=x;small.position.x=494+s
      g.forEach((o,j)=>{o.rotation[j===2?'z':'y']=(j===1?.3924:.4709)-s/3.183})
      const a=520+s,b=544.6
      core.position.x=(a+b)/2;core.scale.y=b-a
      const z0=-86.28+out,z1=-82.08,dx=575-545.8
      tail.position.set((575+545.8)/2,y+3.5,(z0+z1)/2)
      tail.rotation.set(0,-Math.atan2(z1-z0,dx),-pi/2,'YZX');tail.scale.y=Math.hypot(dx,z1-z0)
    })
    bankBack(-124,-100+out);stopWire(-102.3+out)
  })

  // Wires from the nineteen slides of the number press.
  const laneX=i=>361+lanes[i]+.75
  piece('fixed','Slide ferrules',along([[333,104.2],[333,108],[389,108],[389,104.2]].map(([x,z])=>[x,-z]),1.4,lanes.map((_,i)=>round(laneX(i),-106.12,.4))),brass,0,166.7,0)
  for(const x of [334.5,387.5])fix('Slide ferrule foot '+x,iron,x,165.5,106,2.6,1.1,3)
  const slideWires=lanes.map((_,i)=>wire('slide.'+i,1,166.4,[laneX(i),0,106.12]))
  moves.push(f=>slideWires.forEach((w,i)=>w(164.7-(f.slides?.[i]??0))))

  // Routes of the sheaths, laid so that no two of them cross.
  for(let i=0;i<6;i++){
    const y=rowY(i)+1.25,z=150+1.2*i,x=456+1.2*i,Y=i===5?346.4:barY['code.'+i],end=i===5?-116:-119.8
    conduit('code '+i,[[328.4,y,127.2],[328.4,y,z],[x,y,z],[x,Y,z],[x,Y,end],[452.9,Y,end]],i===5?copper:steel)
  }
  lanes.forEach((_,i)=>{
    const x=laneX(i),z=120+1.2*(18-i),start=[[x,167.3,106.12],[x,175,106.12],[x,175,z]]
    if(i<2){
      const X=464+1.2*(1-i),Y=barY[i?'units':'tens']
      return conduit('slide '+i,[...start,[X,175,z],[X,Y,z],[X,Y,-119.8],[452.9,Y,-119.8]],copper)
    }
    const X=584+1.2*(18-i),y=height(i===2?signRow:18-i)+3.5
    conduit('slide '+i,[...start,[X,175,z],[X,175,-60],[X,y,-60],[X,y,-82.08],[577,y,-82.08]],i===2?copper:steel)
  })
  const [nb,ns,sp,sh,ab,as,af,vt]=['nmBail','nmStops','stPress','stHold','adBail','adStep','adFeel','varTrip'].map(id=>outlets[id])
  conduit('nmBail',[nb,[nb[0],nb[1],115],[nb[0],358.4,115],[405,358.4,-104.8]])
  conduit('stHold',[sh,[sh[0],sh[1],116.3],[sh[0],350.4,116.3],[425.6,350.4,116.3],[425.6,350.4,-104.8]])
  conduit('stPress',[sp,[sp[0],sp[1],117.6],[sp[0],349.8,117.6],[413,349.8,117.6],[413,349.8,-104.8]])
  conduit('adBail',[ab,[ab[0],ab[1],119],[ab[0],358.4,119],[409,358.4,119],[409,358.4,-104.8]])
  conduit('nmStops',[ns,[ns[0],ns[1],113.7],[ns[0],5.4,113.7],[605,5.4,113.7],[605,5.4,-124],[522,5.4,-124],[522,5.4,-114.8]])
  conduit('adStep',[as,[as[0],as[1],116],[as[0],160.4,116],[as[0],160.4,147.3],[333.4,160.4,147.3],[333.4,160.4,128],[333.4,150.2,128],[333.4,150.2,116.4],[331.2,150.2,116.4]])
  conduit('adFeel',[af,[af[0],af[1],117.3],[af[0],158.6,117.3],[af[0],158.6,146],[328.4,158.6,146],[328.4,158.6,128],[328.4,144.9,128],[328.4,144.9,133.7]])
  conduit('varTrip',[vt,[vt[0],vt[1],122],[vt[0],172,122],[254.6,172,122],[254.6,164.8,122]])
  conduit('index',[[fx,fy+15,L-10.6],[fx,fy+15,-162],[-429,fy+15,-162],[-429,334,-162],[-429,334,-119.8],[-423.8,334,-119.8]],brass)
  conduit('feeler',[[fx,fy,L-10.6],[fx,fy,-166],[-431,fy,-166],[-431,358.4,-166],[-431,358.4,-98],[-404.6,358.4,-98],[-404.6,358.4,-104.8]],brass)

  const rest={adBail:0,nmBail:0,stPress:0,stHold:0}
  return {root,parts,update(m,t,trip,pawls=0){
    const s=m.stroke,phi=t.phi,a=t.address
    if(!a)return
    const kind=cardStroke(s)
    const h=id=>kind?delivered(id,kind,phi,m.config.remove):0
    const slides=t.number?.slides
    const V3=s.axis==='V3'&&t.dest?t.dest[13]:s.from==='V3'&&t.source?t.source[13]:m.axes.V3.digits[13]
    const swing=a.bail,step=snail[Math.round(m.axes.V3.digits[13])]
    const f={...a,slides,start:s.address?.state.word??0,resting:a.kind==='rest',pawls,stops:h('nmStops'),feeler:Math.min(3.3*swing,.9+size.snail*step)}
    if(a.kind==='rest')f.start=f.carriage
    f.pull={...rest,...Object.fromEntries(Object.keys(rest).map(id=>[id,h(id)])),...a.shifts,tens:slides?.[0]??0,units:slides?.[1]??0,index:4*f.feeler-3.6}
    const drop=s.route?.store||s.setting?.store?pressBar(s.route?.store??s.setting.store,phi,m.config.remove):0
    for(const move of moves)move(f,drop,t,V3*tooth,trip)
  }}
}
