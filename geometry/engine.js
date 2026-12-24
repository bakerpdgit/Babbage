import {decisionInputs} from './decision.js'
import * as T from 'three'
import { engraving } from './carriage.js'
import { rackGeometry, gearGeometry, rackPreload, rackContact } from './gears.js'
import { stations, store, mill, crossbars, guides, height, signRow, pinionAngle, footWidth, guideWidth } from '../core/transmission.js'
import { tooth } from '../core/kinematics.js'
import { buildHeads } from './heads.js'
import { buildRouting } from './routing.js'
import { buildOutputs } from './outputs.js'
import { buildRear } from './rear.js'
import {buildAddress} from './address.js'
import {buildBacking} from './backing.js'
import {buildSupervisor} from './supervisor.js'
import {buildCountdown} from './countdown.js'
import {buildKeys} from './keys.js'
import {buildPrinter} from './printer.js'
import {buildCardDrive} from './card-drive.js'
import { buildTrain } from './train.js'
import { buildReset } from './reset.js'
import { buildFinish } from './finish.js'
import { buildCounters } from './counter.js'
import { buildComparator } from './comparator.js'
import { buildSteam } from './steam.js'
import {buildBarrelDrive} from './barrel-drive.js'
import { buildReaders } from './readers.js'
import { buildTransferDrive } from './transfer-drive.js'
import { buildControl } from './selector-drive.js'
import { buildPickup } from './pickup.js'
import { buildDecade } from './decade.js'
import { buildMill } from './mill.js'

