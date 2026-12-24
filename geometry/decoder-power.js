import {buildActuator} from './actuator.js'
import {decisionGear} from './decision.js'
// [CONCEIVED] Encoder drive and gauging gear. All dimensions are in mm.
// A closed bore and two faces share the exact solver's profile stations.
import * as T from 'three'
import {profiles,baseCircle,gaugeY,nose,park,buffer,zero} from '../core/decoder-power.js'
import {winder,differentialCase} from './gearing.js'
import {reelY} from '../core/gearing.js'
import {lanes,fitted} from '../core/decoder.js'

function annularCam(c){
  const points=[],indices=[],w=(c.w??2)/2
  for(let i=0;i<c.count;i++){
    const a=i*2*Math.PI/c.count
    for(const [x,r] of [[-w,1.5],[-w,c.cut[i]],[w,c.cut[i]],[w,1.5]])
      points.push(x,-r*Math.sin(a),r*Math.cos(a))
    for(let j=0;j<4;j++){
      const k=i*4+j,l=i*4+(j+1)%4,m=(k+4)%(4*c.count),n=(l+4)%(4*c.count)
      indices.push(k,m,l,l,m,n)
    }
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(points,3))
  g.setIndex(indices);g.computeVertexNormals()
  return g
}

export function buildPower({block,rod,piece,collar,conduit},{iron,brass,steel,copper,rim,amber}){
  const box=(...args)=>block('power',...args)
  const pin=(...args)=>rod('power',...args)
  const tube=(n,path)=>conduit('power','Cord '+n,path,.35,3)
  const tools={box,pin,piece,collar,conduit},metals={iron,brass,steel,copper,rim,amber}
  const shaft=pin('Extension axle',steel,9,311,55,1.5,36,0)
  collar('power','Auxiliary journal',brass,-7,311,55,3,1.5,2,0)
  box('Auxiliary foot',iron,-7,288,55,2,40,3)
  box('Auxiliary stay',iron,11,267,55,38,2,2)
  box('Winder rail',iron,10,305,90,36,2,7)
  box('Winder stay',iron,29,289,90,2,30,2)
  // Cable casing routes avoid the three existing return lines.
  const routes=[
    [[-3,311,106],[-3,297,106],[-3,297,147],[169,297,147],[169,81,147],[169,81,145]],
    [[3,311,108],[3,287,108],[3,287,121],[123,287,121],[123,77,121],[129,77,121]],
    [[9,311,112],[9,293,112],[9,293,140],[132,293,140],[132,92,140],[139.25,92,140],[139.25,85,140]],
    [[15,311,114],[15,305,114],[15,305,266],[174,305,266],[174,96,266],[174,96,253]],
    [[21,311,165],[28,311,165],[28,311,259],[174,311,259],[174,104,259],[174,104,253]]
  ]
  const wheels=profiles.map((c,i)=>{
    const {id,x}=c
    const cam=piece('power','Timing '+id,annularCam(c),i%2?copper:brass,x,311,55)
    const knife=piece('power','Stylus '+id,new T.ConeGeometry(.3,3,12),steel,x,311,0)
    knife.rotation.x=-Math.PI/2
    const push=pin('Plunger '+id,steel,x,311,0,.25,1,2)
    const wind=winder(tools,metals,c,i,routes[i])
    return d=>{
      cam.rotation.x=d.angle
      const z=55+baseCircle+d.gear.throws[i]/c.gain
      knife.position.z=z+1.5
      const end=wind(d)
      push.position.z=(z+3+end)/2
      push.scale.y=end-z-3
    }
  })
  // Slides in the two slotted end fittings allow the clamp and bail
  // to follow the tray's 5 mm fore-and-aft travel.
  const tray=pin('Tray core',steel,169,81,0,.35,1,2)
  const clamp=pin('Clamp core',steel,0,77,121,.35,1,0)
  const cheek=box('Clamp shoe',brass,136,77,124,1,1,8)
  const bail=pin('Bail core',steel,139.25,0,140,.3,1)
  const tongue=box('Bail tongue',brass,139.25,0,0,.5,1,15)
  const seat=box('Bail seat',copper,139.25,0,140,.6,1,1)
  const sockets=[['tray',169,81,145,2],['clamp',129,77,121,0],['lift',139.25,84,140,1]]
  for(const [name,x,y,z,axis] of sockets)collar('power','Mount '+name,brass,x,y,z,1,.35,2,axis)
  box('Tray support',iron,178.75,81,145,17.5,1,1)
  box('Tray stay',iron,188,81,153.25,1,1,17.5)
  box('Clamp support',iron,129,77,116,1,1,8)
  box('Lift support',iron,133.875,84,140,8.75,1,1)
  box('Lift stay',iron,129,84,126.25,1,1,28.5)
  // Graduated pins follow the three retained fence banks. A gauge can
  // reach only a pin lowered through the full four millimetre stroke.
  const probes=[]
  for(let j=0;j<3;j++)for(const {id,x} of fitted[j].map(id=>lanes[id])){
    const end=nose(id)-5
    const o=box('Address '+j+'.'+id,brass,x,0,0,.54,.6,end-124.5)
    probes.push({j,id,end,o})
  }
  const coilMesh=new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:161},(_,i)=>
    new T.Vector3(.6*Math.cos(i*Math.PI/8),.6*Math.sin(i*Math.PI/8),i/160))),160,.105,6)
  coilMesh.computeBoundingBox()
  const {min,max}=coilMesh.boundingBox
  coilMesh.translate(0,0,-min.z).scale(1,1,1/(max.z-min.z))
  const coil=(id,x,y)=>piece('power',id,coilMesh,copper,x,y,0)
  // The nose bar stands ahead of the gauge on two conical springs, each
  // in a slot milled through the body. Solid, the bar is the hard face.
  const cone=new T.TubeGeometry(new T.CatmullRomCurve3(Array.from({length:65},(_,i)=>
    new T.Vector3((.55-.35*i/64)*Math.cos(i*Math.PI/8),(.55-.35*i/64)*Math.sin(i*Math.PI/8),i/64))),64,.05,6)
  cone.computeBoundingBox()
  const span=cone.boundingBox
  cone.translate(0,0,-span.min.z).scale(1,1,1/(span.max.z-span.min.z))
  function nosed(name,x,y,width,at,metal,reach){
    const s=new T.Shape(),half=width/2
    s.moveTo(-half,.35);s.lineTo(half,.35);s.lineTo(half,-.35)
    for(const c of [...at].reverse()){
      s.lineTo(c-x+.7,-.35);s.lineTo(c-x+.7,.15);s.lineTo(c-x-.7,.15);s.lineTo(c-x-.7,-.35)
    }
    s.lineTo(-half,-.35)
    s.closePath()
    // Unit blank, so the installed size is its scale like any other bar.
    const body=new T.ExtrudeGeometry(s,{depth:1,bevelEnabled:false}).translate(0,0,-.5).rotateX(Math.PI/2).scale(1/width,1,1/.7)
    const o=piece('power',name,body,metal,x,y,0)
    o.scale.set(width,1,.7)
    const bar=box(name+' nose',copper,x,y,0,width,.8,.3)
    const guides=at.map((c,i)=>[pin(name+' guide '+i,steel,c,y,0,.1,reach,2),piece('power',name+' cushion '+i,cone,copper,c,y,0)])
    return (z,stop)=>{
      // The stop holds the bar while the body closes the last half millimetre.
      const front=Math.max(z-buffer,stop),back=z+.8
      o.position.z=z+.65
      bar.position.z=front+.15
      for(const [guide,wire] of guides){
        guide.position.z=front+.3+reach/2
        wire.position.z=front+.3
        wire.scale.z=back-front-.3
      }
    }
  }
  const rack=[],fingers=[]
  // Static guide blocks locate both ends of each signal dog in Y.
  // The projecting nose can move in X while its socket follows Z.
  const beam=box('Branch slide',steel,183,101,0,1,94,1)
  for(let j=0;j<4;j++){
    const y=gaugeY(j)
    const gauge=nosed('Gauge '+j,159.5,y,39.6,[143,167],brass,1.4)
    const finger=box('Branch finger '+j,copper,0,y,0,4,1,1)
    const socket=box('Dog socket '+j,iron,0,y,0,1,1,1)
    const spindle=pin('Gauge rod '+j,steel,174,y,0,.35,2,2)
    const spring=coil('Gauge return '+j,174,y)
    const button=pin('Spring button '+j,rim,174,y,0,.8,.5,2)
    rack.push({gauge,spindle,spring,button})
    fingers.push({finger,socket})
  }
  // Fixed frame and guide lands for the four longitudinal rods.
  // Keep the slot centre clear across the entire 36 mm stroke.
  for(const z of [163,253]){
    // The rear standard straddles the steam regulator.
    const high=z===253
    box('Gauge standard '+z,iron,188,high?94:77,z,2,high?120:154,2)
    if(!high)box('Gauge foot '+z,brass,188,1,z+2,4,2,2)
    else{
      box('Gauge saddle',iron,187.5,33,255,3,2,24)
      for(const [name,at,k] of [['front',244,-1],['rear',266,1]]){
        box('Gauge leg '+name,iron,187,16,at,2,32,2)
        box('Gauge foot '+name,brass,187,1,at+2*k,4,2,2)
      }
    }
  }
  box('Gauge cap',iron,188,155,208,2,2,92)
  box('Gauge bed',iron,188,48,208,2,2,88)
  box('Search rail',iron,181,100,253,12,2,2)
  box('Search web',iron,174,100,253,2,6,2)
  box('Gauge spine',iron,177,101,165,1,94,2)
  box('Gauge bracket',iron,182.25,48,165,9.5,2,2)
  box('Gauge post',iron,177,51,165,1,6,2)
  for(let j=0;j<4;j++){
    const y=gaugeY(j)
    for(const k of [-1,1])
      box('Gauge way '+j+' '+k,brass,177,y+k*1,188,1,1,44)
  }
  box('Reference bed',iron,173,65.5,199,10,2,2)
  box('Reference post',iron,172,65.5,181,1,2,34)
  box('Reference web',iron,174.5,65.5,164,4,2,1)
  // A fork slides lengthwise along each signal rail. Its toe moves
  // across the end of the corresponding gauge only on full selection.
  const selectors=Array.from({length:4},(_,j)=>{
    const y=gaugeY(j)+2
    box('Signal bearing '+j,iron,186,y,163,2,2,2)
    const rod=box('Signal '+j,copper,0,y,163,1,.6,.6)
    const rail=box('Signal rail '+j,brass,0,y,186,1,1,46)
    return {rod,rail}
  })
  const actuator=buildActuator(tools,metals,annularCam)
  const decisions=decisionGear(tools,metals)
  const cross=box('Search crossbar',iron,174,101,0,2,94,1)
  const pushers=[96,104].map(y=>pin('Search core '+y,steel,174,y,0,.35,1,2))
  for(const y of [96,104])collar('power','Search socket '+y,brass,174,y,253,1,.35,2)

  // The return lines run from the first gauge, selected dog and a
  // short reference stop to a differential above the index fork.
  const reference=nosed('Reference stop',169,67,2,[169],brass,.7)
  const refSpring=coil('Reference return',174,67)
  const refTie=box('Reference tie',steel,171.5,67,0,7,1,1)
  box('Zero abutment',iron,169,67,199,2,1,2)
  box('Selected bearing stay',iron,185.5,101,233,3.2,1,1)
  box('Rear support',iron,188,48,265,2,2,22)
  box('Reel post',iron,188.5,59,272,1,20,2)
  box('Origin tie',iron,178.95,56,270,16.1,1,1)
  box('Zero tie',iron,178.45,67,274,17.1,1,1)
  box('Bearing plate',iron,187.5,62,272,1,14,4)
  const outputs=[['origin',170,56,270],['selected',183,101,233],['zero',169,67,274]]
    .map(([name,x,y,z],i)=>{
      const line=pin('Input wire '+name,steel,x,y,0,.27,1,2)
      collar('power','Gauge bearing '+name,brass,x,y,z,.9,.27,2)
      const end=250+(i?1.8:-1.8),h=reelY[i]
      const lane=236+i*6
      conduit('power','Cord '+name,[[x,y,z],[x,y,z+12],[lane,y,z+12],[lane,h+7,z+12],
        [lane,h+7,89],[end,h+7,89],[end,h,89]],.25,1)
      return d=>{
        const a=[d.gauges[0]+1,d.target+2,d.reference+2][i]
        line.position.z=(a+z)/2
        line.scale.y=z-a
      }
    })
  const gearbox=differentialCase(tools,metals)
  const slides=[396,394].map((y,i)=>pin('Output wire '+i,steel,0,y,66.75,.36,1,0))
  function length(o,start,end,axis='z'){
    o.position[axis]=(start+end)/2
    o.scale.y=end-start
  }
  return (f,inputs)=>{
    const d=f.drive,r=f.register
    shaft.rotation.y=d.angle
    for(const move of wheels)move(d)
    length(tray,125.5+r.back,145)
    length(clamp,129,135.5-r.open,'x')
    cheek.position.x=136-r.open
    tongue.position.y=76-r.depth
    tongue.position.z=136+r.back
    seat.position.y=77-r.depth
    length(bail,77.5-r.depth,84,'y')
    for(const {j,id,end,o} of probes){
      o.position.z=(124.5+end)/2+r.back
      o.position.y=gaugeY(j)+4-(r.drops[j]===id?r.depth:0)
    }
    const rear=247+buffer-d.drive
    cross.position.z=rear+.5
    for(const o of pushers)length(o,rear+1,253)
    beam.position.z=d.target+1.5
    rack.forEach(({gauge,spindle,spring,button},j)=>{
      const a=d.gauges[j]
      gauge(a,d.stops[j])
      spindle.position.z=a+2
      button.position.z=a+3.25
      spring.position.z=a+3.5
      spring.scale.z=rear-a-3.5
      const {finger,socket}=fingers[j],u=d.dogs[j]/2
      const {rod,rail}=selectors[j]
      rail.position.x=181.5-2*u
      rod.scale.x=185-rail.position.x-.5
      rod.position.x=185-rod.scale.x/2
      finger.position.z=d.target+1.5
      finger.scale.x=2+2*u
      finger.position.x=181.5-u
      finger.material=u===1?amber:copper
      socket.position.set(rail.position.x,gaugeY(j)+1,d.target+1.5)
    })
    actuator(d)
    decisions(f,inputs)
    reference(d.reference,d.drive?zero:-Infinity)
    refTie.position.z=d.reference+1.5
    refSpring.position.z=d.reference+2
    refSpring.scale.z=rear-d.reference-2
    for(const move of outputs)move(d)
    gearbox(d)
    length(slides[0],190+d.datum,233,'x')
    length(slides[1],159+d.pickup,233,'x')
  }
}
