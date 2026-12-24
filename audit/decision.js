// [CONCEIVED] Measure the installed, retained transmission independently
// from the chosen successor number. Mill checks use live engine poses.
import {near} from './variable.js'
import {pilots} from '../core/decision.js'
import {Matrix4} from 'three'

export function inspectDecision(engine,f,stats){
  const v=engine.barrelDrive,get=n=>v.parts.get(n),at=n=>get(n).position
  const check=(name,axis,a,b)=>{
    const o=get(name),x=o.position[axis]
    near(x-o.scale.y/2,a,name+' head')
    near(x+o.scale.y/2,b,name+' tail')
  }
  const line=(name,i,x,y,z)=>{
    const p=get(name).userData.points.at(i)
    near(p[0],x,name);near(p[1],y,name);near(p[2],z,name)
  }
  const {drive:d}=f
  const beam=at('Pilot fence'),toe=at('Distributor toe')
  let reach=0,count=0
  for(const [i,name] of pilots.entries()){
    const n='Pilot '+name,o=get(n),a=o.position.z-o.scale.y/2
    const x=199.5+i*2.6
    near(o.position.x,x,n)
    near(o.position.y,beam.y,n)
    near(o.position.z+o.scale.y/2,195,n)
    near(193.5-a,d.valve.plungers[i],n)
    if(name!=='service')line('Pilot line '+name,-1,x+.65,242.5,194.75)
    if(a<193.5-1e-6)count++
    reach=Math.max(reach,193.5-a)
  }
  if(count>1)throw Error('Two pilot lines bearing')
  near(beam.z+.5,193.5-reach,'Pilot registration')
  near(toe.x,beam.x+15.1,'Tappet guide')
  near(toe.z,beam.z,'Tappet alignment')
  near(toe.y,181.5-2*d.engage,'Tappet descent')
  for(let j=0;j<4;j++){
    const y=58+j*30,z=190-3*j
    const cap=at('Outlet cap '+j)
    near(cap.z,z,'Outlet graduation')
    near(cap.x,toe.x,'Outlet line')
    const aligned=Math.abs(cap.z-toe.z)<.5
    near(cap.y+.25,aligned?toe.y-2:179.5,'Outlet seat')
    check('Outlet '+j,'y',174,cap.y-.25)
    near(at('Signal rail '+j).x,181.5-(179.25-cap.y),'Outlet transmission')
    line('Outlet line '+j,0,cap.x,172,z)
    line('Outlet line '+j,-1,186,y,162)
    const key=engine.readers.barrel.parts.get('Bridge '+j).matrixWorld.elements
    const rod=at('Key pickup '+j),pin=at('Entry pin '+j)
    near(rod.y,key[13],'Bridge pickup')
    near(rod.x,pin.x,'Key lane')
    check('Key pickup '+j,'z',key[14]+.9,142)
    near(pin.y-148.8,key[14]-135,'Graduated key pull')
    check('Key lifter '+j,'y',pin.y+.5,151.5)
    line('Key line '+j,0,rod.x,rod.y,142)
    line('Key line '+j,-1,pin.x,152.5,pin.z)
  }
  // A pilot stands on its fence or rail. Under the supervising barrel it may
  // hang by its sleeve instead, or still be falling.
  const foot=(name,on,rest,top)=>{
    const o=get(name),y=o.position.y-o.scale.y/2
    if(!v.connections?.fall)near(y,on,name+' foot')
    else if(y<on-1e-6||y>rest+1e-6)throw Error(name+' stands at '+y)
    near(o.position.y+o.scale.y/2,top,name+' tail')
  }
  foot('Home pilot',at('Address 0.0').y+.3,60.3,68)
  foot('Early pilot',at('Bank beam early').y+.5,323.5,331)
  // Each sleeve is pinned to its rod and travels with it.
  for(const [name,up] of [['Home',4.7],['Early',4.5]]){
    const rod=get(name+' pilot'),ring=get(name+' collar').position
    near(ring.y-(rod.position.y-rod.scale.y/2),up,name+' collar')
    near(ring.x,rod.position.x,name+' collar');near(ring.z,rod.position.z,name+' collar')
  }
  if(stats){
    stats.keyPickups=(stats.keyPickups??0)+4
    if(d.engage===1)stats.selectorSeats=(stats.selectorSeats??0)+1
  }
}

