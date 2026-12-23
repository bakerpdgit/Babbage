// [CONCEIVED] Rear decision linkages. All dimensions are installed mm.
import * as T from 'three'
import {hardware,cut} from './heads.js'
import {sheath} from './train.js'
import {retained,stops} from '../core/finish.js'
import {crankAngle} from '../core/steam.js'
import {signPosition,neutral,crank,halfSpan,zeroBar,stopDrive} from '../core/outputs.js'

export function buildOutputs({brass,steel,iron,rim,copper,amber}){
  const {root,parts,piece,block,rod,collar}=hardware('Mill output linkages')
  root.userData.outputs=true
  const pi=Math.PI,sign='sign',bar='zero'
  function line(group,name,path,r=.22){
    const o=piece(group,name,sheath(path,r,2),iron,0,0,0)
    o.userData.points=path
    return o
  }
  function seat(p,start,end,axis){
    p.scale.y=end-start;p.position[axis]=(start+end)/2
  }
  // Probe latches contact these tips directly on their forward faces.
  const inputs=[[-362,278.4],[-306,278.4],[-194,214.4],[-86,22.4]].map(([x,y],i)=>{
    const id='IJPQ'[i],name=id+' takeoff'
    const push=rod(i<2?sign:'round',name,steel,x,y,0,.115,1,2)
    if(i>1){
      const lane=i===2?-219:x,level=i===2?336:339
      line('round',id+' conduit',[[x,y,33.8],[x,y,36.5],...(i===2?[[lane,y,36.5]]:[]),
        [lane,level,36.5],[lane,level,i===2?30:32],[-246,level,i===2?30:32],[-246,314,i===2?30:32]],.115)
    }
    return v=>seat(push,28.6+v,i>1?33.8:(i?33.2:33.7)+v,'z')
  })
  const left=block(sign,'I standard',brass,-362,280.325,0,.6,3.85,.6)
  const tabI=block(sign,'I table',copper,-362,282.45,0,1.8,.4,1)
  const inputJ=block(sign,'J standard',brass,-306,279.1,0,.6,1.4,.4)
  const yokes=[-306,-318].map((x,k)=>{
    const id=k?'Reverse':'Direct'
    const foot=block(sign,id+' yoke',brass,x,280.1,0,3,.6,1.6)
    const cheeks=[-1,1].map(d=>block(sign,id+' cheek '+d,rim,x,280.725,0,1.6,.65,.3))
    const lug=block(sign,id+' riser',copper,x+(k?-1:1)*1.2,281.325,0,.5,1.85,.8)
    const table=block(sign,id+' table',brass,x,282.45,0,3,.4,1)
    const pin=rod(sign,id+' pin',steel,x,280.725,0,.35,.65)
    return d=>{
      const z=34+(k?d.reverse:d.direct)
      foot.position.z=lug.position.z=table.position.z=pin.position.z=z
      pin.position.x=-312+(k?-1:1)*crank*Math.cos(d.angle)
      cheeks[0].position.z=z-.5;cheeks[1].position.z=z+.5
    }
  })
  const rocker=block(sign,'Reversing rocker',rim,-312,281.3,34+neutral,13,.5,.8)
  rod(sign,'Rocker arbor',steel,-312,279.525,34+neutral,.3,3.05)
  block(sign,'Rocker foot',iron,-312,277.55,34+neutral,1,.9,1)
  block(sign,'Rocker bracket',iron,-312,276.8,32.5,1,.6,8)
  block(sign,'Rocker brace',iron,-312,282.5,28,1,10.8,1)
  block(sign,'Rocker mount',iron,-309.5,288.5,28,6,1.2,1)
  block(sign,'Rocker hanger',iron,-306,287.2,28,1,1.4,1)
  // Both shoes clear the taller of the two J tables while selecting.
  const shoes=[-362,-312].map((x,i)=>{
    const id=i?'J':'I'
    const shoe=block(sign,id+' shoe',rim,x,282.4,0,.6,.5,.5)
    const rail=block(sign,id+' head',brass,x,283,0,i?15:1.8,.7,1.1)
    const pin=rod(sign,id+' beam stud',steel,x,283.65,0,.25,.6)
    const core=rod(sign,id+' signal',copper,x,283,0,.14,1,2)
    const lane=i?-316:-358,level=i?351:354,z=i?32:30
    line(sign,id+' sleeve',[[x,283,41],[x,283,42],[lane,283,42],[lane,level,42],
      [lane,level,z],[-264,level,z],[-264,314,z]],.18)
    return d=>{
      const v=i?d.b:d.a
      shoe.position.x=i?-306-12*d.selector:x
      shoe.position.z=34.75+v
      rail.position.z=35.25+v;pin.position.z=35.4+v
      pin.position.x=-337+(i?1:-1)*halfSpan*Math.cos(d.tilt)
      seat(core,35.8+v,41,'z')
    }
  })
  const beam=block(sign,'Sign beam',rim,-337,284.2,0,51,.5,.7)
  const pivot=rod(sign,'Beam pivot',brass,-337,285.15,0,.4,1.4)
  const index=rod(sign,'Beam button',copper,-337,286.05,0,.9,.4)
  for(const side of [-1,1]){
    block(sign,'Beam slide '+side,iron,-337+side*.7,285.35,37.5,.6,1,7)
  }
  block(sign,'Beam tie',brass,-337,285.35,33.65,2,1,.7)
  block(sign,'Beam hanger',steel,-348.75,285.35,32.8,24.5,1,1)
  function signs(s,t,held){
    const [a,b]=held?.slides??[0,0]
    const d=signPosition(s,t,held)
    inputs[0](a);inputs[1](b)
    left.position.z=tabI.position.z=34+a
    inputJ.position.z=33.4+b
    for(const move of yokes)move(d)
    rocker.rotation.y=-d.angle
    for(const move of shoes)move(d)
    beam.rotation.y=-d.tilt
    beam.position.z=pivot.position.z=index.position.z=35.4+d.centre
    index.material=d.seat===1&&Math.abs(d.difference)>.375?amber:copper
    return d
  }
  const spine=block(bar,'Decision bar',brass,0,147.5,62.1,.16,255,.4)
  const toes=Array.from({length:16},(_,i)=>block(bar,'Toe '+i,rim,0,23.35+i*16,63.15,.16,.3,1.7))
  const signal=rod(bar,'Zero signal',copper,0,274.5,62.1,.12,1,0)
  line(bar,'Zero sleeve',[[-269,274.5,62.1],[-265,274.5,62.1],[-265,274.5,37],[-265,341,37],[-265,341,34],[-265,314,34]],.18)
  for(const y of [20,269]){
    block(bar,'Bar shoe '+y,brass,-270,y,62.75,1,.6,2.5)
    block(bar,'Bar guide '+y,iron,-271.2,y-.5,61.7,3.4,.4,.4)
    block(bar,'Front cheek '+y,steel,-271.6,y,61.8,2.2,.6,.2)
  }
  function zero(slides){
    const d=slides?zeroBar(slides):0
    spine.position.x=-271.57+d
    for(const o of toes)o.position.x=spine.position.x
    seat(signal,spine.position.x+.08,-269,'x')
    spine.material=d>.325?amber:brass
    return d
  }
  // A pair of series interposers couple the selected output to the
  // two-to-one push transmissions. The exposed cores drive the bolt lugs.
  const triangle=new T.Shape()
  triangle.moveTo(-.32,0);triangle.lineTo(0,1.6);triangle.lineTo(.32,0);triangle.closePath()
  const knife=new T.ExtrudeGeometry(triangle,{depth:.8,bevelEnabled:false}).translate(0,0,-.4)
  const profile=cut('bolt',1)
  const wire=Array.from({length:81},(_,k)=>new T.Vector3(.62*Math.cos(k*pi/10),k/80,.62*Math.sin(k*pi/10)))
  const spring=new T.TubeGeometry(new T.CatmullRomCurve3(wire),80,.09,6)
  spring.computeBoundingBox()
  const {min,max}=spring.boundingBox
  spring.translate(0,-min.y,0).scale(1,1/(max.y-min.y),1)
  spring.computeBoundingBox()
  const drives=['round','minus'].map((id,i)=>{
    const x=i?-264:-246,lane=i?-235:-222
    const cam=piece(id,id+' cam',profile,brass,x,311,16)
    cam.rotation.order='YXZ';cam.rotation.y=pi/2
    cam.userData.journal={axis:0,r:10.5,bore:1.5}
    const tip=piece(id,id+' knife',knife,rim,x,0,16)
    tip.rotation.y=pi/2
    const cap=block(id,id+' cap',brass,x,0,16,1,.5,1)
    const spacer=block(id,id+' spacer',copper,x,0,0,.9,2.5,.9)
    const button=rod(id,id+' button',steel,x,0,16,.65,.4)
    const drive=rod(id,id+' lifter',rim,x,0,16,.2,1)
    const coil=piece(id,id+' spring',spring,copper,x,293,16)
    coil.userData.coil=1
    const gate=rod(id,id+' fork',steel,x,0,0,.18,1,2)
    for(const j of [-1,1])block(id,id+' rail '+j,iron,x+j*1.1,296.4,16,.5,6.8,2)
    block(id,id+' bridge',iron,x+2,294,23.25,1,2,9.5)
    block(id,id+' web',brass,x+2,293.5,18,1,1,1)
    block(id,id+' receiver',iron,x,300,32,6,12,8)
    const signals=(i?['I','J','Zero']:['P','Q']).map((key,k)=>{
      const laneX=k===2?x-1:x,z=30+2*k
      const stem=rod(id,key+' receiver',steel,laneX,310,z,.14,8)
      const piston=rod(id,key+' piston',rim,laneX,0,z,.22,1)
      const flag=rod(id,key+' flag',brass,laneX,0,z,.7,.3)
      return d=>{
        flag.position.y=311.2-d
        seat(piston,306,flag.position.y-.15,'y')
        seat(stem,flag.position.y+.15,314,'y')
        flag.material=d>0?amber:brass
      }
    })
    const end=stops[id]+.75,y=2+256*i
    const track=i?-56:-54
    line(id,id+' output',[[x,290,16],[x,285,16],[x,285,track],[lane,285,track],
      [lane,y-1,track],[end,y-1,track],[end,y-1,-57.5],[end,y-.4,-57.5]],.28)
    const core=rod(id,id+' core',rim,end,0,-57.5,.18,1)
    const lug=block(id,id+' lug',brass,end,0,-58,.8,.5,2.5)
    return (s,t,values)=>{
      const f=stopDrive(s,t.phi,!!i)
      const top=300.4-f.lift
      cam.rotation.z=crankAngle(t.phi)
      cam.material=f.gate===1?amber:brass
      tip.position.y=top
      cap.position.y=top-.25
      spacer.position.set(x,298.65-f.travel/2,19-3*f.gate)
      spacer.material=f.gate===1?amber:copper
      gate.position.y=spacer.position.y
      seat(gate,spacer.position.z+.45,28,'z')
      button.position.y=297.2-f.travel/2
      seat(drive,293,button.position.y-.2,'y')
      coil.scale.y=drive.scale.y
      signals.forEach((set,k)=>set(values[k]))
      lug.position.y=y+.5+f.travel
      seat(core,y-.4,lug.position.y-.25,'y')
    }
  })
  function update(m,t,view){
    root.visible=['engine','differential','outputDrive','finishStops','signs','resultSign','guard'].includes(view)
    if(!root.visible)return
    const s=m.stroke
    const d=signs(s,t,s.kind==='signs'?t.test:retained(s,t.phi,true))
    const z=zero(s.kind==='zero'?t.test.slides:null)
    const guard=s.kind==='guard'?s.reading:s.rounding
    const held=s.kind==='guard'?t.test:retained(s,t.phi,false)
    const throws=['P','Q'].map((key,i)=>{
      const v=guard?.which===key?held.slides[0]:0
      inputs[2+i](v)
      return v
    })
    drives[0](s,t,throws)
    drives[1](s,t,[d.a,d.b,z])
    for(const o of parts.values()){
      const group=o.userData.group
      o.visible=view==='engine'||(view==='differential'||view==='signs'?group===sign:
        view==='guard'?group==='round':view==='resultSign'?group===bar:group==='round'||group==='minus')
    }
  }
  return {root,parts,update}
}
