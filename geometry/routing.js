import {takeoff} from '../core/actuator.js'
// [CONCEIVED] Reader shaft extensions and sheathed controls, installed mm.
import * as T from 'three'
import {hardware,cut} from './heads.js'
import {sheath} from './train.js'
import {angleOf} from '../core/heads.js'
import {retained} from '../core/finish.js'
import {signPosition} from '../core/outputs.js'
import {trains,camKey,follower,dogTravel} from '../core/routing.js'
import {rise} from '../core/control-train.js'

export function buildRouting({iron,steel,rim,copper,brass,amber}){
  const {root,parts,piece,block,rod}=hardware('Clutch transmission')
  root.userData.routing=true
  const bank='bank',input='input',output='output'
  function line(group,name,path){
    const o=piece(group,name,sheath(path,.135,1),iron,0,0,0)
    o.userData.points=path
  }
  function move(o,axis,a,b){
    o.position[axis]=(a+b)/2
    o.scale.y=b-a
  }

  // Read two points on the sign beam inside its end studs.
  const send=[-1,1].map(side=>{
    const name=side<0?'Left':'Right',x=-337+side*23
    const riser=rod(input,name+' stud',rim,x,284.85,0,.16,.8)
    const link=rod(input,name+' pilot',steel,x,285.1,0,.12,1,2)
    const lane=side<0?-346:-320
    line(input,name+' pilot cable',[[x,285.1,44],[x,285.1,48],[lane,285.1,48],
      [lane,285.1,172]])
    return d=>{
      const z=35.4+d.centre+side*23*Math.tan(d.tilt)
      riser.position.z=z
      move(link,'z',z+.16,44)
    }
  })
  // Both signals follow the translating datum. The wide shoe on the
  // pointer accommodates the small arcwise motion in X.
  const indicator=block(input,'Index saddle',brass,-258.12,277.1,0,.9,.4,.32)
  const datum=block(input,'Datum stud',rim,-256.4,276.35,0,.35,1.9,.38)
  const indexLink=rod(input,'Index pilot',steel,-258.12,277.1,0,.12,1,2)
  const datumLink=rod(input,'Datum pilot',steel,-256.4,277.1,0,.12,1,2)
  for(const [name,x] of [['Index',-258.12],['Datum',-256.4]]){
    line(input,name+' pilot cable',[[x,277.1,161],[x,277.1,168],[x,284,168],[x,284,172]])
  }

  // Sliding dogs retain the two decisions through withdrawal. Their
  // bases seat on the back of the common reduction case.
  const registers=['Sign','Order'].map((id,k)=>{
    const x=-211+14*k
    block(bank,id+' land',brass,x,286,181,11,7,2)
    for(const y of [284.6,287.4])block(bank,id+' way '+y,steel,x,y,182.5,10,.8,1)
    for(const n of [-1,0,1])block(bank,id+' mark '+n,rim,x+n*3,288.6,182.2,.4,1,.4)
    const dog=block(bank,id+' dog',copper,x,286,182.6,1.6,2,1.2)
    return v=>{dog.position.x=x+3*v;dog.material=v?amber:copper}
  })
  const knife=new T.Shape()
  knife.moveTo(-.32,0);knife.lineTo(0,1.6);knife.lineTo(.32,0);knife.closePath()
  const tip=new T.ExtrudeGeometry(knife,{depth:.8,bevelEnabled:false}).translate(0,0,-.4)
  const profiles=Object.fromEntries(['draw','return','source'].map(id=>[id,cut(camKey(id))]))
  const wire=Array.from({length:81},(_,k)=>new T.Vector3(.62*Math.cos(k*Math.PI/10),k/80,.62*Math.sin(k*Math.PI/10)))
  const spring=new T.TubeGeometry(new T.CatmullRomCurve3(wire),80,.09,6)
  spring.computeBoundingBox()
  const {min,max}=spring.boundingBox
  spring.translate(0,-min.y,0).scale(1,1/(max.y-min.y),1)
  spring.computeBoundingBox()
  const levers=trains.map(({x,id,face})=>{
    const disc=piece(bank,id+' disc',profiles[face],brass,x,311,176)
    disc.rotation.order='YXZ';disc.rotation.y=Math.PI/2
    disc.userData.journal={axis:0,r:10.5,bore:1.5}
    const knife=piece(bank,id+' knife',tip,rim,x,0,176)
    knife.rotation.y=Math.PI/2
    const cap=block(bank,id+' cap',steel,x,0,176,1,.5,1)
    const spacer=block(bank,id+' key',copper,x,0,0,1,2.5,1)
    const shank=rod(bank,id+' shank',brass,x,0,0,.18,3.5,2)
    const slider=block(bank,id+' slider',rim,x,0,0,.8,2.4,.6)
    block(bank,id+' standard',iron,x,294.875,181.9,1.4,3.75,5.8)
    block(bank,id+' foot',iron,x,290.25,182.55,1.4,5.5,5.1)
    const button=rod(bank,id+' button',rim,x,0,176,.7,.4)
    const plunger=rod(bank,id+' plunger',steel,x,0,176,.22,1)
    const coil=piece(bank,id+' spring',spring,copper,x,293,176)
    coil.userData.coil=1
    for(const j of [-1,1])block(bank,id+' rail '+j,iron,x+j*1.12,296.4,176,.5,6.8,2)
    return (phi,on)=>{
      const h=follower(face,phi),gate=dogTravel(on,phi),drop=gate===1?h:0
      disc.rotation.z=angleOf(phi)
      disc.material=on?amber:brass
      knife.position.y=300.4-h;cap.position.y=300.15-h
      spacer.position.set(x,298.65-drop,179-3*gate)
      spacer.material=gate===1?amber:copper
      shank.position.y=spacer.position.y
      shank.position.z=spacer.position.z+2.25
      slider.position.z=spacer.position.z+4.3
      slider.position.y=297.95
      button.position.y=297.2-drop
      move(plunger,'y',293,297-drop)
      coil.scale.y=plunger.scale.y
    }
  })
  const elbow=block(output,'Q outrigger',brass,-99,0,61.5,.5,.32,15.5)
  const rods=[
    ['I',-365.15,68,297,297.55,-370],['J',-309.15,68,297,297.55,-314],
    ['A',-252,68,297,301,-268],['P',-196,68,297,301,-196],
    ['upper',-140,114,297,301,-140],['Q',-99,69,286.32,295,-99]
  ].map(([name,x,z,y,stop,lane])=>{
    const core=rod(output,name+' clutch core',steel,x,0,z,.12,1)
    const start=[[x,stop,z],[x,stop+(x===lane?1:.32),z]]
    if(x!==lane)start.push([lane,stop+.32,z])
    line(output,name+' clutch cable',[...start,[lane,start.at(-1)[1],157],[lane,288,157],[lane,288,172]])
    return (s,t)=>{
      const id=name==='upper'?'P':name
      // The printer reads the accumulator, so that is its source as well.
      const selected=s.from===id||t.printing&&id==='A'||t.phi<36&&t.bank?.probe.port===id
      const seat=selected?t.sourcePlate:s.axis===id?t.targetPlate??t.clutch:0
      if(id==='Q')elbow.position.y=286.16-.3*seat
      move(core,'y',y-.3*seat,stop)
    }
  })
  const shuttle=rod(output,'Shuttle core',steel,0,313,80,.16,1,0)
  line(output,'Shuttle cable',[[-354,313,80],[-355,313,80],[-355,313,158],[-355,290,158],[-355,290,172]])
  const fork=rod(output,'Pack core',steel,1,0,125,.16,1)
  line(output,'Pack cable',[[1,85,125],[1,87,125],[1,87,139],[1,290,139],[1,290,172]])

  function update(m,t,view){
    root.visible=['engine','routing','coupling','shuttle'].includes(view)
    if(!root.visible)return
    const s=m.stroke,phi=t.phi
    const signs=s.kind==='signs'
    const d=signPosition(s,t,signs?t.test:retained(s,phi,true))
    for(const fn of send)fn(d)
    const b=t.beam,z=150-(b?.left??0)
    indicator.position.z=z+32*Math.sin(b?.angle??0)
    datum.position.z=z+4.35
    move(indexLink,'z',indicator.position.z+.16,161)
    move(datumLink,'z',datum.position.z+.19,161)
    const sign=signs?s.reading:s.choice
    const order=s.probe?.order??s.counter?.order??sign?.order
    const release=s.kind==='count'||s.kind==='compare'&&s.axis==='P'&&order?.notch<0
    registers[0](sign?.opposed?(signs?takeoff(phi):d.seat):0)
    registers[1]((order?.notch??0)*(s.probe?takeoff(phi):1)*
      (release?1-rise(phi,315,345):s.choice?.order?d.seat:1))
    const train=s.mill?.route.train
    for(const [i,{id}] of trains.entries()){
      levers[i](phi,id===train?.id||id===train?.source+'.source'||id==='A.return'&&!!s.stamp)
    }
    const power=(t.bank??t.selector)?.cam.drive
    move(shuttle,'x',-354,-347+(power?.slide??0))
    move(fork,'y',80.1+(power?.fork??0),85)
    for(const fn of rods)fn(s,t)
    for(const o of parts.values())o.visible=view==='engine'||view==='routing'||
      o.name.startsWith(view==='shuttle'?'Shuttle':'Pack')
  }
  return {root,parts,update}
}
