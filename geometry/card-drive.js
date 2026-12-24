// [CONCEIVED] Card camshaft above the three readers. Discs push tappets
// down through sliding spacers onto slotted levers. Coordinates in mm in
// the installed machine.
import * as T from 'three'
import {lugs,lugZ} from './orders.js'
import {disc,trains,travel,pinionRadius,delivered,spacer,barOf,cardStroke} from '../core/card-drive.js'
import {kit,toothed,ratchet} from './kit.js'
import {barSide,rockerAngle} from './rocker.js'

const pi=Math.PI
export const at={shaft:{y:267.5,z:77},pivot:217,index:{y:187,z:53}}
export const banks={operation:221,variable:291,number:361}
// x of the disc, pivot z, input arm a, output direction and length b.
export const layout={
  opReset:{x:198,pz:109.8,b:32.8*travel.reset/3,out:'down'},
  opPress:{x:209,pz:69.5,b:7.5*travel.press/3,out:'down',ends:[195,247]},
  opDetent:{x:221,pz:84.5,b:31.25,out:'down'},
  opRelease:{x:240,pz:97.14,b:14.77,out:'along'},
  index:{x:256,pz:84.5,b:-31.25,out:'along'},
  varPress:{x:279,pz:69.5,b:7.5*travel.press/3,out:'down',ends:[265,317]},
  varDetent:{x:291,pz:84.5,b:31.25,out:'down'},
  varTrip:{x:303,pz:69.5,b:7.5,out:'down'},
  railDown:{x:336.7,pz:69.5,b:2.5*travel.rail,out:'along',push:true},
  numPress:{x:349,pz:69.5,b:7.5*travel.press/3,out:'down',ends:[335,387]},
  numDetent:{x:361,pz:84.5,b:31.25,out:'down'},
  railTrip:{x:367,pz:69.5,b:7.5,out:'down'},
  pressTrip:{x:373,pz:69.5,b:7.5,out:'down'},
  railUp:{x:385.3,pz:69.5,b:2.5*travel.rail,out:'along',push:true},
  numIndex:{x:391,pz:84.5,b:-31.25,out:'along'},
  // These pull sheathed lines, see geometry/address.js.
  nmBail:{x:405,pz:69.5,b:2.5*travel.bail,out:'down',line:'bail'},
  nmStops:{x:415,pz:69.5,b:2.5*travel.stops,out:'down',line:'stops'},
  stPress:{x:427,pz:69.5,b:2.5*travel.seat,out:'down',line:'seat'},
  stHold:{x:449,pz:69.5,b:2.5*travel.seat,out:'down',line:'seat'},
  adBail:{x:471,pz:69.5,b:2.5*travel.bail,out:'down',line:'bail'},
  adStep:{x:481,pz:69.5,b:2.5*travel.step,out:'down',line:'step'},
  adFeel:{x:491,pz:69.5,b:2.5*travel.feel,out:'down',line:'feel'},
  // The backing gear hangs below these two, see geometry/backing.js.
  bkJudge:{x:511,pz:69.5,b:2.5*travel.judge,out:'down'},
  bkLand:{x:521,pz:69.5,b:2.5*travel.land,out:'down'},
  prPress:{x:541,pz:69.5,b:2.5*travel.print,out:'down',line:'print'} // see geometry/printer.js
}
// Mouths of the sheathed lines, on the front of the cam bed.
export const outlets=Object.fromEntries(Object.entries(layout).filter(([id,l])=>l.line||id==='varTrip')
  .map(([id,{x,b}])=>[id,[x,at.pivot-b,89.26]]))
const strokes=['card','number','load','address','read','write','judge','print']
const barsIn=stroke=>[...new Set(Object.keys(trains).filter(k=>trains[k].gate.includes(stroke)).map(k=>barOf(k,stroke)))]
const gates=Object.fromEntries([...new Set(strokes.flatMap(barsIn))].map(g=>[g,[g==='load'||g==='judge'?73:81,
  Object.keys(trains).filter(k=>trains[k].gate.some(s=>barOf(k,s)===g))]]))
const sides=id=>[...new Set(trains[id].gate.map(s=>gates[barOf(id,s)][0]))]
const twice=Object.keys(trains).filter(id=>sides(id).length>1) // two bars, one on either side

