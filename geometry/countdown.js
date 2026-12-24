// [CONCEIVED] Three ratchet wheels stand over the reader shaft and count down
// while the Mill divides and compares. A cam raises a tappet under each wheel.
// Spacers couple it to the pawl or to the click. Cords from the drums set the
// stops of the decade comb and of the heads. Lengths in mm, installed machine.
import * as T from 'three'
import {angleOf} from '../core/heads.js'
import {wheels,counting,disc,pitch,pins} from '../core/countdown.js'
import {kit} from './kit.js'
import {across,along,extrude,rect,round} from './address.js'
import {ways} from './count-routes.js'

const pi=Math.PI,axle=356,cam={y:311,z:176},head=337.2,play=.1,shove=2,low=346.4
const ease=(p,a,b)=>{const u=Math.max(0,Math.min(1,(p-a)/(b-a)));return u*u*(3-2*u)}
// Where each wheel stands, and the bearings beside it. `depth` is that of a tooth.
export const places={
  decade:{x:-168,clear:-163,a:-172.6,b:-165.8,drum:[-169.9,1.2],depth:1.2,face:5},
  row:{x:-155,clear:-150,a:-159.6,b:-152.8,drum:[-156.9,1.2],depth:1.2,face:5},
  place:{x:-133,clear:-124.2,a:-145.2,b:-127,drum:[-138.4,7.6],depth:1,face:10}
}
const cordX={decade:[-169.9],row:[-156.9],place:[-141.5,-139.3,-137.1,-134.9]}
const step=id=>2*pi/wheels[id].teeth,centre=id=>175.32-(wheels[id].r-places[id].depth)
const turned=id=>wheels[id].cord/step(id) // pitch radius of a drum
// Stops at the far ends of the cords: [cord, x, one tooth in mm].
export const stops={
  J:{x:-338.6,y:288.4,z:150,beads:[['row',-340.6,1],['comb.J',-336.6,1]]},
  Q:{x:-47.8,y:288.4,z:150,beads:[['comb.Q',-47.8,1]]},
  bank0:{x:-352,y:288.4,z:150,beads:[['place.0',-349.5,.5]]},
  bank1:{x:-300,y:288.4,z:150,beads:[['wire.I.scan',-305,1],['place.1',-300,.5],['comb.scan',-295,1]]},
  bank2:{x:-187.1,y:288.4,z:150,beads:[['place.2',-187.1,.5]]},
  bank3:{x:-131.1,y:288.4,z:150,beads:[['place.3',-131.1,.5]]},
  comb:{x:-40,y:180.4,z:95,beads:[['decade',-40,1]]}
}
export const comb={x:-25.6,y:284,z:79.5,R:8,r:1,cord:71.5}
// Feelers under the place wheel, by the radius of their pins.
export const feelers={end:8,I:7,width:6}

