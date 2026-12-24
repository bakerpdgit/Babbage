// [CONCEIVED] The discs of the reader shaft press on fingers, and the fingers
// on the plungers of the reduction case. A finger works only while its rail
// holds it under its disc. Two bails push the rails aside once a turn. The
// rear shaft has a bank of the same kind, drawn as its mirror image.
// Lengths in mm, installed machine. `stations` gives each disc along the shaft.
import * as T from 'three'
import {angleOf,throwAt} from '../core/heads.js'
import {crankAngle} from '../core/steam.js'
import {rails,fingers,bails,travel,stands,coupled,bolted} from '../core/spacers.js'
import {teeth} from '../core/keys.js'
import {cut} from './heads.js'
import {kit,weld} from './kit.js'
import {across,extrude,rect,round} from './address.js'

const pi=Math.PI,shaftY=311
// Where the blade of each key crosses the rails. Most stand over their plungers.
export const bladeX={operand:-167.5,write:-163,I:-158.5,compare:-154,count:-149.5,J:-140.5,test:-136,home:-131.5,draw:-127,parity:-120.5,
  subtract:-118,Q:-113.5,release:-109.5,signs:-194.5,guardP:-190,guardQ:-185.5,zero:-181}
// A blade is .5 thick. A rail which it holds back leans on it, .1 further in
// than the place where the bail parks the rail.
export const lean=.1
export const rod={y:301.25,z:162.9}
const row=(start,names)=>names.map((id,i)=>[id,start+4*i]),four=(id,start)=>row(start,['approach','capture','unclamp','erase'].map(k=>id+'.'+k))
export const stations=Object.fromEntries([
  ...row(-380,['index.0','home.0']),...row(-315,['index.1','home.1','read.left','read.right','beamLock','withdraw','centre']),
  ...row(-200,['index.2','home.2','index.3','home.3']),
  ...row(-359,['J.index','J.touch.0','J.touch.1','J.trip','J.park','J.unlock','J.retract','J.countUnlock','J.countRetract','J.countPark']),
  ...row(-70,['Q.index','Q.touch.0','Q.touch.1','Q.trip','Q.countUnlock','Q.countRetract','Q.countPark']),
  ['I.source',-280],['J.source',-272],['J.draw',-262],['A.draw',-256],['A.return',-248],['P.draw',-240],['P.return',-232],['Q.return',-224],
  ...four('I',-368),...four('J',-312),...four('A',-296),...four('P',-220),...four('Q',-92),['minus',-257.6],['round',-252.4]
])
// Depths are those of the reader shaft. A bank with `side` -1 is mirrored about
// the plane halfway to its own shaft. Each rail has its depth and its height.
const A=159.2,B=166.6,C=rod.z
export const banks={
  reader:{shaft:176,side:1,front:158.2,foot:172,base:288,top:297.3,left:-104,right:-87,stop:-76,ways:[296.2,292.7],
    // A frame carries every rail which passes it. A high one carries the rod too.
    frames:[[-385.5,'high'],[-366,'high'],[-319,'high'],[-286,'high'],[-245,'high'],[-218,'high'],[-183,'high'],[-144.5,'low'],[-104,'end'],[-87,'end'],[-76,'high'],[-42.5,'high']],
    rods:[[-386,-182.5],[-76.5,-42]],
    // The plates of the bails, and the levers which push them.
    push:{early:{plate:-97,lever:-96.1,cam:-92.1},late:{plate:-91,lever:-90.1,cam:-86.1}},
    lanes:{Isource:[A,289.2],Jsource:[A,290.6],compare:[A,292],finished:[A,293.4],testJ:[A,294.8],releaseJ:[A,296.2],
      Adraw:[B,289.2],Areturn:[B,290.6],countJ:[B,292],countQ:[B,293.4],Preturn:[B,294.8],testQ:[C,289.2],Pdraw:[C,290.6]}},
  rear:{shaft:16,side:-1,front:161.9,foot:173,base:290.3,top:298.2,left:-149,right:-132,stop:-121,ways:[296.9,294.7],
    frames:[[-372.5,'high'],[-352,'high'],[-316.5,'high'],[-280,'high'],[-262,'case'],[-244,'case'],[-224.5,'high'],[-204,'high'],[-171,'low'],[-149,'end'],[-132,'end'],[-121,'low'],[-96.5,'high'],[-75.5,'high']],
    rods:[[-373,-351.5],[-317,-279.5],[-261,-249],[-225,-203.5],[-97,-75]],
    push:{probes:{plate:-142,lever:-141.1,cam:-137.1},bolts:{plate:-136,lever:-135.1,cam:-131.1}},
    lanes:{signs:[B,291.6],zero:[B,293],round:[B,294.4],minus:[B,295.8],guardP:[C,291.6],guardQ:[C,293]}}
}
// The two ends of a rail. Each stands in a frame, past its last finger and its
// last blade.
export function ends(id,which=id in banks.reader.lanes?'reader':'rear'){
  const {frames,left,stop}=banks[which]
  const xs=Object.keys(rails[id].laws).map(f=>stations[f]),low=Math.min(...xs,left+5.5,...Object.keys(teeth[id]).map(k=>bladeX[k]-1.5)),high=Math.max(...xs,stop+2.8)
  return [Math.max(...frames.map(f=>f[0]).filter(x=>x<low-3))-.55,high>stop+2.8?Math.min(...frames.map(f=>f[0]).filter(x=>x>high))+3:high]
}
export const push={...banks.reader.push,...banks.rear.push}
// The trip of each stop bolt holds its rail by a tooth, at this place.
export const latches={round:{x:-247,y:294.4},minus:{x:-265,y:295.8}}
export const pivot=297.4,nose={x:4,y:shaftY-12-pivot}
const reach=Math.hypot(nose.x,nose.y)
export const swung=d=>Math.asin(nose.y/reach)-Math.asin((nose.y-d)/reach)
export const arm=travel/Math.sin(swung(1))
export const aside=(bail,phi)=>arm*Math.sin(swung(bails.follow(bail,phi)))
// The nose of a finger stands 13.1 mm out from the rod and .75 mm above it.
export const tip={y:shaftY-9-rod.y,z:176-rod.z}
const span=Math.hypot(tip.y,tip.z)
export const dipped=d=>Math.asin(tip.y/span)-Math.asin((tip.y-d)/span)
const under=rod.y-299.3,button=.35 // depth of the arm below the rod, radius of the button
export const pressed=d=>{const a=dipped(d);return rod.y-(under+button)/Math.cos(a)-tip.z*Math.tan(a)}