export function buildCardDrive(m){
  const {brass,steel,rim,copper,iron,amber}=m
  const k=kit('Card drive',m),{root,parts,piece,block,rod,collar,swing,spring,line}=k
  root.userData.installed=true
  const fix=(...a)=>block('fixed',...a)
  const moves=[]

  // Frame. The posts stand behind the prisms and carry the cam bed.
  for(const x of [188.5,268,326,398.5,500.5,530.5,551.5]){
    fix('Post '+x,iron,x,116.5,18,3,233,4)
    fix('Post foot '+x,brass,x,1.4,18,6,2.8,12)
    fix('Bed arm '+x,iron,x,230,49,3,5,66)
    fix('Standard '+x,iron,x,247.3,77,3,34.6,5)
    collar('fixed','Journal '+x,brass,x,at.shaft.y,at.shaft.z,3.4,1.5,3,0)
  }
  // The bed is two rails with a bored web under each tappet.
  for(const z of [71.5,82.5])fix('Bed rail '+z,iron,370,226.5,z,366,2,2)
  // A 1:1 spur pair on the crank extension feeds the flexible shaft.
  const spurs=[24,40].map((x,i)=>piece(i?'shaft':'crank','Card spur '+i,toothed(8,16,3,1.4,1.5),i?brass:steel,x,-52,404))
  rod('shaft','Card spur arbor',steel,40,-52,408,1.5,12,2)
  line('shaft','Card flexible shaft',[[40,-52,413],[40,-52,430],[571,-52,430],[571,-52,196],[571,267.5,196],[571,267.5,77],[553.6,267.5,77]],1.5,16)
  rod('shaft','Card shaft',steel,370,at.shaft.y,at.shaft.z,1.5,366,0)

  for(const [id,{x,pz,b,out,ends,push}] of Object.entries(layout)){
    const {cam,gate,bank}=trains[id],a=at.shaft.z-pz
    const wheel=k.camshaft('shaft','Cam '+id,disc,cam,gate[0]==='card'?brass:gate[0]==='load'?rim:copper,x,at.shaft.y,at.shaft.z)
    // Tappet with a narrow knife. Its foot meets the spacer.
    const T0='tappet.'+id
    const knife=block(T0,'Knife '+id,rim,x,234.75,77,.8,1.5,.5)
    const seat=block(T0,'Seat '+id,brass,x,233.4,77,2,1.2,2.6)
    const stem=rod(T0,'Tappet '+id,steel,x,228.4,77,.6,8.8)
    const side=twice.includes(id)?0:Math.sign(sides(id)[0]-77)
    const foot=block(T0,'Foot '+id,brass,x,223.75,77+side*.5,1.2,.5,side?3.6:4.6)
    const back=spring(T0+'.spring','Tappet spring '+id,x,0,77,1,1.05)
    collar('fixed','Web '+id,brass,x,226.5,77,2.2,.62,2,1)
    for(const s of [-1,1])fix('Web lug '+id+' '+s,iron,x,226.5,77+s*3.4,2,1.4,2.6)
    // Clevis with the pin which rides in the lever.
    const B='button.'+id
    const cap=block(B,'Button '+id,brass,x,219.6,77,3.4,.8,4.6)
    const cheeks=[-1,1].map(s=>block(B,'Clevis '+id+' '+s,brass,x+s*1.35,217.9,77,.7,2.8,1.6))
    const pin=rod(B,'Input pin '+id,steel,x,217,77,.55,3.4,0)
    // Lever and its torsion spring.
    const L='lever.'+id,arm=swing(L,x,at.pivot,pz)
    const long=ends?ends[1]-ends[0]+4:out==='along'&&push?2:6,mid=ends?(ends[0]+ends[1])/2-x:0
    if(!push&&!/Trip/.test(id))arm.rod('Pivot '+id,steel,mid,0,0,1,long,0)
    if(push||/Trip/.test(id))arm.collar('Hub '+id,brass,0,0,0,2,1,1.2,0)
    else arm.collar('Hub '+id,brass,0,0,0,2,1,2,0)
    arm.slot('Input arm '+id,copper,0,2,Math.sign(a)*1.9,a+Math.sign(a)*(Math.abs(a)*.08+.9))
    // The stop and the end cap keep the button under its spacer.
    arm.block('Input stop '+id,copper,0,0,a-Math.sign(a)*1.05,1.2,1.3,.8)
    const reach=Math.hypot(b,b*3/a)+.9
    if(out==='down')for(const e of ends??[x])arm.slot('Output arm '+id+(ends?' '+e:''),copper,e-x,1,-1.9,-reach,{only:null})
    else arm.slot('Output arm '+id,copper,0,2,Math.sign(b)*1.9,Math.sign(b)*reach,{only:push?1:undefined})
    if(ends)for(const e of ends){arm.collar('Hub '+id+' '+e,brass,e-x,0,0,2,1,1.2,0)}
    moves.push((phi,h,active)=>{
      const d=disc.follow(cam,phi)*disc.lift
      wheel.rotation.z=phi*pi/180
      wheel.material=active&&d>0?amber:wheel.userData.metal??=wheel.material
      knife.position.y=234.75-d;seat.position.y=233.4-d
      stem.position.y=228.4-d;foot.position.y=223.75-d
      back(227.5,232.8-d)
      const q=h*disc.lift
      cap.position.y=219.6-q;pin.position.y=217-q
      for(const o of cheeks)o.position.y=217.9-q
      arm.g.rotation.x=Math.atan2(q*Math.sign(a),Math.abs(a))
    })
    layout[id].bank=bank
  }
  // Pivot brackets, clear of every lever and of the gate bars.
  function bearing(name,x,z){
    collar('fixed','Pivot bush '+name,brass,x,217,z,2,1,1.2,0)
    fix('Hanger '+name,iron,x,222,z,1.2,7,2.4)
  }
  const hang=(name,x,z)=>{
    bearing(name,x,z)
    if(z>84)fix('Hanger arm '+name,iron,x,226.5,(z+81)/2+1,1.2,2,z-81+1)
  }
  for(const id of ['opDetent','varDetent','numDetent','opRelease','opReset'])for(const s of [-1,1])hang(id+' '+s,layout[id].x+s*3.1,layout[id].pz)
  for(const id of ['index','numIndex'])for(const s of [-1,1])hang(id+' '+s,layout[id].x+s*3.1,layout[id].pz)
  for(const [id,{x,b,line:pull}] of Object.entries(layout)){
    if(pull||trains[id].bank==='backing')for(const s of [-1,1])bearing(id+' '+s,x+s*3.1,69.5)
    if(!outlets[id])continue
    const y=at.pivot-b
    fix('Line hanger '+id,iron,x,(y+227.7)/2,88,1.6,225.3-y,1.6)
    fix('Line arm '+id,iron,x,226.5,86.2,1.6,2,5.4)
    collar('fixed','Line ferrule '+id,brass,x,y,88,1.3,.5,2.4,2)
  }
  for(const id of ['opPress','varPress','numPress'])for(const e of layout[id].ends){
    const x=e+(e<layout[id].x?-1.7:1.7)
    bearing('rocker '+e,x,69.5)
  }

  // Sliding gate bars. Each carries one spacer for every train it serves.
  const bars=Object.fromEntries(Object.entries(gates).map(([g,[z,ids]])=>{
    const xs=ids.map(id=>layout[id].x),tail={transfer:14,land:9,printer:9}[g]??6,lo=Math.min(...xs)-tail,hi=Math.max(...xs,{load:433.2,read:452}[g]??0)+4
    const group=new T.Group();root.add(group)
    const add=o=>group.add(o),s=Math.sign(77-z)
    add(block('gate.'+g,'Gate bar '+g,g==='load'?rim:copper,(lo+hi)/2,221.7,z,hi-lo,1.5,1.2))
    // A lug reaches forward to the wire of the supervising barrel.
    add(block('gate.'+g,'Order lug '+g,copper,lugs[g],221.7,(z+lugZ(g)+.7)/2,1,1.5,lugZ(g)+.7-z))
    const blocks=[]
    for(const id of ids){
      const both=twice.includes(id),inner=both?77-s*.2:77+s*1.2,outer=z+s*1.7,tag=id+(both?' '+g:'')
      // The spacer rides up and down between two fingers of its bar.
      const o=block('spacer.'+tag,'Spacer '+tag,brass,layout[id].x,221.75,(outer+inner)/2,1.8,3.5,Math.abs(outer-inner))
      add(o);blocks.push([o,id])
      for(const k of [-1,1])add(block('gate.'+g,'Spacer finger '+tag+' '+k,rim,layout[id].x+k*1.35,221.7,z+s*1.5,.7,1.5,2.2))
    }
    for(const [i,x] of [lo+tail-4.5,({load:431.2,read:449.4}[g]??hi)-6].entries()){
      fix('Gate guide '+g+' '+i,iron,x,224.05,z,1.6,3,1.6)
      fix('Gate strap '+g+' '+i,iron,x,222.8,z-s*1.1,1.6,5.4,.8)
      fix('Gate rest '+g+' '+i,iron,x,220.5,z-s*.4,1.6,.8,2.2)
    }
    return [g,(on,sink)=>{group.position.x=-3.6*(1-on);for(const [o,id] of blocks)o.position.y=221.75-(on===1?sink(id):0)}]
  }))

  // Rods from the levers to the readers.
  const rods=[]
  for(const [bank,x0] of Object.entries(banks)){
    const pre={operation:'op',variable:'var',number:'num'}[bank]
    const d='press.'+bank+'.detent',p='press.'+bank+'.slide'
    const dl=layout[pre+'Detent'],pl=layout[pre+'Press']
    const detent=[block(d,'Detent rod '+bank,steel,x0,164,0,2.6,35,1),
      rod(d,'Detent pin '+bank,steel,x0,at.pivot-dl.b,0,.55,3.4,0),
      ...[-1,1].map(s=>block(d,'Detent fork '+bank+' '+s,brass,x0+s*1.35,184.1,0,.7,5.8,1.6))]
    const press=[]
    for(const e of pl.ends){
      const y=at.pivot-pl.b
      press.push([block(p,'Press post '+e,steel,e,162.65,0,1.6,43.3,1.6),96.75])
      press.push([block(p,'Press tongue '+e,steel,e,y-5.1,0,3.4,1.2,28.6),83.3])
      for(const s of [-1,1])press.push([block(p,'Press fork '+e+' '+s,brass,e+s*1.35,y-1.9,0,.7,5.4,1.6),69.5])
      press.push([rod(p,'Press pin '+e,steel,e,y,0,.55,3.4,0),69.5])
    }
    rods.push(q=>{
      const {detent:u,press:v}=q[bank]
      for(const o of detent)o.position.z=84.5+travel.detent*u
      for(const [o,z] of press)o.position.z=z-travel.press*v
    })
  }
  // Latch bar lift and return comb of the operation keys.
  const lift=[block('operation.keeper','Release rod',steel,240,173.7,111.9,1.6,79,1.6),
    block('operation.keeper','Release bridge',steel,240,212.8,111.9,3.4,.8,1.6),
    rod('operation.keeper','Release pin',steel,240,217,111.9,.55,3.4,0),
    ...[-1,1].map(s=>block('operation.keeper','Release fork '+s,brass,240+s*1.35,215.3,111.9,.7,5,1.6))].map(o=>[o,o.position.y])
  // The arm stays behind the latch bar and steps over the pin guide.
  const comb=[block('operation.reset','Reset arm',steel,198,157.6,107.8,1.6,51.4,.8),
    block('operation.reset','Reset foot',steel,198,132.2,108.4,1.6,.6,2),
    block('operation.reset','Reset bridge',steel,198,182.9,109,3.4,1.2,3.2),
    rod('operation.reset','Reset pin',steel,198,217-layout.opReset.b,109.8,.55,3.4,0),
    ...[-1,1].map(s=>block('operation.reset','Reset fork '+s,brass,198+s*1.35,185,109.8,.7,5.2,1.6))].map(o=>[o,o.position.z])
  // Two rods stand on the number rail. A lever can only push them down.
  const rail=['railDown','railUp'].flatMap(id=>{
    const x=layout[id].x
    return [block('number.rail','Rail rod '+id,steel,x,190.2,117,1.2,53,1.2),block('number.rail','Rail foot '+id,brass,x,163.7,112.3,1.2,.6,10.6),
      rod('number.rail','Rail pin '+id,steel,x,217,117,.55,2.4,0)]
  }).concat(block('number.rail','Rail collar',brass,385.3,208.4,115,1.2,1.4,2.8)).map(o=>[o,o.position.y])
  for(const [x,w] of [[335.6,5],[386.4,5]])block('number.seat','Rail spring seat '+x,iron,x,125.5,110.7,w,1,6)
  const lifter=[336.7,385.3].map((x,i)=>spring('number.rail.spring.'+i,'Rail spring '+i,x,0,112.3,1,.7))
  // Catches: one bolt under the press rocker, one over the rail collar.
  function pressCatch(id,press,x,tag){
    const body='catch.'+id,lump=swing('lever.'+press,x,at.pivot,69.5)
    lump.block('Press sector'+tag,rim,0,0,-5.5,1.6,1.4,9.4)
    const bolt=[block(body,'Press catch'+tag,amber,x,218.75,55.2,1.8,1.1,12.8),block(body,'Press catch link'+tag,steel,x-3.5,214.3,58.5,7,1.2,1.2),
      block(body,'Press catch post'+tag,steel,x,216.4,58.5,1.2,5.4,1.2),
      rod(body,'Trip pin press'+tag,steel,x-7,209.5,69.5,.55,3.4,0),block(body,'Trip rod press'+tag,steel,x-5.1,209.5,64,.8,1,12.2),
      block(body,'Trip riser press'+tag,steel,x-5.1,212,58.5,.8,5.6,1.2)].map(o=>[o,o.position.z])
    fix('Press catch guide'+tag,iron,x,218.75,42.9,4,3,2);fix('Press guide arm'+tag,iron,x,224.7,57.2,2,2,30.4)
    fix('Press guide web'+tag,iron,x,222,43,2,4,2)
    for(const s of [-1,1])fix('Press catch strap '+s+tag,iron,x+s*1.35,220.6,52,.7,6.4,2)
    fix('Press catch rest'+tag,iron,x,217.88,52,3.4,.6,2)
    const push=spring(body+'.spring','Press catch spring'+tag,x,218.75,0,2,.5)
    // The nose of the bolt gives way as the sector passes it.
    return (press,trip)=>{
      lump.g.rotation.x=Math.atan(travel.press*press/(7.5*travel.press/3))
      const nose=217+6*Math.sin(lump.g.rotation.x),u=Math.max(trip*3,nose>217.4&&nose<219.99&&press<1?3:0)
      for(const [o,z] of bolt)o.position.z=z-u
      push(43.92,48.78-u)
      return u
    }
  }
  const numberCatch=pressCatch('press','numPress',380,''),pinCatch=pressCatch('pins','varPress',310,' pins')
  const hook=[block('catch.rail','Rail catch',amber,385.3,190.2,107.5,1.2,1.2,13),block('catch.rail','Rail catch arm',steel,376.6,190.2,101.6,18.6,1.2,1.2),
    block('catch.rail','Rail catch riser',steel,368.9,200,101.6,1,20.6,1.2),block('catch.rail','Trip rod rail',steel,368.9,209.5,85.6,.8,1,33.2),
    rod('catch.rail','Trip pin rail',steel,367.4,209.5,69.5,.55,3.4,0)].map(o=>[o,o.position.z])
  for(const s of [-1,1])fix('Rail catch strap '+s,iron,368.9+s*.75,217,84.5,.6,17,5.6)
  fix('Rail catch rest',iron,368.9,208.6,84.5,2.1,.7,5.6)
  fix('Rail catch anchor',iron,368.9,218.4,59.6,1.8,20,.8);fix('Rail anchor arm',iron,368.9,228.4,65.9,1.8,1.8,13.4)
  const railPush=spring('catch.rail.spring','Rail catch spring',368.9,209.5,0,2,.6)

  // Each line hangs from a pin in its lever and runs into a sheath.
  const pulls=Object.keys(outlets).map(id=>{
    const [x,y]=outlets[id],trip=id==='varTrip',B=trip?'catch.pins':'line.'+id
    const o=[...trip?[]:[rod(B,'Line pin '+id,steel,x,y,0,.55,3.4,0)],
      ...(trip?[-1]:[-1,1]).map(s=>block(B,'Line fork '+id+' '+s,brass,x+s*1.35,y,1.4,.7,1.2,4)),block(B,'Line bridge '+id,brass,x,y,3.7,3.4,1.2,.8)].map(o=>[o,o.position.z])
    const core=rod(B,'Line core '+id,rim,x,y,0,.25,1,2)
    return pin=>{
      for(const [q,z] of o)q.position.z=pin+z
      core.scale.y=88.6-pin-4;core.position.z=(88.6+pin+4)/2
    }
  })

  // Racks, ratchets and ladder chains to the upper prisms.
  function indexer(id,xs,couple,lo,hi){
    const x=layout[id].x,B='rack.'+id,y0=at.index.y,z0=at.index.z
    const head=[block(B,'Crosshead '+id,brass,x,213.6,z0,xs.length>1?11.6:3.4,1.6,19.4),rod(B,'Crosshead pin '+id,steel,x,217,z0+.25,.55,3.4,0),
      ...[-1,1].map(s=>block(B,'Crosshead fork '+id+' '+s,brass,x+s*1.35,215.6,z0+.25,.7,2.8,1.6))]
    // Lugs hold the crosshead to the two hangers of its axle.
    for(const [i,[lug,w]] of (xs.length>1?[[249.7,2.4],[262.3,2.4]]:[[388.9,2],[393.9,2.6]]).entries())
      for(const s of [-1,1])head.push(block(B,'Rack lug '+id+' '+i+' '+s,brass,lug,213.6,z0+s*1.7,w,1.6,.9))
    const wheels=xs.map(({name,pinion,wheel,side,slide=0})=>{
      const z=z0+side*(pinionRadius+1.6),inward=Math.sign(wheel-pinion)
      const face=pinion-inward*slide/2,wide=1.7+slide
      head.push(block(B,'Rack '+name,steel,face,198.8,z,wide,28,2.1))
      for(let i=0;i<13;i++)head.push(block(B,'Rack tooth '+name+' '+i,steel,face,187.1+i*2,z-side*1.45,wide,.9,.9))
      const g=piece('pinion.'+name,'Pinion '+name,toothed(pinionRadius,25,1.6,1,1.2),brass,pinion,y0,z0)
      g.rotation.order='YXZ';g.rotation.y=pi/2
      const claw=new T.Group();claw.position.set(0,y0,z0);root.add(claw)
      claw.add(block('pawl.'+name,'Pawl '+name,amber,0,0,-5.6,1.4,2.2,1.6))
      const ratch=piece('axle.'+id,'Ratchet '+name,ratchet(5.2,4,1.1,1.2),copper,wheel,y0,z0)
      ratch.rotation.order='YXZ';ratch.rotation.y=pi/2
      return {name,side,g,claw,ratch,pinion,inward,slide}
    })
    const spindle=swing('axle.'+id,0,y0,z0)
    spindle.rod('Index axle '+id,steel,(lo+hi)/2,0,0,1.2,hi-lo,0)
    const spokes=[[y0,'upper'],[134,'lower']].map(([y,n])=>{
      const o=piece(n==='upper'?'axle.'+id:'prism.'+id,'Sprocket '+id+' '+n,toothed(6,16,1.2,1,n==='upper'?1.2:.1),brass,couple,y,z0)
      o.rotation.order='YXZ';o.rotation.y=pi/2
      return o
    })
    const links=Array.from({length:44},(_,i)=>block('chain.'+id,'Ladder link '+id+' '+i,steel,couple,0,0,.8,3.24,.7))
    const loop=2*(y0-134)+2*pi*6
    return (q,turn,bar=.5)=>{
      const down=travel.index*q
      for(const o of head)o.position.y=(o.userData.home??=o.position.y)-down
      for(const w of wheels){
        const a=w.side*down/pinionRadius
        w.g.rotation.z=-a
        w.claw.rotation.x=a
        // The bar moves a pinion and its pawl up to the ratchet, or away.
        const away=w.slide?bar-w.inward*.5:0
        w.g.position.x=w.pinion+away
        w.claw.position.x=w.pinion+w.inward*1.5+away
        w.ratch.rotation.z=-turn*pi/2
      }
      for(const o of spokes)o.rotation.z=-turn*pi/2
      spindle.g.rotation.x=turn*pi/2
      links.forEach((o,i)=>{
        let s=(((i/links.length)*loop+turn*pi/2*6)%loop+loop)%loop
        const run=y0-134
        if(s<run){o.position.set(couple,134+s,z0+6);o.rotation.x=0;return}
        s-=run
        if(s<pi*6){const a=s/6;o.position.set(couple,y0+6*Math.sin(a),z0+6*Math.cos(a));o.rotation.x=-a;return}
        s-=pi*6
        if(s<run){o.position.set(couple,y0-s,z0-6);o.rotation.x=0;return}
        s-=run
        const a=s/6;o.position.set(couple,134-6*Math.sin(a),z0-6*Math.cos(a));o.rotation.x=-a
      })
    }
  }
  const cardIndex=indexer('index',[{name:'forward',pinion:252.2,wheel:254.1,side:1,slide:1},{name:'back',pinion:259.8,wheel:257.9,side:-1,slide:1}],256,249.1,262.9)
  const numberIndex=indexer('numIndex',[{name:'number',pinion:391,wheel:392.9,side:1}],396,388.3,397)
  rod('prism.index','Prism coupling card',steel,256,134,53,2.4,1.9,0)
  rod('prism.numIndex','Prism coupling number',steel,396,134,53,2.4,1.9,0)
  for(const [x,n] of [[249.6,'a'],[262.4,'b'],[388.8,'c'],[394.4,'d']]){
    collar('fixed','Index bush '+n,brass,x,at.index.y,at.index.z,2.4,1.2,1,0)
    fix('Index hanger '+n,iron,x,209,at.index.z,1,39.4,2.4)
    fix('Index hanger arm '+n,iron,x,228.4,62.1,1,1.8,20.8)
  }
  // The reversing bar lies in a groove on the reader frame. Its fingers
  // straddle both pinions, so one pawl meets its ratchet as the other leaves.
  const reverse=[block('reverse','Reverse bar',copper,256,176.7,53,12.4,1.2,1.4),
    ...[251.7,260.3].flatMap((x,i)=>[-1,1].map(s=>block('reverse','Reverse finger '+i+' '+s,brass,x+s*1.2,178.5,53,.6,3.6,1.2)))].map(o=>[o,o.position.x])
  for(const s of [-1,1])block('reverse.groove','Reverse groove '+s,iron,256,176.65,53+s*1.15,6,1.3,.8)

  return {root,parts,layout,trip:0,update(s,t){
    spurs.forEach((o,i)=>{o.rotation.z=(i?1:-1)*t.phi*pi/180+(i?pi/16:0)})
    const phi=t.phi,stroke=cardStroke(s)
    const remove=s.reader?.remove??s.numberPress?.remove??s.address?.remove??s.print?.remove??s.route?.remove
    const moved=stroke==='card'?{operation:t.operation.moved,variable:t.reader.moved}:{}
    const rest={rack:0,index:0,detent:0,press:0},q={operation:rest,variable:{...rest,press:t.held?.moved.press??0},number:rest,...moved}
    if(stroke==='number'||stroke==='load')q.number=t.number.moved
    const h=id=>stroke?delivered(id,stroke,phi,remove):0
    const r=t.number?.rail??0
    // Each catch gives way to its passing nose, or to its trip lever. The
    // lever follows its catch in either case.
    const u=numberCatch(q.number.press,h('pressTrip')),w=this.trip=pinCatch(q.variable.press,h('varTrip')),collarY=208.4-r
    const v=Math.max(h('railTrip')*3,collarY>188.91&&collarY<191.8?3:0)
    const sink=id=>disc.follow(trains[id].cam,phi)*disc.lift
    Object.keys(layout).forEach((id,i)=>{
      const held=id==='numPress'?q.number.press:id==='varPress'?q.variable.press:id==='varTrip'?w/3:id==='pressTrip'?u/3:id==='railTrip'?v/3:h(id)
      moves[i](phi,held,!!stroke&&trains[id].gate.includes(stroke))
    })
    const wanted=stroke?barsIn(stroke):[]
    // The drum pushes the bars of the next stroke before this turn ends.
    const f=t.supervisor,soon=g=>(g==='land'?['card']:g==='read'?['I','J']:[g]).some(id=>f?.soon?.[id])?f.next:0
    for(const [g,move] of Object.entries(bars))move(Math.max(wanted.includes(g)?spacer(phi):0,soon(g)),sink)
    Object.keys(outlets).forEach((id,i)=>pulls[i](69.5-(id==='varTrip'?w:travel[layout[id].line]*h(id))))
    for(const move of rods)move(q)
    for(const [o,y] of lift)o.position.y=y+travel.release*(t.operation?.lift??0)
    for(const [o,z] of comb)o.position.z=z+(t.operation?.reset??0)
    for(const [o,y] of rail)o.position.y=y-r
    lifter.forEach(f=>f(126,163.4-r))
    for(const [o,z] of hook)o.position.z=z-v
    railPush(60.02,68.98-v)
    const c=s.reader
    // The reversing bar follows the run rocker of the backing gear.
    const bar=remove?.includes('backing.reverseLine')||!t.backing?.pull?.5:barSide(rockerAngle(t.backing,s.landing?.run))
    cardIndex(q.variable.rack,(c?t.reader.position:s.card??0)%4,bar)
    numberIndex(q.number.rack,(t.number?.position??0)%4)
    for(const [o,x] of reverse)o.position.x=x+bar
  }}
}
