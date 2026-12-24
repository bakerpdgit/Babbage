// [CONCEIVED] The keys between the plungers of the command lines and the rails
// of the fingers. A blade stands on each plunger and has a slot for every rail
// which passes. Four more blades follow beams or the place rocker. Two long
// beams work the fork of the cam packs and the shuttle. The rear shaft has four
// blades of its own. Lengths in mm, installed machine.
import * as T from 'three'
import {teeth,floats,slot} from '../core/keys.js'
import {kit,weld} from './kit.js'
import {across,along,extrude,path,rect,round} from './address.js'
import {banks,bladeX,ends} from './spacers.js'
import {ways} from './key-routes.js'

const pi=Math.PI
// The two ends of each beam and the level at which it lies. The arms of the
// plungers and the pins of the wires bear on its back.
export const beams={
  draw:{ends:[-131.5,-122.5],y:281.2,arm:'second',wire:'opposed'},
  parity:{ends:[-131.5,-109.5],y:283,arm:'second',wire:'less'},
  release:{ends:[-127,-92],y:285,arm:'divisor',wire:'digit'}
}
export const face=168.7                   // back of these beams at rest
export const port={y:266.1,face:171.2,I:-158.5,subtract:-118,end:-212}
export const pack={z:139.55,face:52.2,y:74.5,half:8,arm:16*1.4/1.9}
const foot={draw:280.8,parity:283.45,release:284.2} // of the necks
const z0=156.8,z1=171.8,key={x:.5,top:275.45}