// [HISTORICAL] Decimal Store, ingress and egress, separate card chains.
// [CONCEIVED] Opposed racks, split anti-backlash pinions and split product.
const metal=(color,m=.72,r=.3)=>new T.MeshStandardMaterial({color,metalness:m,roughness:r})
function sleeve(inner,outer,depth,hex=''){
  const shape=new T.Shape(),hole=new T.Path()
  function profile(path,r,side){
    const reverse=side==='socket'
    if(hex!==side)return path.absarc(0,0,r,0,2*Math.PI,reverse)
    for(let i=0;i<6;i++){
      const a=(reverse?-1:1)*i*Math.PI/3
      path[i?'lineTo':'moveTo'](r*Math.cos(a),r*Math.sin(a))
    }
    path.closePath()
  }
  profile(shape,outer,'shaft')
  profile(hole,inner,'socket')
  shape.holes.push(hole)
  const geometry=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:false,curveSegments:16})
    .translate(0,0,-depth/2).rotateX(Math.PI/2)
  geometry.userData.journal={r:outer,bore:inner,hex}
  return geometry
}
export function buildEngine(){
  const root=new T.Group()
  const brass=metal(0xc89349),rim=metal(0xeabd72),iron=metal(0x263833),steel=metal(0x9badab)
  const wood=metal(0x5f3021,.12,.4), ivory=engraving('',2048,192,true),sign=engraving('',1024,156,'sign')
  const copper=metal(0xad5127),amber=metal(0xffba47)
  amber.emissive.setHex(0xb15010)
  const cube=new T.BoxGeometry(), round=new T.CylinderGeometry(1,1,1,32)
  function piece(shape,m,x,y,z,w,h,d){
    const obj=new T.Mesh(shape,m);obj.position.set(x,y,z)
    obj.scale.set(w,h,d);root.add(obj);return obj
  }
  const box=(...args)=>piece(cube,...args)
  const rod=(m,x,y,z,r,h)=>piece(round,m,x,y,z,r,h,r)
  const transform=new T.Object3D()
  function instances(shape,m,count,name){
    const batch=new T.InstancedMesh(shape,m,count)
    batch.name=name
    batch.frustumCulled=false
    root.add(batch)
    // Most instances stay where they are from one picture to the next.
    const last=new Float64Array(8*count).fill(NaN)
    const set=(i,x,y,z,a=0,w=1,h=1,d=w,shear=0)=>{
      const k=8*i
      if(last[k]===x&&last[k+1]===y&&last[k+2]===z&&last[k+3]===a&&last[k+4]===w&&last[k+5]===h&&last[k+6]===d&&last[k+7]===shear)return
      last[k]=x;last[k+1]=y;last[k+2]=z;last[k+3]=a;last[k+4]=w;last[k+5]=h;last[k+6]=d;last[k+7]=shear
      transform.position.set(x,y,z);transform.rotation.set(0,a,0)
      transform.scale.set(w,h,d);transform.updateMatrix()
      if(shear)transform.matrix.elements[9]=shear
      batch.setMatrixAt(i,transform.matrix);batch.instanceMatrix.needsUpdate=true
    }
    set.batch=batch
    return set
  }
  for(const [y,w,h,d,mat] of [[-24,905,6,358,iron],[-20,900,2,355,rim],[-12,896,14,350,wood],[-5,890,2,346,brass],[-2,886,4,340,iron]])
    {
      const plate=new T.Shape()
      plate.moveTo(-w/2,-d/2);plate.lineTo(w/2,-d/2);plate.lineTo(w/2,d/2);plate.lineTo(-w/2,d/2)
      const bore=new T.Path()
      bore.absarc(24,-125,4,0,2*Math.PI,true)
      plate.holes.push(bore)
      const g=new T.ExtrudeGeometry(plate,{depth:h,bevelEnabled:false,curveSegments:32})
        .translate(0,0,-h/2).rotateX(-Math.PI/2)
      piece(g,mat,0,y,0,1,1,1).name='Bored plinth'
    }
  const readers=buildReaders();readers.root.position.set(253,0,63)
  root.add(readers.root,readers.barrel.root)
  const upper={x:-140,z:90,side:-1,teeth:23}
  const axes=stations.map(p=>({...p}))
  axes.push({id:'P',x:upper.x,z:100,bank:upper,offset:16})
  // Full tooth silhouettes up close; simplify the involute tessellation
  // when the entire Store is only a few pixels per tooth.
  const coarse=gearGeometry({segments:3,depth:1.48}),fine=gearGeometry({segments:14,depth:1.48})
  const count=axes.length*17
  const pinions=instances(coarse,brass,count*2,'Split pinions')
  const bands=instances(new T.CylinderGeometry(10.6,10.6,5.6,36,1,true),ivory,count,'Figures')
  const collars=instances(sleeve(2.2,11,1.2),metal(0xffffff),count*2,'Collars')
  const plates=instances(sleeve(3.6,6,.6,'socket'),metal(0xffffff),count,'Clutch faces')
  const bosses=instances(sleeve(2.2,3.6,2.6,'shaft'),steel,count,'Sliding hubs')
  const linkage=buildTransferDrive({instances,sleeve,cube,round,iron,brass,rim,steel,copper})
  const transmission=root.children.slice(root.children.indexOf(bosses.batch)+1)
  const carriage=buildMill({instances,cube,round,sleeve,iron,brass,rim,steel,copper,amber})
  const slides=[]
  const railParts=new Set()
  for(const bank of [store,mill,upper]){
    const {x,z,teeth}=bank
    const geo=rackGeometry({teeth})
    for(let i=0;i<(bank===upper?16:17);i++){
      const slide=piece(geo,brass,x,height(i),z,1,1,1)
      if(bank.side<0)slide.rotation.y=Math.PI
      slide.name=(bank===store?'Store':bank===mill?'Mill':'Product')+' rack '+i
      slides.push({slide,x,i:bank===upper?i+16:i,bank})
      railParts.add(slide)
    }
  }
  // Tie the backs of both racks together. Stationary slotted supports
  // stand outside the entire nine-pitch sweep of the crossbars.
  const ties=instances(cube,copper,34,'Crossbars')
  const feet=instances(cube,copper,68,'Crossbar feet')
  const rivets=instances(round,rim,136,'Crossbar rivets')
  const shoes=instances(cube,rim,guides.length*2*17*2,'Guide shoes')
  let shoe=0
  for(const bank of [store,mill])for(const x of guides){
    const z=bank.z+bank.side*6.5
    box(iron,x,135,z,guideWidth,270,4).name='Guide upright'
    for(let i=0;i<=signRow;i++)for(const side of [-1,1])
      shoes(shoe++,x,height(i)+side*2,z-bank.side*3.5,0,guideWidth,1,3)
  }
  box(iron,0,290,-106,824,7,22);box(rim,0,294,-106,826,1,23)
  const headRail=box(iron,-224,290,54,338,7,21);box(rim,-224,294,54,340,1,22)
  for(const [x,z] of [[-408,-106],[408,-106],[-389,54],[-59,54]]){
    rod(brass,x,145,z,3.7,290)
    for(const y of [5,281,297])rod(rim,x,y,z,6,8)
  }
  for(const [a,{x,z,id,offset}] of axes.entries()){
    const front=z>0
    const az=z
    const data=axes[a]
    if(offset) box(iron,x,290,77,15,7,59)
    data.lamp=rod(brass,x,296,az,5,4)
    const signY=id==='Q'?282.9:id==='P'?272.5:height(signRow)+8.1
    data.sign=piece(new T.CylinderGeometry(10,10,5.6,36,1,true),sign,x,signY,az,1,1,1)
    data.sign.name='Sign '+id
    data.axle=rod(steel,x,144,az,2,288)
    data.foot=rod(brass,x,3,az,14,6)
    const caption=id==='P'?(offset?'P HI':'P LO'):id
    box(engraving(caption,256,120),x,290,az+12,32,7,1)
    if(front&&id!=='A'&&id!=='P'){
      rod(brass,x+18,139,az,1.8,278)
      rod(steel,x+22,139,az,1,278)
    }
    data.wheels=[]
    for(let i=0;i<(id==='P'?16:17);i++)data.wheels.push({y:height(i),i})
  }
  const steam=buildSteam()
  root.add(steam.root)
  box(engraving('T H E   M I L L',512,112),-224,10,131,132,20,5)
  box(engraving('A N A L Y T I C A L    E N G I N E'),0,-12,176,190,14,2)
  const frame=root.children.filter(o=>!o.isInstancedMesh&&!railParts.has(o))
  const resetGear=buildReset({instances,cube,round,sleeve,brass,copper,iron,steel,rim,amber})
  const finish=buildFinish({instances,cube,iron,brass,rim,steel,copper,amber})
  const counters=buildCounters({instances,cube,round,sleeve,brass,copper,steel,rim,iron,amber})
  const comparator=buildComparator({instances,cube,round,sleeve,iron,brass,rim,copper,steel,amber})
  const controls=buildControl({root,instances,cube,round,sleeve,brass,iron,steel,rim,copper})
  const pickup=buildPickup({instances,cube,brass,steel,rim,iron,copper})
  const decade=buildDecade({root,instances,cube,iron,steel,brass,copper,rim,amber})
  // Cutaway annotations. The radial stroke rotates with the sleeve while
  // the station name stays upright, just like the fixed header plates.
  const marks=instances(cube,iron,2,'Index strokes')
  const legends=new Map(stations.map(({id})=>{
    const face=piece(new T.PlaneGeometry(14,8),engraving(id,192,110),0,0,0,1,1,1)
    face.rotation.x=-Math.PI/2
    return [id,face]
  }))
  // Restore the assembled visibility before applying any other cutaway.
  const train=buildTrain({steel,brass,rim,iron,copper,amber})
  root.add(train.root)
  const heads=buildHeads({brass,steel,rim,copper,iron,amber})
  root.add(heads.root)
  const rear=buildRear({brass,steel,rim,copper,iron,amber})
  root.add(rear.root)
  const cardDrive=buildCardDrive({brass,steel,rim,copper,iron,amber})
  root.add(cardDrive.root)
  const address=buildAddress({brass,steel,rim,copper,iron,amber})
  root.add(address.root)
  const backing=buildBacking({brass,steel,rim,copper,iron,amber})
  root.add(backing.root)
  // The order lines end on parts of the other mechanisms.
  const supervisor=buildSupervisor({brass,steel,rim,copper,iron,amber},{
    rocker:()=>backing.rocker.rotation.x,barrel:()=>readers.barrel.rotor.rotation.y,
    restore:()=>address.parts.get('Restore slide').position.x-426.8,hook:id=>backing.parts.get('Hook cap '+id).position.z-138.5
  })
  root.add(supervisor.root)
  const printer=buildPrinter({brass,steel,rim,copper,iron,amber})
  root.add(printer.root)
  const barrelDrive=buildBarrelDrive({brass,steel,rim,copper,iron,amber})
  root.add(barrelDrive.root)
  const outputs=buildOutputs({brass,steel,rim,copper,iron,amber})
  root.add(outputs.root)
  const routing=buildRouting({brass,steel,rim,copper,iron,amber})
  root.add(routing.root)
  // The wires of the countdowns feel the plungers, a counter blade and the dog.
  const own=(set,id,axis)=>{const o=set.parts.get(id),home=o.position.getComponent(axis);return ()=>o.position.getComponent(axis)-home}
  const plungers=Object.fromEntries(Object.entries({down:0,top:0,signs:2,divisor:2,compare:2,I:2,width:2}).map(([id,axis])=>[id,own(supervisor,'Mill key '+id,axis)]))
  const railQ=heads.spacers.parts.get('Rail testQ'),testQ=()=>Math.max(0,2+railQ.position.x)
  const countdown=buildCountdown({brass,steel,rim,copper,iron,amber},(s,t)=>{
    const feel=decisionInputs(s,t)
    return {...Object.fromEntries(Object.entries(plungers).map(([id,f])=>[id,Math.abs(f())])),digit:feel.counter,order:feel.order}
  })
  root.add(countdown.root)
  // The keys feel the plungers, the dogs, the blade of the J head and a rocker.
  const pressed=Object.fromEntries([...supervisor.parts.keys()].filter(k=>k.startsWith('Mill key ')).map(k=>k.slice(9))
    .map(id=>[id,own(supervisor,'Mill key '+id,['shift','pick','up','top','down'].includes(id)?0:2)]))
  const dogs=['Sign dog','Order dog'].map(id=>own(routing,id,0)),rocker=countdown.parts.get('Count rocker place').parent
  let digit=0
  const keys=buildKeys({brass,steel,rim,copper,iron,amber},()=>({down:id=>Math.abs(pressed[id]()),opposed:dogs[0](),less:dogs[1](),
    digit:1.2-Math.min(1.2,digit),home:1+4.4*Math.sin(rocker.rotation.y)}))
  root.add(keys.root)
  const masked=[]
  cardDrive.readers=readers
  return {root,accumulator:axes.find(a=>a.id==='A'),steam,train,heads,rear,cardDrive,address,backing,supervisor,countdown,printer,barrelDrive,outputs,routing,readers,keys,update(m,near,view,row){
    for(const p of masked)p.visible=true
    masked.length=0
    const clearing=view==='resetGear',limits=view==='limits'
    const rearView=view==='rearDrive'
    const finishing=['signs','guard','resultSign','finishStops','differential','outputDrive'].includes(view)
    const overhead=view==='headDrive'
    const counting=['counter','countWheel','countKey'].includes(view)
    const comparing=['compare','beam','feeler'].includes(view)
    const probing=view==='pickup'
    const cut=view==='transfer'||view==='selector'
    const isolated=view==='millCarry'||view==='accumulator'||view==='product'
    const only=isolated?(view==='product'?'P':'A'):null
    for(const obj of frame)obj.visible=!cut&&!isolated&&view!=='decade'
    if(isolated)for(const axis of axes)if(axis.id===only)axis.axle.visible=axis.foot.visible=true
    readers.root.visible=!cut&&!isolated&&!['store','decade','printer'].includes(view)
    shoes.batch.visible=!cut&&!isolated
    for(const put of [ties,feet,rivets])put.batch.visible=!isolated
    for(const obj of transmission)obj.visible=!isolated||['Thrust lips','Thrust necks','Zero pins'].includes(obj.name)
    pinions.batch.geometry=near?fine:coarse
    const s=m.stroke,t=m.view
    const guardId=(s.reading?.which??s.rounding?.which)==='Q'?'Q':'P'
    const showAxis=id=>['signs','differential'].includes(view)?id==='I'||id==='J':view==='guard'?id===guardId:id==='A'
    const drive=s.direction*(s.axis.startsWith('V')?1:-1)
    const travel=i=>t.rows?.[i]?.dx??(t.rack[i]||0)*drive
    const displacement=i=>s.axis==='P'&&i===16?0:travel(i)
    const upperTravel=i=>s.axis==='P'?travel(i):0
    linkage.begin(t,cut,row,displacement)
    let gap=Infinity
    for(const {slide,x,i,bank} of slides){
      slide.position.x=x+(bank===upper?upperTravel(i):displacement(i))
      slide.visible=!isolated&&(!cut||bank!==upper&&row===i)
    }
    let tie=0,foot=0,pin=0
    for(let i=0;i<=signRow;i++)if(!cut||row===i)for(const x of crossbars){
      const cx=x+displacement(i),y=height(i)
      ties(tie++,cx,y,(store.z+mill.z)/2,0,6,3,mill.z-store.z-9)
      for(const bank of [store,mill]){
        const z=bank.z+bank.side*8.5
        feet(foot++,cx,y+2,z,0,footWidth,1,8)
        for(const side of [-1,1])rivets(pin++,cx+side*4,y+2.9,z,0,1.2,.8)
      }
    }
    ties.batch.count=tie
    feet.batch.count=foot
    rivets.batch.count=pin
    for(const label of legends.values())label.visible=false
    let index=0,band=0,collar=0,mark=0
    const signs={}
    const sleeves={A:[],P:[],I:[],J:[],Q:[]}
    for(const [a,axis] of axes.entries()){
      const {x,z,id,offset=0,wheels}=axis
      if(rearView&&!['I','J','A','P','Q'].includes(id)||overhead&&!['J','I','P','Q'].includes(id)||counting&&id!=='J'&&id!=='Q'||comparing&&!['I','J','P'].includes(id)||isolated&&id!==only||probing&&id!=='I'&&id!=='J')continue
      const active=id===s.axis,source=id===s.from||t.phi<36&&id===t.bank?.probe.port,driver=id===s.driver
      const wheel=m.axes[id],front=z>0
      axis.lamp.material=active||source||driver?amber:brass
      const signed=s.route?t.rows[signRow]:null
      const linked=id!=='Q'
      // A print is a read of this axis with no receiver.
      const printed=active&&!!s.print
      const selection=printed?t.sourcePlate:s.route||s.mill?(source?t.sourcePlate:active?t.targetPlate:0):active?s.setting?.store?t.drive.receiver.seat:t.clutch:0
      const exposed=s.route?(active||source):view==='selector'&&id==='V2'
      const tip=linked&&(!cut||exposed)?linkage.station(axis,selection,source||printed||active&&!!s.reset):0
      const signSteps=(s.reset||s.stamp||s.print||s.kind==='load')&&active?t.signSteps:signed&&active?signed.forward:signed&&source?signed.source:wheel.sign<0?5:0
      signs[id]=signSteps
      axis.sign.rotation.y=signSteps*tooth
      for(const {y,i} of wheels){
        if(cut&&(offset||row!==i))continue
        const j=i+offset
        const isSign=i===signRow&&id!=='Q'
        const value=isSign?signSteps:active?t.dest[j]:source?t.source[j]:wheel.digits[j]
        const carryRing=(id==='A'||id==='P')&&!isSign
        if(sleeves[id]&&!isSign)sleeves[id][j]=value
        if(finishing&&(!showAxis(id)||offset||view==='guard'&&i>(guardId==='P'?12:0)))continue
        if(view==='counter'&&i>(s.counter?.row??0))continue
        const dx=offset?upperTravel(j):displacement(j)
        const angle=pinionAngle(axis,dx)
        const contact=rackContact(angle,axis.bank.side*(axis.bank.x+dx-x),Math.abs(axis.bank.z-z))
        gap=Math.min(gap,contact.negative,contact.positive)
        pinions(index*2,x,y-.76,z,angle-rackPreload)
        pinions(index*2+1,x,y+.76,z,angle+rackPreload)
        const seat=selection
        if(linked&&(!cut||exposed))linkage.wheel(axis,y,seat,value,tip)
        plates(index,x,y+2.1-.3*seat,z,value*tooth)
        plates.batch.setColorAt(index,seat?amber.color:copper.color)
        bosses(index,x,y+2.8,z,value*tooth)
        index++
        if(!cut||exposed){
          if(isSign)axis.sign.visible=true
          else bands(band++,x,y+8.1,z,value*tooth)
          if(carryRing)collars(collar,x,y+4.2,z,0,1,1/6)
          else collars(collar,x,y+4.7,z)
          collars.batch.setColorAt(collar++,rim.color)
          collars(collar,x,y+11.5,z)
          collars.batch.setColorAt(collar++,cut?(seat?amber.color:steel.color):i===12&&!offset?copper.color:rim.color)
          if(view==='transfer'){
            const a=value*tooth
            marks(mark++,x+9*Math.sin(a),y+12.2,z+9*Math.cos(a),a,1.4,.2,3.5)
            const label=legends.get(id)
            label.visible=true
            label.position.set(x,y+12.25,z)
          }
        }
      }
    }
    linkage.end()
    carriage(t,sleeves,cut,only,s.axis,upperTravel)
    pinions.batch.count=index*2
    plates.batch.count=bosses.batch.count=index
    plates.batch.instanceColor.needsUpdate=true
    bands.batch.count=band
    collars.batch.count=collar
    collars.batch.instanceColor.needsUpdate=true
    marks.batch.count=mark
    if(gap< -1e-8)throw Error('Bus pinion interference')
    resetGear(s,t,sleeves,view==='engine'||clearing||limits)
    finish(s,t,signs,sleeves,view==='engine'||finishing||rearView)
    counters(s,t,sleeves.Q,!overhead&&!counting&&!clearing&&view!=='engine',view==='counter'?(s.counter?.row??0):16)
    comparator(s,t,sleeves,!rearView&&!overhead&&!comparing&&view!=='engine'&&view!=='guard',view==='guard')
    controls(s,t,cut||isolated)
    pickup(s,t,displacement,cut||isolated)
    decade(t,s,cut||isolated)
    steam.root.visible=['engine','steam','shaft','camTrain','tripValve','barring'].includes(view)
    if(steam.root.visible)steam.update(m,t)
    train.root.visible=['engine','steam','shaft','camTrain','tripValve','barring','limits','resetGear'].includes(view)
    heads.update(s,t,view)
    rear.update(m,t,view)
    // The lines to the Store and Mill pass in front of the card readers. Close
    // views of one reader leave them out, with all that hangs from them.
    const reader=['operation','variable','number','keys','pins','numberStops'].includes(view)
    cardDrive.root.visible=readers.root.visible&&!reader
    address.root.visible=backing.root.visible=supervisor.root.visible=countdown.root.visible=cardDrive.root.visible
    const beams=view==='coupling'||view==='shuttle' // the long beams of the keys work these
    keys.root.visible=cardDrive.root.visible||beams
    printer.root.visible=cardDrive.root.visible||view==='printer'
    if(printer.root.visible)printer.update(m,t,displacement)
    if(cardDrive.root.visible){
      cardDrive.update(s,t)
      backing.update(m,t)
      address.update(m,t,cardDrive.trip,backing.pawls)
    }
    outputs.update(m,t,view)
    routing.update(m,t,view)
    // The risers from the operation keys stand before two of these views.
    readers.barrel.root.visible=readers.root.visible&&view!=='operation'&&view!=='pins'
    readers.update(m,view)
    barrelDrive.root.visible=readers.barrel.root.visible&&!reader
    if(barrelDrive.root.visible)barrelDrive.update(t.barrel,decisionInputs(s,t))
    // It feels the drum of the programme barrel, so it follows the readers.
    if(supervisor.root.visible||beams)supervisor.update(m,t)
    if(countdown.root.visible){countdown.update(s,t);digit=decisionInputs(s,t).counter}
    if(keys.root.visible){keys.show(view);keys.update()}
    if(train.root.visible){
      // The width key and the rail of the Q feelers push the limit keys.
      train.update(m,t,{width:Math.abs(plungers.width()),quotient:testQ()})
      // Remove the near cheek only in the valve cutaway.
      train.parts.get('Stop guide 1').visible=view!=='tripValve'
    }
    const controlView=['controls','coupling','takeup','shuttle'].includes(view)
    const powerView=['steam','shaft','camTrain','tripValve','barring'].includes(view)
    const barrelView=['barrelCams','faceDrive','barrelRods','ratioLever','decoder','bankLever','decoderCams','gauge','reels','winders','distributor','pilotDrive','selectorCams','changeFork','pitchLocks','lockTongue'].includes(view)
    if(barrelView||view==='routing'||view==='decade'||probing||controlView||powerView||rearView||overhead||comparing||counting||finishing||clearing||limits){
      for(const p of root.children){
        const visible=barrelView?p===barrelDrive.root||p===readers.barrel.root||p===readers.root||p===rear.root:p===routing.root||p===outputs.root||p===rear.root||p===heads.root||p===train.root|| (view==='routing'?false:rearView?p.name.startsWith('Finish ')&&p.name!=='Finish stops'||p===headRail||
          ['Figures','Collars','Zero pins','Split pinions','Clutch faces','Sliding hubs','Compare snails'].includes(p.name)||
          axes.some(a=>['I','J','A','P','Q'].includes(a.id)&&(p===a.axle||p===a.foot||p===a.sign)):overhead?/^(Compare |Counter )/.test(p.name)||['Figures','Collars','Zero pins','Split pinions','Clutch faces','Sliding hubs'].includes(p.name)||
          axes.some(a=>['I','J','P','Q'].includes(a.id)&&(p===a.axle||p===a.foot||p===a.sign)):
          limits?p.name.startsWith('Reset ')||['Mill wires','Mill uprights','Mill lifting pieces','Mill bridges','Mill guides'].includes(p.name):
          clearing?p.name.startsWith('Reset ')||['Figures','Collars','Zero pins','Zero catches','Catch rails',
            'Clutch faces','Sliding hubs','Split pinions','Counter pins','Counter forks','Counter backs','Counter rod',
            'Thrust necks','Thrust lips','Selector forks','Fork backs','Selector rods'].includes(p.name)||
            axes.some(a=>p===a.axle||p===a.foot||p===a.sign):
          view==='finishStops'?['Finish stops','Finish standards','Finish guides','Crossbars'].includes(p.name):
          view==='outputDrive'?false:
          finishing?view==='signs'&&p===headRail||p.name.startsWith('Finish ')&&
            (view==='resultSign'?['Finish zero fingers','Finish flags','Finish cheeks','Finish standards'].includes(p.name):
              !['Finish zero fingers','Finish flags','Finish cheeks','Finish stops'].includes(p.name))||
            view==='guard'&&guardId==='P'&&p.name==='Compare snails'||
            ['Figures','Collars','Zero pins','Split pinions','Clutch faces','Sliding hubs'].includes(p.name)||
            axes.some(a=>showAxis(a.id)&&!a.offset&&(p===a.axle||view!=='guard'&&p===a.sign||p===a.foot)):
          view==='countKey'?['Counter bolt','Counter rails','Pickup dogs','Pickup gate','Pickup studs','Pickup feet','Pickup tangs','Pickup dog guides','Mill rack 0'].includes(p.name):
          view==='counter'?p.name.startsWith('Counter ')||['Figures','Collars','Zero pins','Split pinions','Clutch faces','Sliding hubs'].includes(p.name)||
            axes.some(a=>['J','Q'].includes(a.id)&&(p===a.axle||p===a.foot)):
          counting?p.name.startsWith('Counter ')||['Figures','Collars','Zero pins','Clutch faces','Sliding hubs','Split pinions',
            'Thrust necks','Thrust lips','Selector forks','Fork backs','Selector rods'].includes(p.name)||
            axes.some(a=>['J','Q'].includes(a.id)&&(p===a.axle||p===a.foot||p===a.sign)):
          comparing?p.name.startsWith('Compare ')||['Figures','Collars'].includes(p.name)||
          axes.some(a=>['I','J','P'].includes(a.id)&&(p===a.axle||p===a.foot||p===a.sign)):
          powerView?p===steam.root||view==='shaft'&&p.name==='Bored plinth':controlView?p.name.startsWith('Control ')||beams&&p===keys.root||
          view==='shuttle'&&['Selector heads','Selector rods','Catch rails'].includes(p.name):
          probing?p.name.startsWith('Pickup ')||p.name.startsWith('Mill rack ')||
            ['Split pinions','Figures','Collars','Sliding hubs','Clutch faces','Decade keys','Decade carrier',
              'Decade key guides'].includes(p.name)||
            transmission.includes(p)&&/^(Selector|Fork|Thrust|Zero|Catch)/.test(p.name)||
            axes.some(a=>(a.id==='I'||a.id==='J')&&(p===a.axle||p===a.foot)):
          p.name.startsWith('Decade ')&&p.name!=='Decade bearing plate'||
          /^(Mill|Product) rack /.test(p.name))
        if(!visible&&p.visible){masked.push(p);p.visible=false}
      }
    }
    // Expose the horizontal pilot rods and the descending tappet.
    // Leave the rear bearing plate fitted so every rod stays supported.
    if(view==='distributor'){
      const cover=barrelDrive.parts.get('Pilot cap')
      masked.push(cover)
      cover.visible=false
    }
    // In the clutch cutaway include the coupled control paths even
    // when every rack has already reached its individual stop.
    const paths=view==='routing'&&t.phi>=24&&t.phi<=216?
      (s.mill?1+Number(s.mill.route.direct):Number(!!s.stamp)):0
    return {gap:Math.max(0,gap),active:t.active+paths,load:t.load}
  }}
}