// A wheel whose steep faces look down on the side of the pawl.
function saw(id){
  const {r,teeth}=wheels[id],{depth}=places[id],p=2*pi/teeth,out=[]
  for(let i=0;i<teeth;i++){
    const f=(i-.5)*p
    for(const [u,q] of [[0,r-depth],[1e-4,r],[.34,r-depth*.34],[.67,r-depth*.67]])out.push([-q*Math.cos(f+u*p),q*Math.sin(f+u*p)])
  }
  return across(out,1.4,[round(0,0,.9)])
}
export function buildCountdown(m,felt){
  const {brass,steel,rim,copper,iron,amber}=m,K=kit('Countdown wheels',m)
  const {root,parts,piece,block,rod,collar,spring,line}=K
  root.userData.installed=true
  const fix=(id,...a)=>block('fixed',id,iron,...a)
  const shift=(o,dx=0,dy=0,dz=0)=>{const h=o.userData.home??=o.position.clone();o.position.set(h.x+dx,h.y+dy,h.z+dz)}
  // A body which turns about one point.
  function pivot(x,y,z){
    const g=new T.Group();g.position.set(x,y,z);root.add(g)
    return {g,add:o=>{o.position.sub(g.position);g.add(o);return o}}
  }
  // A cord leaves its drum at the point where it only touches it.
  const tangent=(y,z,r,to)=>{const v=to[1]-y,w=to[2]-z,a=Math.atan2(v,w)+(w<0?-1:1)*Math.acos(r/Math.hypot(v,w));return [y+r*Math.sin(a),z+r*Math.cos(a)]}
  const strand=(body,id,a,b,r=.12)=>{
    const p=new T.Vector3(...a),q=new T.Vector3(...b),o=rod(body,id,rim,0,0,0,r,p.distanceTo(q))
    o.position.copy(p).add(q).multiplyScalar(.5);o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),q.sub(p).normalize())
    return o
  }

  // The frame stands on the reduction case.
  const left=-174.3,right=-118,all=counting.flatMap(id=>[places[id].x,places[id].clear])
  const plate=(id,y,z0,z1,holes)=>piece('fixed',id,along([[left-.8,-z0],[left-.8,-z1],[right+.8,-z1],[right+.8,-z0]],1,holes),iron,0,y,0)
  for(const x of [left,right]){
    fix('Count post '+x,x,323.5,179.1,1.6,61,1.6)
    for(const y of [low,353])fix('Count arm '+x+' '+y,x,y,182,1.6,1,4.4)
    fix('Count bar arm '+x,x,341,188,1.6,1.6,16.4)
  }
  plate('Count plate low',332,173,179,counting.map(id=>round(places[id].x,-cam.z,.56)))
  const rockers={row:{x:-159.4,z:187},place:{x:-128.8,z:187.7}}
  for(const y of [low,353])plate('Count plate '+y,y,183.2,185.4,all.map(x=>round(x,-184,.5)))
  for(const [id,{x,z}] of Object.entries(rockers)){
    piece('fixed','Count rocker bearing '+id,along([[x-1.4,-185.2],[x-1.4,-z-1.6],[x+1.4,-z-1.6],[x+1.4,-185.2]],1,[round(x,-z,.57)]),iron,0,low,0)
    fix('Count rocker foot '+id,x,332,184,1.6,1,10.4)
  }
  const entry={down:[-168,340],top:[-163,340],divisor:[-155,340],signs:[-150,340],compare:[-133,340],order:[-124.2,338]}
  piece('fixed','Count bar',extrude([[left-.8,336.2],[left-.8,341.8],[right+.8,341.8],[right+.8,336.2]],1.5,Object.values(entry).map(([x,y])=>round(x,y,.36))),iron,0,0,196)
  for(const id of Object.keys(ways))line('fixed','Count line '+id,ways[id],.4,4,Object.keys(ways).indexOf(id)%2?copper:steel)

  const wheelsOf=Object.fromEntries(counting.map(id=>{
    const c=places[id],{r,start}=wheels[id],zw=centre(id),p=step(id),free=disc.lift-pitch(id)
    const drum=turned(id),tip=axle-disc.lift+pitch(id)/2
    // The cam and its tappet.
    const o=K.camshaft('cam.'+id,'Count cam '+id,disc,id,copper,c.x,cam.y,cam.z,1.5)
    const T0=[piece('tappet.'+id,'Count knife '+id,across([[-.38,1.6],[.38,1.6],[0,0]],.8),rim,c.x,cam.y+disc.base,cam.z),
      rod('tappet.'+id,'Count tappet '+id,steel,c.x,(cam.y+disc.base+1.5+head-1)/2,cam.z,.5,head-1-cam.y-disc.base-1.5),
      collar('tappet.'+id,'Count tappet collar '+id,brass,c.x,325.3,cam.z,1.2,.5,.6,1),
      block('tappet.'+id,'Count tappet head '+id,steel,(c.x+c.clear)/2,head-.5,176,Math.abs(c.clear-c.x)+1.8,1,1.6)]
    const press=spring('spring.'+id,'Count tappet spring '+id,c.x,325.6,cam.z,1,1)
    // Two slides over the tappet. A spacer fills the gap below either.
    const slide=(k,x,body)=>{
      const S=[block(body,'Count foot '+k+' '+id,copper,x,341.7,179.95,1.8,1,10.1),
        piece(body,'Count ear '+k+' '+id,extrude(rectangle(-.9,338,.9,341.2),.8,[round(0,339.2,.45)]),copper,x,0,181.8),
        rod(body,'Count guide '+k+' '+id,steel,x,348.35,184,.45,12.3),collar(body,'Count rest '+k+' '+id,brass,x,low+.7,184,.75,.42,.4,1)]
      const B=k+'.'+id,P=[block(B,'Count spacer '+k+' '+id,amber,x,339.2,178.05,1.8,3.8,1.7),
        rod(B,'Count stem '+k+' '+id,steel,x,339.2,182.05,.3,6.3,2),block(B,'Count shoe '+k+' '+id,brass,x,337.77,185.6,1.8,6.25,.8)]
      const back=spring('back.'+k+'.'+id,'Count return '+k+' '+id,x,339.2,182.2,2,.65)
      return {S,P,x,set:(rise,t)=>{
        for(const q of S)shift(q,0,rise)
        for(const q of P)shift(q,0,rise,-t)
        back(182.2,185.2-t)
        return rise
      }}
    }
    const up=slide('step',c.x,'pawl.'+id),off=slide('clear',c.clear,'riser.'+id)
    // Springs ride in the ears of their slides.
    const backs=['step','clear'].map(k=>parts.get('Count return '+k+' '+id))
    // The pawl swings on a lug of its slide.
    const h=tip-344.5
    up.S.push(block('pawl.'+id,'Count pawl lug '+id,copper,c.x-.85,343.7,179,.6,3,1.6),rod('pawl.'+id,'Count pawl pin '+id,steel,c.x-.3,344.5,179,.35,1.7,0))
    const pawl=piece('pawl.'+id,'Count pawl '+id,across([[3.4,h-.16],[2.64,h],[2,h],[-.8,3],[-.9,0],[-.5,-.9],[.5,-.9],[.9,0],[.9,1.2],[2.1,h-1.7]],1,[round(0,0,.36)]),amber,c.x,344.5,179)
    const nip=spring('pawlSpring.'+id,'Count pawl spring '+id,c.x,348.3,180,2,.6)
    // The click hangs over the wheel and leans on a face towards its pivot.
    const face=(c.face-.5)*p,yp=axle+r-1,at=(q,b)=>[-(zw+q*Math.cos(b)),axle+q*Math.sin(b)],near=face-.02/r
    const arm=[at(r-c.depth+.1,near),at(r+1.3,near),[-(zw+6),axle+r+.9],[-184,yp+1],[-185.3,yp+1],[-186,yp+.3],[-186,yp-.3],[-185.3,yp-1],[-178,yp-.8],at(r+.3,face-1.9*p),at(r+.25,face-1.05*p),at(r+.25,face-.75*p)]
    const click=pivot(c.x,yp,185)
    click.add(piece('click.'+id,'Count click '+id,across(arm.map(([z,y])=>[z+185,y-yp]),1,[round(0,0,.52)]),amber,c.x,yp,185))
    click.add(rod('click.'+id,'Count click bar '+id,steel,(c.x+c.clear)/2,yp,178,.35,Math.abs(c.clear-c.x)+.9,0))
    const reach=-(zw+(r-c.depth)*Math.cos(face))+185,gap=1.9
    off.S.push(rod('riser.'+id,'Count riser '+id,rim,c.clear,(342.2+yp-.35-gap)/2,178,.4,yp-.35-gap-342.2))
    fix('Count click post '+id,c.x-1.3,(353.5+yp+6)/2,185.2,.8,yp+6-353.5,2)
    rod('fixed','Count click pin '+id,steel,c.x-.35,yp,185,.44,1.9,0)
    fix('Count click hood '+id,c.x-.4,yp+5.6,183.1,2.6,.8,6.2)
    const hold=spring('clickSpring.'+id,'Count click spring '+id,c.x,yp+1,181,1,.8)
    // Arbor, wheel and drum turn as one between two cheeks.
    for(const [k,x] of [['a',c.a],['b',c.b]])
      piece('fixed','Count cheek '+k+' '+id,across([[-(zw-2.4),353.4],[-(zw-2.4),358.6],[-184.2,358.6],[-184.2,352.6]],1,[round(-zw,axle,.95)]),iron,x,0,0)
    const wheel=pivot(0,axle,zw),W='wheel.'+id
    wheel.add(rod(W,'Count arbor '+id,steel,(c.a+c.b)/2,axle,zw,.9,Math.abs(c.b-c.a)+1.4,0))
    wheel.add(piece(W,'Count wheel '+id,saw(id),brass,c.x,axle,zw))
    wheel.add(collar(W,'Count drum '+id,copper,c.drum[0],axle,zw,drum-.12,.9,c.drum[1],0))
    const inner=c.a+.5,outer=c.drum[0]-c.drum[1]/2
    spring('returnSpring.'+id,'Count return spring '+id,inner,axle,zw,0,1.4)(inner,outer)
    cordX[id].forEach((x,k)=>{const cord=id==='place'?'place.'+k:id;strand('cord.'+cord,'Count cord '+cord,[x,...tangent(axle,zw,drum,ways[cord][0])],ways[cord][0])})
    // Pins for the end of a scan. Each comes to the bottom at its own tooth.
    if(id==='place')for(const [k,R] of Object.entries(feelers)){
      const b=-pi/2-(start-pins[k])*p
      wheel.add(rod('pin.'+k,'Count end pin '+k,rim,c.x+1.65,axle+R*Math.sin(b),zw+R*Math.cos(b),.3,1.9,0))
    }
    return [id,(f,phi,spare)=>{
      const lift=f.lift,rise=Math.max(0,lift-play),[a,,,d]=disc.laws[id],out=ease(phi,d,d+5)
      const inward=k=>{const held=f[k]?shove:0;return phi<a?spare[k]:phi<=d?held:held+(spare[k]-held)*out}
      const s=inward('step'),t=inward('clear'),u=f.step?rise:0,v=f.clear?rise:0
      o.rotation.z=angleOf(phi)+pi
      for(const q of T0)shift(q,0,lift)
      press(325.6+lift,331.5)
      up.set(u,s);off.set(v,t)
      backs[0].position.y=339.2+u;backs[1].position.y=339.2+v
      const swing=Math.asin((c.depth+.25)/h)*(1-f.engaged)
      pawl.position.y=344.5+u;pawl.rotation.x=swing
      nip(179.8+3.8*Math.sin(swing),183.55);parts.get('Count pawl spring '+id).position.y=348.3+u
      const part=f.falling||!f.step?0:(f.from-f.tooth)%1*c.depth,lifted=Math.max(0,v-gap)
      const tilt=Math.max(Math.asin(part/reach),Math.asin(lifted/7))
      click.g.rotation.x=tilt
      hold(yp+1.35+4.9*Math.sin(tilt),yp+5.2)
      wheel.g.rotation.x=-(start-f.tooth)*p
      return {s,t}
    }]
  }))

  // Rockers draw a step spacer out by the collar on its tail. That of the row
  // stands between two collars, so spacer, rocker and wire always move together:
  // a digit stops the wire and keeps the spacer out.
  const tails={
    row:[rod('step.row','Count tail row',steel,-155,335,187.5,.3,3.1,2),...[['outer',188.8],['inner',187.2]].map(([k,z])=>collar('step.row','Count tail collar '+k,brass,-155,335,z,.9,.3,.3))],
    place:[rod('step.place','Count tail place',steel,-133.65,335,187.75,.25,3.7,2),block('step.place','Count tail plate',brass,-133.15,335,189.44,1.5,1.4,.3)]
  }
  const button=block('clear.place','Count button',brass,-124.2,336.2,187.05,.8,4.8,2.1)
  const tilting=(id,B,arms)=>{
    const {x,z}=rockers[id],g=pivot(x,0,z)
    for(const [k,y,dx,dz,w,h,d] of arms)g.add(block(B,'Count '+k+' '+id,copper,x+dx,y,z+dz,w,h,d))
    return {...g,set:s=>{g.g.rotation.y=Math.asin(s/4.4)*(id==='row'?-1:1)}}
  }
  const tipRow=tilting('row','rocker.row',[['near arm',334.1,2.4,0,4.8,.9,.8],['tail arm',337.2,0,1.6,.8,.8,3]])
  const tipPlace=tilting('place','rocker.place',[['near arm',336.3,-2.25,0,4.5,4.6,.8],['far arm',338,2.5,0,5,1.4,.8],['home arm',333.7,0,2.4,.8,1,4.8]])
  const finger=tilting('place','finger',[['finger',349,-1.7,0,2.2,2.8,.8]])
  tipRow.add(rod('rocker.row','Count rocker row',steel,-159.4,339.9,187,.5,14.8))
  tipPlace.add(rod('rocker.place','Count rocker place',steel,-128.8,343,187.7,.5,21))
  tipPlace.add(collar('rocker.place','Count rocker cap',brass,-128.8,353.2,187.7,1,.45,.5,1))
  finger.add(collar('finger','Count finger hub',brass,-128.8,349,187.7,1,.55,2.8,1))
  spring('fingerSpring','Count finger spring',-128.8,350.4,187.7,1,.8)(350.45,352.9)

  // The feelers under the place wheel run in slots of one block. Each bears on
  // the finger, which tips by a full stroke of the shortest.
  const px=places.place.x,zw=centre('place'),stroke=R=>R*Math.sin(step('place')),tip=1.02
  piece('fixed','Count feeler block',extrude(rectangle(px+.7,346.5,px+5,352.5),1.8,[rect(px+1.6,347.77,px+2.4,348.23),rect(px+1.6,348.77,px+4.45,349.23),rect(px+1.6,349.77,px+4.45,350.23)]),iron,0,0,184.1)
  piece('fixed','Count feeler plate',across([[-180.3,346.5],[-180.3,352.5],[-184,352.5],[-184,346.5]],1,[round(-181.3,347.4,.32),round(-181.3,351.6,.32)]),iron,-122,0,0)
  const feel=Object.entries(feelers).map(([k,R])=>{
    const wire=[],y=axle-R,B='feeler.'+k,front=zw+.32-stroke(R),end=187.7-stroke(R)
    const o=[block(B,'Count feeler '+k,rim,px+2,y,(front+end)/2,.7,.4,end-front),block(B,'Count shoulder '+k,brass,px+1.55,y,178.6,1.6,.7,.6)]
    if(k!=='end'){
      const down=k==='I',edge=down?347.1:351.9
      // A button on the wire stands between two lips, which slide past it when
      // a pin pushes the feeler.
      const at=down?347.4:351.6,s=down?1:-1
      o.push(block(B,'Count feeler lug '+k,copper,px+2.8,(edge+(down?y+.2:y-.2))/2,180.6,.8,Math.abs(edge-y)+.2,2))
      o.push(block(B,'Count feeler bridge '+k,copper,px+3.65,at+s*.95,180.6,.9,.3,2),block(B,'Count feeler lip '+k,copper,px+4.05,at+s*.7,180.6,.3,.8,2))
      wire.push(rod('wire.'+k,'Count feeler wire '+k,steel,(px+3.4-121.5)/2,at,181.3,.22,-121.5-px-3.4,0),collar('wire.'+k,'Count feeler button '+k,brass,px+3.5,at,181.3,.6,.2,.35,0))
    }
    const push=spring('feelerSpring.'+k,'Count feeler spring '+k,px+1.2,y,179,2,.33)
    return (e,out)=>{
      for(const q of o)shift(q,out,0,e)
      for(const q of wire)shift(q,out)
      push(178.9+e,183.2);parts.get('Count feeler spring '+k).position.x=px+1.2+out
    }
  })

  // Wires from the plungers, the counter blade and the magnitude dog.
  const near={}
  for(const [k,[x,y]] of Object.entries(entry)){
    const soft=k==='divisor'||k==='compare',B='wire.'+k,tipZ=soft?192.7:k==='order'?189.25:186
    const o=[rod(B,'Count wire '+k,steel,x,y,(tipZ+196.4)/2,.3,196.4-tipZ,2)]
    let push=()=>{}
    if(soft){o.push(collar(B,'Count cup '+k,brass,x,y,192.4,1,.3,.6));push=spring('buffer.'+k,'Count buffer '+k,x,y,186,2,.5)}
    near[k]=(p,t)=>{for(const q of o)shift(q,0,0,-p);push(186-t,192.1-p)}
  }
  const digit=rod('wire.digit','Count wire digit',steel,(-158.33-147.2)/2,337.2,189.6,.22,11.13,0)
  piece('fixed','Count digit bush',across([[-188.6,336.4],[-188.6,338],[-196,338],[-196,336.4]],1,[round(-189.6,337.2,.3)]),iron,-147.9,0,0)

  // Their far ends. The spacers push most wires home again. Only the feelers
  // need a spring at the key.
  const under={divisor:[-127],compare:[-154],I:[-158.5],width:[-122.5]},sourceZ=163.5
  piece('fixed','Count rail',extrude(rectangle(-161,271.4,-119.8,279.4),1.6,Object.keys(under).flatMap(k=>k==='I'?[round(-158.5,277.2,.36),round(-158.5,272.8,.36)]:[round(under[k][0],275,.36),...k==='width'?[round(-122.5,277.2,.3)]:[]])),iron,0,0,164.6)
  for(const x of [-160.4,-120.4])fix('Count rail arm '+x,x,279.2,169.4,1.2,1.2,8.2)
  const source={}
  for(const [k,[x]] of Object.entries(under)){
    const B='wire.'+k,ys=k==='I'?[277.2,272.8]:[275],o=[block(B,'Count key '+k,brass,x,275,170.85,1.6,k==='I'||k==='width'?6:1.6,.7)]
    const push=ys.flatMap((y,i)=>{o.push(rod(B,'Count pin '+k+' '+i,steel,x,y,(sourceZ+170.5)/2,.3,170.5-sourceZ,2));return k==='divisor'||k==='compare'?[]:[spring('wireSpring.'+k,'Count key spring '+k+' '+i,x,y,165.4,2,.7)]})
    source[k]=p=>{for(const q of o)shift(q,0,0,-p);for(const f of push)f(165.4,170.5-p)}
  }
  piece('fixed','Count decade plate',across([[-142.1,72.6],[-142.1,80.4],[-145,80.4],[-145,72.6]],1.2,[round(-143.2,74.5,.36),round(-143.2,78.5,.36)]),iron,48.9,0,0)
  for(const [k,y,z] of [['down',78.5,151.43],['top',74.5,150.44]]){
    const B='wire.'+k,o=[block(B,'Count key '+k,brass,52.12,y,(z+.3+142.7)/2,.25,.8,z+.3-142.7),rod(B,'Count pin '+k+' 0',steel,49.95,y,143.2,.3,4.3,0)]
    source[k]=p=>{for(const q of o)shift(q,-p)}
  }
  {
    const o=[block('wire.signs','Count key signs',brass,-194.5,300,20.15,1.6,1.6,.7),rod('wire.signs','Count pin signs 0',steel,-194.5,300,23.3,.3,5.6,2)]
    piece('fixed','Count signs plate',extrude(rectangle(-195.7,298.6,-193.3,302.4),1,[round(-194.5,300,.36)]),iron,0,0,25.5)
    fix('Count signs arm',-194.5,302.1,21,1.6,.7,8)
    source.signs=p=>{for(const q of o)shift(q,0,0,p)}
  }
  // The blade of the counters stands off its wire until a digit moves it.
  const blade=rod('wire.digit','Count blade pin',steel,-324.2,267.5,66.2,.2,6.3,0)
  piece('fixed','Count blade plate',across([[-65.2,266.7],[-65.2,270.2],[-67.2,270.2],[-67.2,266.7]],1,[round(-66.2,267.5,.3)]),iron,-321.9,0,0)
  fix('Count blade arm',-325.05,269.8,63.5,7.3,.8,7.4)
  // A notched plate on the magnitude dog lifts a pin for either answer.
  const V=[[-4.2,288.8],[-4.2,291.8],[-2.6,291.8],[-.5,289.8],[.5,289.8],[2.6,291.8],[4.2,291.8],[4.2,288.8]]
  const notch=[piece('dog','Count notch',extrude(V,6.6),amber,-197,0,186.5),block('dog','Count notch foot',brass,-197,287.7,183.5,1.2,2.4,.6)]
  const pin=[rod('wire.order','Count pin order',steel,-197,294.6,188.5,.4,9.6),collar('wire.order','Count pin collar',brass,-197,293.6,188.5,1.1,.4,.6,1)]
  piece('fixed','Count dog plate',along([[-198.2,-187.2],[-198.2,-189.8],[-193.1,-189.8],[-193.1,-187.2]],1,[round(-197,-188.5,.46)]),iron,0,299,0)
  fix('Count dog post',-193.6,296.2,188.5,1,5.6,2.4);fix('Count dog foot',-193.6,293.4,184.2,1,.8,11)
  const slope=x=>289.8+2*Math.max(0,Math.min(1,(Math.abs(x)+.4-.5)/2.1))

  // Stops: a bead on each cord hangs in its guide as high as the wheel says.
  const beads=Object.entries(stops).flatMap(([k,{x,y,z,beads}])=>{
    const xs=beads.map(b=>b[1]),lo=Math.min(...xs)-1.5,hi=Math.max(...xs)+1.5,from=k==='bank0'?-357:lo,mouth=ways[beads[0][0].replace('wire.','')].at(-1)[1]
    fix('Count stop '+k,(from+hi)/2,y-1.3,z,hi-from,2.6,3)
    piece('fixed','Count stop head '+k,along([[lo,-(z-1.4)],[lo,-(z+1.4)],[hi,-(z+1.4)],[hi,-(z-1.4)]],1,xs.map(q=>round(q,-z,.3))),iron,0,mouth-.6,0)
    xs.forEach((q,i)=>fix('Count stop post '+k+' '+i,q,(y+mouth-1.1)/2,z+(k==='comb'?1.6:-1.6),.8,mouth-1.1-y,.5))
    if(k==='comb')fix('Count stop arm comb',-38,179,84.2,1.6,1.4,24.6)
    else if(k==='bank3')fix('Count stop arm '+k,x,286.6,155.75,1.4,1.2,8.5) // up to the comb of the keys
    else fix('Count stop arm '+k,x,287.2,161.7,1.4,1.2,20.6)
    return beads.map(([cord,q,unit])=>{
      const B=cord.startsWith('wire')?'wire.I':'cord.'+cord,o=[block(B,'Count bead '+cord,copper,q,y+.55,z,1.3,.9,1.2)],wire=rod(B,'Count bead wire '+cord,rim,q,0,z,.15,1)
      const wired=cord.startsWith('wire'),push=wired?()=>{}:spring('stopSpring.'+cord,'Count bead spring '+cord,q,y+1,z,1,.55)
      // A cord pulls its bead up. The wire of I pushes its bead down.
      return [cord,n=>{const up=wired?shove-n:n*unit;shift(o[0],0,up);const a=y+1+up;wire.scale.y=mouth-a;wire.position.y=(mouth+a)/2;push(a,mouth-1.1)}]
    })
  })
  const show=Object.fromEntries(beads)

  // A large and a small drum bring the travel of the comb down to an eighth.
  const D=pivot(comb.x,comb.y,comb.z),{y:cy,z:cz}=comb
  D.add(rod('comb.drum','Count comb arbor',steel,-29.7,cy,cz,.6,9.8,0));D.add(collar('comb.drum','Count comb wheel',brass,comb.x,cy,cz,comb.R-.12,.6,1,0))
  D.add(collar('comb.drum','Count comb drum',copper,-30.1,cy,cz,comb.r-.12,.6,3,0));D.add(rod('comb.drum','Count comb mark',rim,comb.x+.6,cy+5.5,cz,.4,.3,0))
  fix('Count comb bracket',-34,cy,73.4,2,6,5.8)
  piece('fixed','Count comb cheek',across([[-75.8,cy-3],[-75.8,cy+3],[-88.4,cy+3],[-88.4,cy-3]],1.4,[round(-cz,cy,.65)]),iron,-33.75,0,0)
  spring('comb.spring','Count comb spring',-33,cy,cz,0,1.2)(-33.05,-31.6)
  const mouths=['comb.J','comb.Q','comb.scan'].map(k=>ways[k][0])
  piece('fixed','Count comb plate',extrude(rectangle(-34.4,279.6,-29,290.4),1,mouths.map(([x,y])=>round(x,y,.65))),iron,0,0,87.4)
  ;['comb.Q','comb.scan','comb.J'].forEach((k,i)=>strand('cord.'+k,'Count cord '+k,[-31+.9*i,...tangent(cy,cz,comb.r,ways[k][0])],ways[k][0]))
  const pull=rod('comb.cord','Count comb cord',rim,comb.x,0,comb.cord,.12,1)

  function update(s,t){
    const p=felt(s,t),f=t.counts,z=f.place,turn=(wheels.place.start-z.tooth)
    // How far each pin has pushed its feeler. Two feelers wait beside the wheel.
    const inn={end:0,I:2*(1-p.I/2),width:2*(1-p.width/2)}
    const pushed=Object.entries(feelers).map(([k,R])=>{
      const left=z.tooth-pins[k],e=inn[k]>.4||left>=1||left<-.01?0:stroke(R)-R*Math.sin(Math.max(0,left)*step('place'))
      return Math.max(0,e)
    })
    feel.forEach((move,i)=>move(pushed[i],Object.values(inn)[i]))
    const last=Math.max(0,...Object.values(feelers).map((R,i)=>(pushed[i]-(stroke(R)-tip))/tip))
    const dog=slope(p.order)-289.8,tipped=Math.max(0,Math.min(1,Math.max(last,dog/2))),drawn=Math.min(1,p.digit/1.2)
    const spare={
      decade:{step:p.down,clear:p.top},row:{step:Math.min(p.divisor,shove*(1-drawn)),clear:p.signs},
      place:{step:Math.min(p.compare,shove*(1-tipped)),clear:shove*tipped}
    }
    const now=Object.fromEntries(counting.map(id=>[id,wheelsOf[id](f[id],t.phi,spare[id])]))
    const tilt={row:1-now.row.s/shove,place:now.place.t/shove}
    tipRow.set(2*tilt.row-1);tipPlace.set(2*tilt.place-1);finger.set(2*Math.max(last,tilt.place)-1)
    for(const id of ['row','place'])for(const q of tails[id])shift(q,0,f[id].step?Math.max(0,f[id].lift-play):0,-now[id].s)
    shift(button,0,z.clear?Math.max(0,z.lift-play):0,-now.place.t)
    for(const k of ['down','top','signs','order'])near[k](k==='order'?tilt.place*shove:p[k],0)
    near.divisor(p.divisor,now.row.s);near.compare(p.compare,now.place.s)
    shift(digit,-1.2*tilt.row);shift(blade,1.2*tilt.row)
    for(const k of Object.keys(source))source[k](p[k])
    for(const q of notch)shift(q,p.order)
    for(const q of pin)shift(q,0,tilt.place*shove)
    const lift=t.selector?.lift??s.lift??0
    for(const [k,n] of [['decade',f.decade.tooth],['row',f.row.tooth],...[0,1,2,3].map(i=>['place.'+i,z.tooth]),...['J','Q','scan'].map(i=>['comb.'+i,lift/8]),['wire.I.scan',p.I]])show[k](n)
    D.g.rotation.x=-lift/comb.R
    pull.scale.y=cy-140-lift;pull.position.y=(cy+140+lift)/2
  }
  return {root,parts,update}
}
function rectangle(x0,y0,x1,y1){return [[x0,y0],[x0,y1],[x1,y1],[x1,y0]]}