const gap=.07 // faces inside a welded solid stand this far off for the audit
const square=(z,y,r=.4)=>rect(-z-r,y-r,-z+r,y+r)
export function buildSpacers(m,which){
  const {brass,steel,rim,copper,iron,amber}=m,own=banks[which],{side,frames,left,right,stop,ways,lanes,front,foot,base,top}=own
  const K=kit(which==='reader'?'Reader spacers':'Rear spacers',m),{root,parts,piece,rod:bar,spring}=K,updates=[]
  root.userData.installed=true
  const Z=z=>side>0?z:own.shaft+176-z,turn=side>0?angleOf:crankAngle,facing=side*pi/2
  const box=(x0,y0,z0,x1,y1,z1)=>[new T.BoxGeometry(x1-x0,y1-y0,z1-z0),(x0+x1)/2,(y0+y1)/2,Z((z0+z1)/2)]
  const plate=(points,depth,holes)=>across(points.map(([z,y])=>[-Z(z),y]),depth,holes)
  const passing=x=>Object.keys(lanes).filter(id=>{const [a,b]=ends(id);return a<x&&b>x})
  const window=id=>square(Z(lanes[id][0]),lanes[id][1]),hole=(z,y,r)=>round(-Z(z),y,r)
  for(const [x,kind] of frames){
    const holes=passing(x).map(window)
    if(kind==='high')holes.push(hole(rod.z,rod.y,.45))
    if(kind==='end')holes.push(...ways.map(y=>hole(C,y,.35)))
    const horn=[[164.2,302.2],[161.7,302.2],...front<161.7?[[161.7,top]]:[]]
    piece('fixed','Spacer frame '+x,plate(kind==='case'?[[164,base],[foot,base],[foot,293],[167.6,top],[164,top]]:
      [[front,base],[foot,base],[foot,293],...kind==='high'?horn:[[167.6,top]],...kind==='high'&&front>161.7?[]:[[front,top]]],1,holes),iron,x,0,0)
  }
  own.rods.forEach(([a,b],i)=>bar('fixed','Finger rod '+i,steel,(a+b)/2,rod.y,Z(rod.z),.45,b-a,0))
  for(const y of ways)bar('fixed','Bail way '+y,steel,(left+right)/2,y,Z(C),.35,right-left+1,0)

  // One bar with a fork for each finger, a shoulder for the bail and one for the spring.
  const lengthy=Object.fromEntries(Object.keys(lanes).map(id=>{
    const {bail,laws}=rails[id],[z,y]=lanes[id],[a,b]=ends(id),face=own.push[bail].plate-.55,shapes=[box(a,y-.3,z-.3,b,y+.3,z+.3),
      box(face-.6,y-.55,z-.55,face,y+.55,z+.55),box(stop-1.3,y-.6,z-.6,stop-.5-gap,y+.6,z+.6)]
    for(const f of Object.keys(laws)){
      const x=stations[f]
      if(z!==C)shapes.push(box(x-.3,y-.3,Math.min(z,C-.3),x+.3,y+.3,Math.max(z,C+.3)))
      shapes.push([extrude([[-.3,y],[.3,y],[.3,298.3],[.8,298.3],[.8,300.6],[.46,300.6],[.46,299],[-.46,299],[-.46,300.6],[-.8,300.6],[-.8,298.3],[-.3,298.3]],.6),x,0,Z(C)])
    }
    // Beside each blade which it has to ask the rail carries a tooth. A tooth for
    // two windows hangs below the bar.
    for(const [k,{at:[p,q],within}] of Object.entries(teeth[id])){
      const x=bladeX[k]-.33-lean+travel
      shapes.push(within.length>1?box(x-.6,y-1.2,z+p,x,y,z+q):box(x-.6,y-.3,z+Math.min(p,0),x,y+.3,z+Math.max(q,0)))
    }
    if(latches[id]){const x=latches[id].x+travel-.3-gap;shapes.push(box(x-1,y-.3,z-1.2,x,y+.3,z))}
    const o=piece('rail.'+id,'Rail '+id,weld(shapes),['late','bolts'].includes(bail)?copper:brass,0,0,0)
    const coil=spring('railSpring.'+id,'Rail spring '+id,0,y,Z(z),0,.6)
    return [id,(p,phi)=>{
      const pushed=Math.min(travel,aside(bail,phi))
      const out=bail==='bolts'?bolted(id,p,phi)>0?pushed:travel:!stands(p,id)?Math.max(travel-lean,pushed):p.rails?.[id]==='kept'?0:pushed
      o.position.x=-out;coil(right+.5,stop-1.3-gap-out)
      return out
    }]
  }))
  // Each bail: a disc, a bell crank on the case and a sliding plate.
  for(const [i,[id,{plate:at,lever,cam}]] of Object.entries(own.push).entries()){
    const disc=K.camshaft('cam.'+id,'Bail cam '+id,bails,id,copper,cam,shaftY,own.shaft,1.5)
    disc.rotation.y=facing
    const g=new T.Group();g.position.set(lever,pivot,0);root.add(g)
    const crank=piece('lever.'+id,'Bail lever '+id,weld([
      [new T.CylinderGeometry(.5-gap,.5-gap,9,16).rotateX(pi/2),0,0,Z(174.5)],
      [extrude([[-.8,-.8],[nose.x+.6,-.5],[nose.x+.6,.3],[-.8,.8]],.8),0,0,own.shaft],
      [new T.CylinderGeometry(.08,.4,nose.y-gap-.2,12),nose.x,(nose.y-gap+.2)/2,own.shaft],
      box(-.4,-arm,170.2,.4,.6,171.2),[new T.CylinderGeometry(.4,.4,1,16).rotateX(pi/2),0,-arm,Z(170.7)]
    ]),rim,0,0,0)
    g.add(crank)
    for(const z of [173.9,178.4])piece('fixed','Bail bearing '+id+' '+z,extrude([[-.8,292.95],[.8,292.95],[.8,pivot+.8],[-.8,pivot+.8]],.8,[round(0,pivot,.5)]),iron,lever,0,Z(z))
    const slab=piece('plate.'+id,'Bail plate '+id,plate([[front,288.6],[171.4,288.6],[171.4,290],[167.8,290],[167.8,top],[front,top]],1,[
      ...passing(at).map(window),hole(C,ways[i],.36),hole(C,ways[1-i],i?.45:.95)]),amber,at,0,0)
    const back=spring('bailSpring.'+id,'Bail spring '+id,0,ways[i],Z(C),0,.62)
    updates.push(phi=>{
      const out=aside(id,phi)
      disc.rotation.z=angleOf(phi);g.rotation.z=-swung(bails.follow(id,phi))
      slab.position.x=at-out;back(left+.5,at-.5-out)
    })
  }
  const profiles={}
  const blade=[...Array.from({length:19},(_,i)=>{const a=(-43+i*(313/18))*pi/180;return [-1.4*Math.cos(a),1.4*Math.sin(a)]}),
    [0,-under],[-tip.z-.8,-under],[-tip.z-.8,-.95],[-tip.z-.4,-.95],[-tip.z,tip.y],[-tip.z+.4,-.95],[-1.1,-.95]]
  const finger=across(blade.map(([u,v])=>[side*u,v]),.8,[round(0,0,.45)])
  const plunger=weld([[new T.CylinderGeometry(button,button,3,14).rotateZ(pi/2),0,0,0],
    [new T.CylinderGeometry(.3,.3,7.2,12),0,-3.6,0],[new T.CylinderGeometry(.85,.85,.3,16),0,-.6,0]])
  for(const [f,{law,rail}] of Object.entries(fingers)){
    if(!lanes[rail])continue
    const x=stations[f],metal=f[1]==='.'&&side>0?copper:brass
    const disc=piece('cam.'+f,'Timing disc '+f,profiles[law]??=cut(law,-side),metal,x,shaftY,own.shaft)
    disc.rotation.order='YXZ';disc.rotation.y=pi/2
    disc.userData.journal={axis:0,r:10.5,bore:1.5}
    const lever=piece('finger.'+f,'Finger '+f,finger,rim,x,rod.y,Z(rod.z))
    const stem=piece('plunger.'+f,'Plunger '+f,plunger,steel,x-1,0,own.shaft)
    const coil=spring('spring.'+f,'Plunger spring '+f,x-1,0,own.shaft,1,.62)
    updates.push((phi,p,outs)=>{
      const lift=throwAt(law,phi),d=outs[rail]===0&&coupled(p,f)?lift:0,y=pressed(d)
      disc.rotation.z=turn(phi);disc.material=d>0?amber:metal
      lever.position.x=x-outs[rail];lever.rotation.x=side*dipped(d)
      stem.position.y=y;coil(293,y-.75-gap)
    })
  }
  function update(s,phi){
    const p={...s.probe??s.counter??s.reading??{},rails:s.rails??{},remove:s.reading?.remove??s.mill?.route.remove??[]},outs={}
    for(const [id,move] of Object.entries(lengthy))outs[id]=move(p,phi)
    for(const move of updates)move(phi,p,outs)
  }
  return {root,parts,update,bank:which}
}
