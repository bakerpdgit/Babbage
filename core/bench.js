// [CONCEIVED] One shaft with six independently tripped draw dogs. Lengths in
// mm, shaft degrees at the boundary, rotations in radians inside a bearing.
import { pitch, tooth } from './kinematics.js'
import { cuts, controlBank, feel, sweepTrip, spring } from './cams.js'
import { rackContact, rackPreload, sectorPreload } from './contact.js'
import { audit, MechanicalFault } from './assembly.js'
export { MechanicalFault } from './assembly.js'

const rad = Math.PI/180
const epsilon = 1e-8
const q = 4*pitch
const lead = 22.5
const start = 60-lead
const end = 180-lead
const crank = 9*pitch/(Math.cos(start*rad)-Math.cos(end*rad))

export const layout = Object.freeze({
  crank, lead, x:q, spacing:22, base:12, rearZ:-10, frontZ:19,
  reverseZ:39, radius:10, bore:2.2, shaft:2, gearHalf:1.5,
  faceThickness:1, faceLift:.55, rimBottom:3.45,
  sectorReach:5, wireX:12, wireZ:16, wireRadius:.65,
  bailX:q+40, liftX:62, arm:6,
  drawHome:-47, crankX:-47-crank*Math.cos(start*rad),
  crankY:69, lift:2, reach:9*pitch
})

const clamp = x => Math.max(0,Math.min(layout.reach,x))
export function crankAt(phi){
  const angle = (phi-lead)*rad
  const pinX = layout.crankX+crank*Math.cos(angle)
  const pull = clamp(layout.drawHome-pinX)
  return {angle,pinX,pinY:layout.crankY+crank*Math.sin(angle),pull}
}

// Exact roots of the slotted crosshead passing a given rack position. The
// second crossing picks up a stopped rack from the other side of the hook.
export function crossing(mm,back=false){
  const arc = Math.acos(Math.cos(start*rad)-mm/crank)/rad
  return lead+(back?360-arc:arc)
}
const nearInteger = x => Math.abs(x-Math.round(x))<epsilon ? Math.round(x) : x
const drumDigit = x => ((Math.round(x/tooth)%10)+10)%10

// A component has one source of power. Its clutch or gate is specified
// separately; a neighbouring wire can enable power but cannot supply torque.
function registry(direction){
  const parts = new Map()
  function add(id,parent,joint,limits,ratio=1){
    parts.set(id,{id,parent,joint,limits,ratio})
    return id
  }
  add('shaft',null,'revolute',[0,360])
  add('crank','shaft','keyed')
  add('yoke','crank','slot')
  add('drawbar','yoke','lost motion',[0,layout.reach])
  add('belt','shaft','pulley')
  add('camshaft','belt','pulley')
  for(const {name} of cuts(direction<0,false)){
    add(name+'Cam','camshaft','keyed')
    add(name+'Roller',name+'Cam','rolling contact')
    add(name+'Spring',name+'Roller','compression')
    add(name+'Rod',name+'Roller','prismatic')
  }
  add('lift','liftRod','bell crank',[0,layout.lift])
  add('bail','bailRod','rocker',[-tooth,tooth])
  for(let i=0;i<6;i++){
    const part=(name,parent,joint,limits,ratio)=>add(name+'.'+i,parent,joint,limits,ratio)
    const dog=part('hook','drawbar','release')
    const rack=part('rack',dog,'prismatic',[0,layout.reach])
    const rear=part('rear',rack,'mesh',null,-1/layout.radius)
    const input=part('source',part('inputClutch',rear,'clutch'),'revolute')
    part('stop',input,'zero cam')
    part('zeroPin',input,'keyed')
    const front=part('front',rack,'mesh',null,1/layout.radius)
    const output=direction<0?part('idler',front,'external gear',null,-1):front
    const sleeve=part('sleeve',part('outputClutch',output,'clutch'),'revolute')
    part('pawl',sleeve,'warning')
    part('tripPin',sleeve,'keyed')
    part('warningCatch','pawl.'+i,'sear')
    part('probe',sleeve,'roller')
    part('key','selectorRod','sliding dog')
    part('ledge','key.'+i,'guide')
    part('return','key.'+i,'compression')
    part('tripSpring',input,'compression')
    part('warningSpring',sleeve,'compression')
    part('dropRail',input,'release guide')
    part('bridge',sleeve,'interposer')
    part('wire','lift','guided',[0,layout.lift])
    part('latch','wire.'+i,'catch')
    part('sector','bail','intermittent mesh',[-tooth,tooth],-1)
    part('lock',sleeve,'detent')
  }
  return parts
}
const commonStops=[0,30,60,180,195,210,225,240,245,250,255,262.5,265,270,285,292.5,300,315,330,345,355,358,360]
const pitches=Array.from({length:8},(_,i)=>(i+1)*pitch)
export const benchStops = [...commonStops,...pitches.flatMap(mm=>[crossing(mm),crossing(mm,true)])].sort((a,b)=>a-b)

