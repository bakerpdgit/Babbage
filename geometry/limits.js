// [CONCEIVED] The two feelers which decide whether a limit spacer goes in, the
// bail on the crank which holds them back, and the key under each limit
// striker. Coordinates in mm, installed machine.
import * as T from 'three'
import {released,spanOf,keyed,dropOf,pitchZ,tracks,follower} from '../core/control-train.js'
import {kit,weld} from './kit.js'
import {extrude,along,round} from './address.js'

// The feelers and their bail turn on one pin. An arm of 6 mm works each spacer.
export const pin={x:-9.5,y:-47},arm=6,rodX=-3.5
export const tilt=drop=>Math.asin((1-drop)/arm)
export const receivers={width:{line:'P',z:pitchZ(tracks.indexOf('width'))},quotient:{line:'A',z:pitchZ(tracks.indexOf('quotient'))}}
// The tip of each line stands under a striker. X and Z are those of the tip.
// The key goes out along Z on the free side, and its fittings stand beside it.
export const strikers={width:{x:-127.5,z:117,side:-1,dir:1},quotient:{x:-239.5,z:71,side:1,dir:-1}}
export const ways={
  width:[[-122.5,277.2,163.5],[-122.5,277.2,138],[-122.5,270.55,138],[-128.12,270.55,138],[-128.12,270.55,131]],
  quotient:[[-35,289.2,162.9],[-30,289.2,162.9],[-30,270.55,162.9],[-30,270.55,30],[-238.88,270.55,30],[-238.88,270.55,57]]
}
const gap=.07,bore=.34
// Outline of each feeler about its pin, upright. The nose is the last part.
const outline={
  width:[[-4.6,-.25],[-3.3,-.25],[-1.4,-.7],[0,-.8],[1.4,-.7],[2.6,-.25],[6.6,-.25],[6.6,.25],[2.6,.25],[1.2,.7],[-.4,.9],[-2.4,3.6],[-3.4,10.9],[-3.4,12.23],[0,12.23],[0,12.45],[-4.1,12.45],[-4.1,10.8],[-3.1,3.3],[-1.6,.7],[-2.4,.25],[-4.6,.25]],
  quotient:[[-4.6,-.25],[-3.3,-.25],[-1.4,-.7],[0,-.8],[1.4,-.7],[2.6,-.25],[6.6,-.25],[6.6,.25],[2.6,.25],[1.2,.7],[-.4,.9],[-1.6,3],[-2.1,7],[-2.1,7.75],[0,7.75],[0,8.05],[-2.8,8.05],[-2.8,6.8],[-2.3,2.8],[-1.6,.7],[-2.4,.25],[-4.6,.25]]
}
export const noses={width:12.34,quotient:7.9}
// The plate on each receiver head: its face, and its reach above and below the head.
export const plates={width:{x:-10.51,low:-4.7,high:0},quotient:{x:-10.16,low:0,high:.6}}

