import {takeoff} from '../core/actuator.js'
// [CONCEIVED] Reader shaft extensions and sheathed controls, installed mm.
import * as T from 'three'
import {hardware} from './heads.js'
import {sheath} from './train.js'
import {retained} from '../core/finish.js'
import {signPosition} from '../core/outputs.js'
import {dogTravel} from '../core/routing.js'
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
  const elbow=block(output,'Q outrigger',brass,-99,0,61.5,.5,.32,15.5)
  const rods=[
    ['I',-365.15,68,297,297.55,-370],['J',-309.15,68,297,297.55,-314],
    ['A',-252,68,297,301,-268],['P',-196,68,297,301,-196],
    ['upper',-140,114,297,301,-138],['Q',-99,69,286.32,295,-99]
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

  function update(m,t,view){
    root.visible=['engine','routing'].includes(view)
    if(!root.visible)return
    const s=m.stroke,phi=t.phi
    const signs=s.kind==='signs'
    const d=signPosition(s,t,signs?t.test:retained(s,phi))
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
    registers[1]((order?.notch??0)*(s.probe?dogTravel(phi):1)*
      (release?1-rise(phi,315,345):s.choice?.order?d.seat:1))
    for(const fn of rods)fn(s,t)
  }
  return {root,parts,update}
}