function wheels(value){
  const text=String(value)
  if(!/^\d{1,6}$/.test(text))throw Error('Use six digits per column')
  return [...text.padStart(6,'0')].reverse().map(d=>Number(d)*tooth)
}

export class Bench {
  constructor({left,right,op,restore=false,remove=[],jam=null,preload=rackPreload}){
    if(!['+','-'].includes(op))throw Error('Select addition or subtraction')
    this.sign=op==='+'?1:-1
    this.restore=restore
    this.tracks=cuts(this.sign<0,restore)
    this.start=wheels(left)
    this.origin=wheels(right)
    this.removed=[...remove]
    this.parts=registry(this.sign)
    for(const id of remove){
      if(!this.parts.delete(id))throw Error('Unknown component '+id)
    }
    this.preload=preload
    this.jam=jam
    this.stops=[...benchStops]
    if(jam){
      if(!Number.isInteger(jam.cage)||jam.cage<0||jam.cage>5||!(jam.mm>=0 && jam.mm<layout.reach))
        throw Error('Invalid stop position')
      this.stops.push(crossing(jam.mm))
      this.stops.sort((a,b)=>a-b)
    }
  }
  solve(phi){
    if(!Number.isFinite(phi)||phi<0||phi>360)throw RangeError('Shaft outside its stroke')
    const parts=this.parts
    const check=(id,mate,reason)=>{
      if(!parts.has(id))throw new MechanicalFault(phi,id,mate,reason??'drive path open')
    }
    check('shaft','handle')
    const drive=(id)=>{
      const part=parts.get(id)
      check(id,'shaft')
      check(part.parent,id)
    }
    drive('crank');drive('yoke');drive('drawbar')
    // Work back from a driven joint to its power take-off. Ratios carry
    // units here (rad/mm across a rack, rad/rad across a pinion pair).
    const ratio=(id,root)=>{
      let value=1
      for(let n=0;id!==root;n++){
        check(id,root)
        if(n>=parts.size)throw new MechanicalFault(phi,id,root,'closed transmission loop')
        const part=parts.get(id)
        value*=part.ratio
        id=part.parent
      }
      check(root,'shaft')
      return value
    }
    const crankPose=crankAt(phi)
    const back=phi>=225
    const feed=phi>=180?layout.reach:crankPose.pull
    const control=controlBank(crankPose,lead,phi,this.tracks,check)
    const {cams,bail}=control
    const outputClutch=cams.output.fraction
    const inputClutch=cams.input.fraction
    const wires=control.lift/layout.lift
    const sectors=control.selector/layout.sectorReach
    const carry=Math.abs(control.peakTurn)/tooth
    if(phi>=210)drive('lift')
    if(phi>=270)drive('bail')
    const rows=this.origin.map((origin,i)=>{
      const key=name=>name+'.'+i
      const start=this.start[i]
      // Sweep the common throw one physical notch at a time. No travel
      // count is obtained from the input string or from the reference ALU.
      let source=origin,output=start,used=0,warning=false
      let stopped=feel(source).atStop
      let inputRatio,outputRatio
      if(phi>=60){
        check(key('stop'),key('source'),'zero feeler missing')
        check(key('zeroPin'),key('stop'))
        check(key('tripSpring'),key('stop'))
        check(key('dropRail'),key('hook'))
        inputRatio=ratio(key('source'),'drawbar')
        outputRatio=ratio(key('sleeve'),'drawbar')
        if(phi<180 && (inputClutch!==1||outputClutch!==1))
          throw new MechanicalFault(phi,key('rack'),'drawbar','unseated clutch')
      }
      let inputDigit=drumDigit(origin),outputDigit=drumDigit(start)
      while(!stopped && feed-used>epsilon){
        const push=Math.min(pitch,feed-used)
        if(this.jam?.cage===i && used+push>=this.jam.mm-epsilon)
          throw new MechanicalFault(phi,key('rack'),'stop','blocked slide','collision',0)
        const newAngle=output+push*outputRatio
        source+=push*inputRatio
        if(sweepTrip(output+tooth/2,newAngle+tooth/2).atStop){
          check(key('tripPin'),key('pawl'))
          check(key('warningSpring'),key('pawl'))
          check(key('pawl'),key('sleeve'),'missed rollover')
          check(key('warningCatch'),key('pawl'),'warning not retained')
          warning=true
        }
        used+=push
        output=newAngle
        if(push>=pitch-epsilon){
          inputDigit=drumDigit(source);outputDigit=drumDigit(output)
          stopped=feel(source).atStop
        }
      }
      // In restore mode the receiver is parked before the common return
      // shoulder picks up each slide. The input clutch remains seated.
      const travel=-Math.min(used,crankPose.pull)
      if(back && this.restore){
        if(phi<345 && inputClutch!==1)throw new MechanicalFault(phi,key('inputClutch'),key('source'),'open return path')
        source-=inputRatio*(used+travel)
        inputDigit=drumDigit(Math.floor(nearInteger(source/tooth))*tooth)
      }
      const pinion=tooth/2+travel/layout.radius
      const front=tooth/2-travel/layout.radius
      const contact=rackContact(pinion,travel,layout.radius,this.preload)
      const gap=Math.min(contact.negative,contact.positive)
      if(Math.abs(gap)>epsilon)throw new MechanicalFault(phi,key('rack'),key('rear'),
        gap<0?'tooth interference':'lost flank contact',gap<0?'collision':'missing',gap)
      // The second follower sits 18 degrees either side of the first.
      // It samples the same pin with the output clutch disengaged.
      const aligned=feel(output+(1+this.sign)*tooth/2).atStop
      // Once the return shoulder has brought the slide all the way home,
      // the trip can reset for a restored, nonzero source.
      const release=back && this.restore && !feel(origin).atStop?1-inputClutch:0
      return {pinion,front,idler:travel/layout.radius,travel,used,stopped:stopped&&release<1,
        open:stopped?1-release:0,input:source,output,
        inputDigit,outputDigit,warning,aligned,gap,preload:this.preload}
    })

    // A 4 mm movable insert closes a break in a vertical rod. A 2 mm
    // lift cannot cross an empty break. The warning shoe can also lift
    // the outgoing rod directly. All selected sectors latch at full lift.
    const height=control.peakLift
    let incoming=0
    for(let i=0;i<rows.length;i++){
      const r=rows[i]
      const key=name=>name+'.'+i
      const insert=r.aligned && parts.has(key('bridge'))
      if(r.aligned&&phi>=180)check(key('probe'),key('bridge'))
      const lateral=insert?3-control.bridge:3
      const seat=insert && Math.abs(lateral)<epsilon
      // Reconstruct the peak stroke even when seeking directly past
      // withdrawal. The catch retains this selection until reset.
      const captured=insert && phi>=210
      const endGap=captured?0:4
      const upper=Math.max(r.warning?height:0,incoming-endGap)
      if(r.aligned && incoming>=layout.lift && !insert)
        throw new MechanicalFault(phi,key('bridge'),key('wire'),'break in lifting chain')
      if(upper>=layout.lift)check(key('wire'),'lift','lifting rod missing')
      // The incoming wire lifts a sliding drive key. As the key leaves
      // its shoe it runs on a fixed ledge, until the spring returns it.
      const withdrawal=height?control.lift/height:0
      const plunger=incoming*withdrawal
      const onLedge=incoming>=layout.lift-epsilon && control.selector>0
      const keyLift=onLedge?layout.lift:plunger
      const inPath=keyLift>=layout.lift-epsilon
      const selected=incoming>=layout.lift-epsilon
      if(selected){
        check(key('latch'),key('wire'),'sector cannot latch')
        check(key('key'),'selectorRod','drive key missing')
        if(onLedge)check(key('ledge'),key('key'),'key lost support')
        check(key('return'),key('sector'),'return spring missing')
        check(key('sector'),'bail','carry sector missing')
      }
      const slide=inPath?control.selector:0
      r.returnSpring=spring(key('return'),phi,12,3,10-slide,.18)
      r.tripSpring=spring(key('tripSpring'),phi,6.5,1.3,5-2*r.open,.45)
      r.plunger=plunger
      r.keyLift=keyLift
      r.wire=upper*withdrawal
      r.latched=inPath
      r.carry=slide/layout.sectorReach
      r.bridge=seat
      r.bridgeOffset=lateral
      r.incoming=seat?plunger:0
      r.warningSet=r.warning && control.reset<1
      r.warning=r.warning?1-control.reset:feel(r.output+tooth/2).stroke
      // Parallel cranks turn all sectors. Only the ones shifted into the
      // ring by a catch can transmit this stroke to the arithmetic sleeve.
      const gearRatio=parts.has(key('sector'))&&phi>=270?ratio(key('sector'),'bail'):0
      r.sectorTurn=-gearRatio*bail/tooth
      r.sectorPreload=sectorPreload
      if(selected && carry>0){
        if(carry<1 && (wires>0||r.carry!==1||outputClutch>0))
          throw new MechanicalFault(phi,key('sector'),key('wire'),'unsafe carriage','collision')
        // External gears of equal pitch radius. Preserve the sleeve's
        // position after the sector leaves mesh and the bail comes home.
        const sectorRotation=gearRatio*control.peakTurn
        r.output-=sectorRotation
        r.warning=Math.max(r.warning,feel(r.output+tooth/2).stroke)
        if(phi>=315)r.outputDigit=drumDigit(r.output)
      }
      r.warningSpring=spring(key('warningSpring'),phi,5,1.35,3.575-.67*r.warning,.55)
      r.probe=feel(r.output+(1+this.sign)*tooth/2).stroke
      r.locked=!(outputClutch===1 && !r.stopped) && !(r.latched && phi>=270 && phi<315)
      if(r.locked)check(key('lock'),key('sleeve'),'detent missing')
      incoming=upper
    }
    if(phi>=315 && incoming>=layout.lift)
      throw new MechanicalFault(phi,'wire.5','end stop',this.sign>0?'Wheel overflow':'Wheel underflow','limit')
    const frame={phi,rows,control,...crankPose,inputClutch,outputClutch,clutch:outputClutch,reverse:this.sign<0,
      restore:this.restore,removed:this.removed,jam:this.jam,engaged:phi>=60&&phi<180,wires,sectors,carry,bail,
      source:rows.map(r=>nearInteger(r.input/tooth)),dest:rows.map(r=>nearInteger(r.output/tooth)),
      rack:rows.map(r=>-r.travel),gap:Math.min(...rows.map(r=>r.gap))}
    frame.inspection=audit(layout,frame)
    return frame
  }
}