export function inspectMill(engine,f,phi,capturedScan){
  const v=engine.barrelDrive,get=n=>v.parts.get(n)
  const end=(name,k,side)=>{
    const o=get(name)
    return o.position[k]+side*o.scale.y/2
  }
  for(const name of ['Sign','Order']){
    const n=name.toLowerCase(),dog=engine.routing.parts.get(name+' dog'),shoe=get('Pilot shoe '+n)
    near(shoe.position.x,dog.position.x,n+' dog contact')
    near(shoe.position.z-.4,dog.position.z+.6,n+' dog seat')
    near(end('Pickup '+n,'x',-1),shoe.position.x+.3,n+' receiver')
    near(end('Pickup '+n,'x',1),get('Pilot line '+n).userData.points[0][0],n+' ferrule')
  }
  const matrix=new Matrix4()
  engine.root.getObjectByName('Counter slides').getMatrixAt(0,matrix)
  const tab=get('Counter tab').position,blade=get('Counter blade').position
  near(matrix.elements[12],tab.x,'J slide X')
  near(matrix.elements[13],tab.y,'J slide Y')
  near(matrix.elements[14]+.325,tab.z-.9625,'J slide face')
  near(blade.x,tab.x,'Counter takeoff')
  near(end('Pickup counter','x',1),blade.x-.175,'Counter blade')
  engine.root.getObjectByName('Decade carrier').getMatrixAt(0,matrix)
  near(end('Pickup decade','y',1),Math.min(10,matrix.elements[13]-66),'Decade limit')
  for(const [name,id] of [['guard','round'],['minus','minus']]){
    const latch=engine.outputs.parts.get(id+' latch'),toe=get('Trip toe '+name)
    // The toe goes back 3 mm while the latch clears the tooth of its rail.
    near((41-toe.position.z)/3,(latch.position.z-latch.scale.y/2-25.95)/1.8,name+' trip stroke')
    near(end('Pickup '+name,'z',-1),engine.outputs.parts.get(id+' receiver').position.z+4,name+' trip input')
    near(end('Pickup '+name,'z',1),toe.position.z-.25,name+' toe')
    near(end('Trip tail '+name,'z',-1),toe.position.z+.25,name+' wire')
  }
  // Test a seated decision against the installed source, rather than
  // comparing a cached field to another copy of the same field.
  const d=f.drive
  const source=pilots[d.valve.source],port=(190-get('Pilot fence').position.z)/3
  const id=f.register.drops[0]
  // The rewind clutch seats over 270–274°. Sample the installed cheek
  // before the head moves. The order dog has been home since 235°.
  if(phi===270&&(source==='width'||source==='order')){
    const y=k=>engine.heads.parts.get('Bank '+k+' cheek').position.y
    capturedScan={terminal:y(id===5?0:2)===21.5,width:y(3)===229.5,notch:get('Pilot shoe order').position.x+197}
  }
  if(d.engage!==1)return capturedScan
  if(source==='sign')near(port,1+(get('Pilot shoe sign').position.x+211)/3,'Sign outlet')
  if(source==='counter')near(port,tab.x< -326.95?id===15?0:2:1,'Counter outlet')
  if(source==='guard'||source==='minus')near(port,1+(41-get('Trip toe '+source).position.z)/3,'Trip outlet')
  if(source==='decade')near(port,end('Pickup decade','y',1)<9?2:1,'Decade outlet')
  if(source==='width'||source==='order'){
    const {notch,width,terminal}=capturedScan
    near(get('Pilot shoe order').position.x+197,notch,'Order dog slipped')
    near(port,source==='width'?Number(width):
      !notch&&!terminal?0:id!==5&&notch<0?2:1,'Scan outlet')
  }
  return capturedScan
}
