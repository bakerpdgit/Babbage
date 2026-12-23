import {latchGate} from './decoder-power.js'
// [CONCEIVED] A two-millimetre wire lift lets the keeper slip under
// the cap. It must retain the cap after the wire has fallen away.
import {MechanicalFault} from './fault.js'
import {pose} from './kinematics.js'
import {transmission,sampleTrip,requireLink} from './control-train.js'

export function limitBank(s){
  if(s.width)return 'P'
  if(s.kind==='sense'&&s.counter.trial)return 'A'
  if(s.mill&&s.kind!=='count')return s.axis
  return null
}
export function catchFrame(s,phi,frame){
  const bank=limitBank(s)
  return bank?transmission(s,phi,frame,bank):null
}
export function checkCatch(s,phi,frame,remove=[],steam){
  const bank=limitBank(s)
  if(!bank)return
  if(phi===180&&(s.width||s.kind==='sense'))s.pick=sampleTrip(s,frame,remove)
  if(phi!==240&&phi!==255&&phi!==270&&phi!==315)return
  const c=transmission(s,phi,frame,bank,remove)
  const fault=(name,reason,kind='interlock')=>{
    throw new MechanicalFault(phi,'limit.'+name,c.bank+' end catch',reason,kind)
  }
  for(const part of [c.bank,'cap','keeper','trip',...(s.width?['width']:s.kind==='sense'?['quotient']:['wire'])])
    if(remove.includes('limit.'+part))fault(part,'Limit linkage interrupted')
  if(phi===240){
    if(s.width&&s.pick!==(frame.beam.decision>0)||s.kind==='sense'&&s.pick!==frame.counter.state.nine)
      fault('trip','Auxiliary latch lost')
    s.safety={armed:c.lift===2}
  }
  if(phi===255){
    if(!s.safety||s.safety.armed!==c.locked)fault('keeper','Limit keeper missed')
    s.safety.locked=c.locked
  }
  if(phi>=270){
    if(!s.safety||s.safety.locked!==c.locked)fault('keeper','Limit latch lost')
    if(!c.locked)return
    const seated=steam?.trip(c.cutoff)
    if(phi===270&&!s.width&&s.kind!=='sense'){
      if(seated)fault('trip','Premature shutoff')
      return
    }
    if(!seated)fault('trip','Steam valve missed its seat')
    if(s.width)fault('width','Wheel overflow at product output','limit')
    if(s.kind==='sense')fault('quotient','Quotient overflow','limit')
    if(phi===315)fault(c.bank,s.direction===1?'Wheel overflow':'Wheel underflow','limit')
  }
}

// [CONCEIVED] Recovery is a manual operation. The barring rim carries
// the crank to dead rest. Only then can the operator lift the stop pin.
// The last 30 units describe the pull, spring return and reseating of
// the knob. They do not rotate the crank or issue another instruction.
export function rearm(m,travel){
  const {steam,stroke:s,failure}=m,old=s.recovery
  if(!Number.isFinite(travel)||travel<0)throw RangeError('Invalid barring stroke')
  const fail=reason=>{throw new MechanicalFault(m.phi,'train.rearm','trip pin',reason,'interlock')}
  if(!steam?.tripped||steam.valve||failure?.kind!=='limit'||!s.safety?.locked)
    fail('Isolate a seated trip before barring')
  const start=old?.start??m.phi
  if(!old&&catchFrame(s,m.phi,m.view)?.cutoff!==2)fail('Trip not seated')
  requireLink(steam.remove,m.phi,'shaft','bearing','rim','tripPin','pinGuide','pinSpring','valve','seat','valveSpring','dog','keeperReturn')
  const run=360-start
  let position=Math.min(run+30,(old?.position??0)+travel)
  if(Math.abs(run-position)<1e-8)position=run
  if(run+30-position<1e-8)position=run+30
  const pull=Math.max(0,position-run)
  const recovery={start,position,total:run+30,pull,
    label:position<run?'Bar to rest':pull<10?'Lift pin':pull<20?'Return valve':pull<30?'Lower pin':'Rearmed'}
  // Resolve the keeper, ram and both possible terminal signals before
  // committing the position. The pin must never release against a load.
  const phi=Math.min(360,start+position),trial={...s,recovery}
  const c=transmission(trial,phi,pose(trial,phi),limitBank(s),steam.remove)
  if(pull>0&&(phi!==360||c.lift||c.keeper||c.ram||c.wire||c.auxiliary))fail('Barring train still loaded')
  if(c.cutoff<2&&c.cutoff>0&&c.pin<.2)fail('Stop pin fouls stem')
  if(position===recovery.total&&(c.cutoff||c.pin!==.2))fail('Valve failed to return')
  // A width trip can interrupt the decision at 270 degrees. Manual
  // barring selects the retained flat on both scales, keeping the
  // roller on centre. Never manufacture a powered branch decision.
  if(s.barrel?.late&&s.barrel.to===null)latchGate(s.barrel,0,phi)
  s.recovery=recovery
  m.phi=phi
  if(position===recovery.total){
    // Clear the live keeper record. The failure and its origin remain
    // available on the machine for inspection and replay.
    s.safety.armed=false
    s.safety.locked=false
    steam.tripped=false
  }
  return recovery
}