// The slots of one blade, for every rail which passes it. A rail which hangs a
// tooth below its bar has two windows for it.
export function slots(id,which='reader'){
  const x=bladeX[id],{lanes}=banks[which]
  return Object.entries(lanes).filter(([rail])=>{const [a,b]=ends(rail,which);return a<x&&b>x}).map(([rail,[z,y]])=>{
    const within=teeth[rail][id]?.within??[slot],[a,b]=[Math.min(...within.map(w=>w[0])),Math.min(slot[1],...within.map(w=>w[1]).slice(-1))]
    if(within.length<2)return {rail,box:[z+a,y-.4,z+Math.max(b,slot[1]),y+.4]}
    const [[p,q],[r,s]]=within
    return {rail,points:[[p,-1.3],[p,.4],[s,.4],[s,-1.3],[r,-1.3],[r,-.4],[q,-.4],[q,-1.3]].map(([u,v])=>[z+u,y+v])}
  })
}
export function buildKeys(m,sense){
  const {brass,steel,rim,copper,iron,amber}=m,K=kit('Mill keys',m),{root,parts,piece,block,rod:bar,collar,spring,line}=K,moves=[]
  root.userData.installed=true
  const fix=(id,...a)=>block('fixed',id,iron,...a)
  const box=(x0,y0,a,x1,y1,b)=>[new T.BoxGeometry(x1-x0,y1-y0,b-a),(x0+x1)/2,(y0+y1)/2,(a+b)/2]
  const slide=(o,axis,home=o.position.getComponent(axis))=>d=>o.position.setComponent(axis,home+d)

  // The blades of the reader shaft. Each is cut from one plate.
  const holes=id=>slots(id).map(({box:b,points})=>points?path(points.map(([z,y])=>[-z,y])):rect(-b[2],b[1],-b[0],b[3]))
  const outline=id=>{
    const low=id==='parity'?287.2:287.5,neck=foot[id]
    // The upper corner at the back stands clear of the cams of the countdowns.
    const top=[[z0,298],[164,298],[169.7,295.5],[169.7,290],[z1,290]]
    if(id==='home')return [[z0,low],[z0,298],[165.5,298],[165.5,300.2],[z1,300.2],[z1,low]]
    if(!neck)return [[z0,low],...top,[z1,key.top],[171.25,key.top],[171.25,low]]
    // A floating blade hangs on its beam by a tongue. The spring presses on its neck.
    const y=beams[id].y+.5
    return [[z0,low],...top,[z1,low],[165.3,low],[165.3,y+.5],[168.8,y+.5],[168.8,y],[165.3,y],[165.3,neck],[163.3,neck],[163.3,low]]
  }
  const blades={}
  for(const id of Object.keys(bladeX)){
    if(banks.rear.lanes[id])continue
    const plate=across(outline(id).map(([z,y])=>[-z,y]),key.x,holes(id)),beam=beams[id]
    const shape=beam?weld([[plate],[new T.CylinderGeometry(.22,.22,1.3,14),0,beam.y-.02,face-.4],[new T.CylinderGeometry(.42,.42,.35,14),0,beam.y-.7,face-.4]]):plate
    const o=piece('blade.'+id,'Key blade '+id,shape,floats.includes(id)?copper:amber,bladeX[id],0,0)
    blades[id]=slide(o,2)
  }
  // Two combs under the blades and one over them.
  const xs=Object.keys(bladeX).filter(id=>!banks.rear.lanes[id]).sort((a,b)=>bladeX[a]-bladeX[b])
  const L=-182.5,R=-104.5
  const comb=(name,z,edge,bed,depth,extra=[])=>{
    const points=[[L,bed],[L,edge]],cuts=[...xs.map(id=>[bladeX[id],.32,depth(id)]),...extra].sort((a,b)=>a[0]-b[0])
    for(const [x,w,y] of cuts)points.push([x-w,edge],[x-w,y],[x+w,y],[x+w,edge])
    points.push([R,edge],[R,bed])
    piece('fixed',name,extrude(points,1),iron,0,0,z)
  }
  const under=id=>(id==='parity'?287.2:287.5)-.06
  for(const z of [160.5,166.5])comb('Key comb '+z,z,288,286.3,under,[[-138,.3,287.7]])
  comb('Key comb top',158.5,297.4,299,()=>298.06)
  fix('Key spring post',bladeX.home,299.45,158.5,1.6,1,1)
  // A bar in front carries the springs of the floating blades.
  fix('Key spring bar',-118,285,155.45,21,3,.9);fix('Key spring shelf',-118,286.65,158,21,.7,4.2)
  for(const id of Object.keys(beams)){
    const x=bladeX[id],back=spring('spring.'+id,'Key spring '+id,x,284.9,0,2,.62)
    moves.push(({at})=>back(155.9,163.3-at[id]))
  }
  {
    const back=spring('spring.home','Key spring home',bladeX.home,299.2,0,2,.55)
    moves.push(({at})=>back(159,165.5-at.home))
  }

  // Arms carry the motion of two plungers up to the beams, and of others down.
  const arm=(id,shape,mat=brass)=>piece('arm.'+id,'Key arm '+id,shape,mat,0,0,0)
  const tall=(x,...levels)=>{
    const top=Math.max(...levels)+.4,low=Math.min(...levels)-.4
    return across([[-171.25,key.top],[-171.25,low],[-(face+.05),low],[-(face+.05),top],[-z1,top],[-z1,key.top]],.6).translate(x,0,0)
  }
  const arms={second:slide(arm('second',tall(-131.5,beams.draw.y,beams.parity.y)),2),divisor:slide(arm('divisor',tall(-127,beams.release.y)),2)}
  for(const id of ['I','subtract'])arms[id]=slide(arm(id,across([[-(port.face+.05),274.55],[-(port.face+.05),port.y-.6],[-172.1,port.y-.6],[-172.1,274.55]],.6).translate(port[id],0,0)),2)
  arms.shift=slide(block('arm.shift','Key arm shift',brass,52.7,66.5,143.7,.9,.9,9.08),0)

  // The three beams of the floating blades. Each lies on the pin of its blade.
  for(const [id,{ends:[a,b],y}] of Object.entries(beams)){
    const x=bladeX[id],l=Math.min(a,b)-.5,r=Math.max(a,b)+.5
    const o=piece('beam.'+id,'Key beam '+id,along([[l-x,-.4],[l-x,.4],[r-x,.4],[r-x,-.4]],.8,[round(0,0,.3)]),steel,x,y,face-.4)
    moves.push(({at,push})=>{o.position.z=face-.4-at[id];o.rotation.y=Math.atan((push[id][1]-push[id][0])/(b-a))})
  }
  // The pins of their wires come forward out of the sheaths.
  const mouth=(id,at,axis,sign,r=.62)=>collar('fixed','Key ferrule '+id,brass,...at.map((v,k)=>k===axis?v+sign*.5:v),r,.36,1,axis)
  for(const {ends:[,x],y,wire} of Object.values(beams)){
    const o=bar('wire.'+wire,'Key pin '+wire,steel,x,y,(face+171)/2,.2,171-face,2)
    moves.push(({wires})=>{o.position.z=(face+171)/2-wires[wire]})
    mouth(wire,[x,y,169.75],2,1)
  }
  {
    const o=bar('wire.home','Key pin home',steel,bladeX.home,299.2,z1+1.4,.2,2.8,2)
    moves.push(({wires})=>{o.position.z=z1+1.4-wires.home});mouth('home',[bladeX.home,299.2,z1+2.05],2,1)
  }

  // The beam of the shuttle, with two guide pins from the rail of the count keys.
  {
    const {y,face:back,end,I,subtract}=port,mid=(I+subtract)/2,q=[-150,-126]
    for(const x of q){
      fix('Key bracket '+x,x,268.05,165.4,1.6,6.7,1.6)
      bar('fixed','Key guide '+x,steel,x,y,169.4,.28,6.4,2)
    }
    const o=piece('beam.port','Key beam port',extrude([[end-.6-mid,-.5],[end-.6-mid,.5],[subtract+.6-mid,.5],[subtract+.6-mid,-.5]],1,q.map(x=>rect(x-mid-.42,-.34,x-mid+.42,.34))),steel,mid,y,back-.5)
    const coils=q.map(x=>[x,spring('spring.port','Key spring port '+x,x,y,0,2,.62)])
    const pin=bar('wire.port','Key pin port',steel,end,y,0,.2,1,2),tip=bar('wire.port','Key tip port',steel,0,313,80,.16,1,0)
    mouth('port',[end,y,177.2],2,1)
    moves.push(({a,b})=>{
      const at=x=>a+(b-a)*(x-I)/(subtract-I)
      o.position.z=back-.5-at(mid);o.rotation.y=Math.atan((b-a)/(subtract-I))
      for(const [x,set] of coils)set(166.2,back-1-at(x)-.02)
      const from=back-at(end);pin.scale.y=178.5-from;pin.position.z=(178.5+from)/2
      const x=-347-at(end);tip.scale.y=x+355.2;tip.position.x=(x-355.2)/2
    })
  }
  // The beam of the fork stands beside the control gantry. Its pin runs in a slot.
  {
    const {z,face:front,y,half,arm:reach}=pack
    fix('Pack bracket',48.2,y,132.7,2.8,3.4,8.4)
    piece('fixed','Pack way',extrude([[46.8,y-1.7],[46.8,y+1.7],[53,y+1.7],[53,y-1.7]],.8,[rect(49.9,y-.3,52.1,y+.3)]),iron,0,0,137.3)
    piece('fixed','Pack spring seat',across([[-136.9,y-1.9],[-136.9,y+1.9],[-141.2,y+1.9],[-141.2,y-1.9]],.8,[rect(-z-.45,y-.95,-z+.45,y+.95)]),iron,47.2,0,0)
    const g=new T.Group();g.position.set(front-.5,y,z);root.add(g)
    const o=piece('beam.pack','Pack beam',weld([[new T.BoxGeometry(1,2*half+.8,.8)],[new T.BoxGeometry(reach-.4,.6,.6),-reach/2-.2,0,0],
      [new T.CylinderGeometry(.22,.22,2.4,14).rotateX(pi/2),0,0,-1.5],[new T.CylinderGeometry(.42,.42,.6,14).rotateX(pi/2),-reach,0,0]]),steel,0,0,0)
    g.add(o)
    const back=spring('spring.pack','Pack spring',0,y,z,0,1.2)
    const pin=bar('wire.pack','Pack pin',steel,front-.5-reach,0,z,.2,1),tip=bar('wire.pack','Pack tip',steel,1,0,125,.16,1)
    mouth('pack',[front-.5-reach,80,z],1,1)
    moves.push(({up,down})=>{
      const mid=(up+down)/2,t=Math.atan((up-down)/(2*half))
      g.position.x=front-.5-mid;g.rotation.z=t
      back(47.6,front-1.1-mid-1.4*Math.abs(Math.sin(t)))
      const low=y-reach*Math.sin(t)+.5;pin.scale.y=81-low;pin.position.y=(81+low)/2
      const base=80.1+reach*Math.sin(t);tip.scale.y=86.2-base;tip.position.y=(86.2+base)/2
    })
  }

  // The horns on the two dogs, the pin at the counter blade and the pin at the rocker.
  const horns={
    opposed:[block('wire.opposed','Key horn opposed',copper,-211,286.7,184.9,1.6,.6,3.4),block('wire.opposed','Key horn tip opposed',copper,-211,285.7,186.1,1.6,2.6,1)],
    less:[block('wire.less','Key horn less',copper,-197,285.3,184.85,1.6,.6,3.3),block('wire.less','Key horn tip less',copper,-197,284.6,186,1.6,1.8,1)]
  }
  const tips={
    opposed:bar('wire.opposed','Key tip opposed',steel,-207.7,285,186.1,.2,3,0),less:bar('wire.less','Key tip less',steel,-200.3,284.4,186,.2,3,0),
    digit:bar('wire.digit','Key tip digit',steel,-329.35,266.6,66.2,.2,3.2,0),home:bar('wire.home','Key tip home',steel,-127.83,333.7,192.1,.2,3,0)
  }
  const starts=Object.fromEntries(Object.entries(tips).map(([k,o])=>[k,slide(o,0)]))
  mouth('opposed near',[-206.9,285,186.1],0,1);mouth('less near',[-201.1,284.4,186],0,-1);mouth('digit near',[-330.2,266.6,66.2],0,-1);mouth('home near',[-126.9,333.7,192.1],0,1)
  mouth('port far',[-354.1,313,80],0,-1);mouth('pack far',[1,85.1,125],1,1)
  for(const id of Object.keys(ways))line('fixed','Key line '+id,ways[id],.34,3,Object.keys(ways).indexOf(id)%2?copper:steel)

  // The rear shaft: four blades, pressed to the back, over one comb.
  const Z=z=>192-z,rear={}
  for(const id of Object.keys(banks.rear.lanes)){
    if(!bladeX[id])continue
    const cut=slots(id,'rear').map(({box:b})=>rect(-Z(b[0]),b[1],-Z(b[2]),b[3]))
    rear[id]=slide(piece('blade.'+id,'Key blade '+id,across([[-19.3,290.2],[-33.2,290.2],[-33.2,297.6],[-19.8,297.6],[-19.8,299.52],[-19,299.52],[-19,297],[-19.3,297]],key.x,cut),amber,bladeX[id],0,0),2)
  }
  {
    const points=[[-203.5,288.6],[-203.5,290.3]]
    for(const id of ['signs','guardP','guardQ','zero'])points.push([bladeX[id]-.32,290.3],[bladeX[id]-.32,290.14],[bladeX[id]+.32,290.14],[bladeX[id]+.32,290.3])
    piece('fixed','Key comb rear',extrude([...points,[-171.5,290.3],[-171.5,288.6]],1),iron,0,0,23)
  }

  // Everything follows from what the plungers, the dogs, the counter blade and
  // the rocker are drawn to do.
  function update({down,opposed,less,digit,home}=sense()){
    const lash=d=>Math.max(0,d-1)
    const wires={opposed:lash(opposed),less:lash(-less),digit,home}
    const push=Object.fromEntries(Object.entries(beams).map(([id,{arm,wire}])=>[id,[down(arm),wires[wire]]]))
    const at={...Object.fromEntries(Object.entries(push).map(([id,[a,b]])=>[id,(a+b)/2])),home:wires.home}
    for(const id of Object.keys(blades))blades[id](-(at[id]??down(id)))
    for(const id of Object.keys(rear))rear[id](down(id))
    for(const id of Object.keys(arms))arms[id](-down(id))
    for(const o of horns.opposed)o.position.x=-211+opposed
    for(const o of horns.less)o.position.x=-197+less
    starts.opposed(wires.opposed);starts.less(-wires.less);starts.digit(1.2-digit);starts.home(home)
    const state={at,wires,push,a:down('I'),b:down('subtract'),up:down('pick'),down:down('shift')}
    for(const move of moves)move(state)
    return state
  }
  // The close views of the fork and of the shuttle show only the beam which works them.
  let shown=null
  function show(view){
    if(view===shown)return
    shown=view
    const only={coupling:/^Pack |pack|shift$/,shuttle:/ port|Key arm (I|subtract)$|Key (bracket|guide) -1/}[view]
    for(const [name,o] of parts)o.visible=!only||only.test(name)
  }
  return {root,parts,update,show}
}