export function buildLimits(m){
  const {brass,steel,rim,copper,iron,amber}=m,K=kit('Limit feelers',m),{root,parts,piece,block,rod,collar,spring,line}=K,moves=[]
  root.userData.installed=true
  const cube=(x0,y0,z0,x1,y1,z1)=>[new T.BoxGeometry(x1-x0,y1-y0,z1-z0),(x0+x1)/2,(y0+y1)/2,(z0+z1)/2]
  const fix=(id,x0,y0,z0,x1,y1,z1)=>block('fixed',id,iron,(x0+x1)/2,(y0+y1)/2,(z0+z1)/2,x1-x0,y1-y0,z1-z0)
  const tube=(r,h,axis)=>{const g=new T.CylinderGeometry(r,r,h,14);return axis===2?g.rotateX(Math.PI/2):axis===0?g.rotateZ(Math.PI/2):g}

  // Two posts on the guide rail carry the pin.
  rod('fixed','Limit pin',steel,pin.x,pin.y,371,.3,26.4,2)
  for(const z of [358.5,383.5])piece('fixed','Limit post '+z,extrude([[-10.5,-58],[-8.8,-58],[-8.8,-46.3],[-10.5,-46.3]],.8,[round(pin.x,pin.y,.3)]),iron,0,0,z)
  fix('Limit shelf',-14.3,-50.6,358.1,-12.7,-50.2,367.2);fix('Limit shelf arm',-12.7,-50.6,358.1,-10.5,-50.2,358.9)
  // The bail follows its own disc through the yoke and holds up both feelers.
  const seat=pitchZ(tracks.indexOf('feel'))
  const bail=piece('feelBail','Limit bail',weld([
    [extrude([[-.8,.8],[-.8,-5.5],[-.45,-5.5],[.45,-5.5],[.8,-1.2],[3.1,-1.2],[3.1,-.3],[1.6,-.3],[.8,.8]],.8,[round(0,0,.38)]),0,0,0],
    [tube(.3,1.1,2),0,-5.917,0],cube(3.1+gap,-.85,360.8-seat,3.75,-.25,.4)
  ]),amber,pin.x,pin.y,seat)
  const push=piece('shoe.feel','Limit push',weld([
    cube(-8.2+gap,-53.3,seat-.7,-1,-52.5,seat+.7),cube(-9.15,-53.4,seat-.7,-8.82,-52.5,seat+.7),
    cube(-9.15,-53.72,seat-.7,-6.5,-53.4-gap,seat+.7)
  ]),brass,0,0,0)
  moves.push(phi=>{
    const h=follower('feel',phi)
    push.position.x=-h;bail.rotation.z=tilt(h)
  })
  for(const [id,{line:sense,z}] of Object.entries(receivers)){
    const lever=piece('feeler.'+id,'Limit feeler '+id,extrude(outline[id],.25,[round(0,0,bore)]),rim,pin.x,pin.y,z+.36)
    // The rod carries the spacer in a slot, so the spacer is free to follow its disc.
    const foot=piece('gate.'+id,'Limit rod '+id,weld([
      [tube(.16,4.2),0,2.25,0],[tube(.3,.14),0,.07,0],[tube(.42,.2),0,3.6-.47,0],[tube(.42,.2),0,3.6+.47,0]
    ]),steel,rodX,0,z)
    const slot=piece('gate.'+id,'Limit slot '+id,weld([-1,1].flatMap(s=>[
      cube(-.45,0,z+Math.min(s*.37,s*.5),2.45,.21,z+Math.max(s*.37,s*.5)),cube(-.45,.21+.001,z+Math.min(s*.2,s*.5),2.45,.33,z+Math.max(s*.2,s*.5))])),brass,rodX,0,0)
    const {x,low,high}=plates[id],B='receiver'+sense
    const plate=piece(B,'Limit plate '+id,weld([cube(x,-.5+low,-.45,x+.5,.5+high,.45),cube(x+.5+gap,id==='width'?-.45:0,-.2,-4,id==='width'?0:.45,.2)]),copper,0,0,z)
    const coil=spring('feelSpring.'+id,'Limit feeler spring '+id,-13.5,0,z+.36,1,.5)
    moves.push((phi,s,t)=>{
      const d=dropOf(id,s,phi,t),a=tilt(d),h=follower(id,phi)
      lever.rotation.z=a;foot.position.y=-49.6-d
      slot.position.set(rodX-h,-49.6-d,0)
      plate.position.y=-43.5+spanOf(id,s,t)
      coil(-50.2,pin.y-4*Math.sin(a)-.25/Math.cos(a)-.5*Math.abs(Math.tan(a))-.03)
    })
  }

  // The key slides between the tip of a line and its striker. U runs beside the
  // striker and W away from it.
  for(const [id,{x,z,side,dir}] of Object.entries(strikers)){
    const L='limitLine.'+id,G='limitKey.'+id,y=270.55,X=u=>x+side*u,Z=w=>z+dir*w,q=X(.62)
    const box=(name,u0,y0,w0,u1,y1,w1)=>fix(name+' '+id,Math.min(X(u0),X(u1)),y0,Math.min(Z(w0),Z(w1)),Math.max(X(u0),X(u1)),y1,Math.max(Z(w0),Z(w1)))
    const head=[[-.35,1.5],[-.35,3.25],[1.15,3.25],[1.15,4.5],[.82,4.5],[.82,4.8],[1.45,4.8],[1.45,2.8],[.7,2.8],[.7,1.5]]
    const key=piece(G,'Limit key '+id,along(head.map(([u,w])=>[side*u,-dir*w]),2.5),amber,x,269.65,z)
    const rodded=piece(L,'Limit key rod '+id,weld([[tube(.16,7,2),0,0,dir*7.6],[tube(.42,.2,2),0,0,dir*(4.4-gap)],[tube(.42,.2,2),0,0,dir*(4.9+gap)],[tube(.55,.4,2),0,0,dir*(11.2+gap)]]),steel,q,y,z)
    const wire=rod(L,'Limit wire '+id,rim,q,y,0,.2,1,2)
    box('Limit floor',.3,268,.8,1.55,268.33,7.6);box('Limit rib',1.3,270.6,7,1.6,271.3,14)
    // One key hangs from the bracket of its striker, the other stands on a guide.
    if(id==='width')box('Limit hanger',1.55,268,1.4,2,273,2.6)
    else{box('Limit ledge',1.55,268,2.5,3.3,268.33,4.5);box('Limit stand',2.85,263.2,2.5,3.3,268,4.5)}
    for(const [n,at] of [['guide',7.2],['ferrule',13.8]])piece('fixed','Limit '+n+' '+id,extrude([[-.18,268.33],[-.18,271.3],[1.6,271.3],[1.6,268.33]].map(([u,v])=>[side*u,v]),.4,[round(side*.62,y,at>10?.3:.24)]),iron,x,0,Z(at))
    line('fixed','Limit line '+id,ways[id],.4,2.4,id==='width'?copper:steel)
    const coil=spring('limitSpring.'+id,'Limit key spring '+id,q,y,0,2,.42)
    moves.push((phi,s,t,p)=>{
      const d=p[id],up=keyed(id,s)&&dropOf(id,s,phi,t)===2?follower(id,phi):0,ends=[Z(7.4),Z(11-d)].sort((a,b)=>a-b)
      key.position.set(x,269.65+up,z-dir*d);rodded.position.z=z-dir*d
      wire.scale.y=2.6+d;wire.position.z=Z(12.7-d/2);coil(...ends)
    })
  }
  // The key of the width plunger and the rail of the Q feelers push the lines.
  const near=[rod('limitLine.width','Limit pin width',steel,-122.5,277.2,167,.2,7,2),rod('limitLine.quotient','Limit pin quotient',steel,-38.25,289.2,162.9,.2,6.5,0)]
  fix('Limit arm quotient',-42,287.7,162.3,-34.8,288.2,163.5)
  piece('fixed','Limit stand quotient',new T.BoxGeometry(.4,1.9,1.2),iron,-34.6,289.15,162.9)
  moves.push((phi,s,t,p)=>{
    near[0].scale.y=7-p.width;near[0].position.z=163.5+(7-p.width)/2
    near[1].scale.y=6.5-p.quotient;near[1].position.x=-35-(6.5-p.quotient)/2
  })
  return {root,parts,update:(s,t,pushes)=>{for(const move of moves)move(t.phi,s,t,pushes)}}
}
