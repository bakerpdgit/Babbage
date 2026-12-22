import {detectorPlan,testCounter,testStops} from '../core/counter.js'
import {candidates,gap} from './scene.js'
import {fixture,inventory} from './transmission.js'
import {millStops} from '../core/mill.js'
import {selector} from '../core/decade.js'
import {tooth,sectorPreload,rackPreload} from '../core/contact.js'

const eps=.00005
const near=(a,b,part)=>{
  if(!(Math.abs(a-b)<eps))throw Error(part+' expected '+b+', found '+a)
}

// [CONCEIVED] Put a complete arithmetic stroke in the working engine
// without needing a specially punched deck to produce the test operands.
export function countStroke(m,axis,row){
  const counter=detectorPlan(axis,row,m.axes[axis].digits[row],false,m.config.remove)
  for(const phi of testStops)testCounter(counter,phi,counter.digit)
  return {kind:'count',axis,direction:axis==='J'?-1:1,counter}
}
export function setStroke(m,left,right,subtract=false,axis='A',shift=0){
  const digits=(value,n=16)=>[...value.padStart(n,'0')].reverse().map(Number)
  const n=axis==='A'?16:32
  m.axes[axis].digits=digits(left,n)
  m.axes.I.digits=digits(right)
  m.lift=shift*selector.spacing
  m.sequence=[{kind:subtract?'subtract':'add',axis,shift,direction:subtract?-1:1,
    counts:digits(right+'0'.repeat(shift),n),driver:'I',sign:1}].values()
  m.next()
}

function inspectPose(parts,t,stats){
  const groups=new Map()
  for(const p of parts){
    if(p.motion!=='sensor'&&p.motion!=='parked')continue
    p.body=p.id
    if(!groups.has(p.name))groups.set(p.name,[])
    groups.get(p.name).push(p)
  }
  const at=(name,i)=>groups.get('Mill '+name)[i]
  for(const [i,row] of t.rows.entries()){
    const j=i+(t.rows.length===32?16:0),bank=Math.floor(j/16)
    const bail=at('bail',bank)
    const ring=at('carry rings',j),pivot=at('journals',j)
    const angle=row.output*tooth+tooth/2
    near(Math.cos(ring.angle-angle),1,ring.id)
    near(Math.sin(ring.angle-angle),0,ring.id)
    near(pivot.x-ring.x,25-5*row.mesh,pivot.id)
    near(pivot.z,ring.z,pivot.id)
    const pin=at('warning pins',j)
    near(pin.x-ring.x,6.8*Math.cos(angle),pin.id)
    near(pin.z-ring.z,-6.8*Math.sin(angle),pin.id)
    for(let k=0;k<3;k++){
      const roller=at('followers',3*j+k)
      const clearance=Math.hypot(roller.x-pin.x,roller.z-pin.z)-roller.r-pin.r
      const travel=Math.hypot(roller.x-ring.x,roller.z-ring.z)-7.25
      if(clearance< -eps||travel< -eps||Math.min(clearance,travel)>eps)
        throw Error('Lost or overlapping follower '+roller.id)
      stats.followers++
    }
    for(let k=0;k<2;k++){
      const sector=at('split sectors',2*j+k)
      near(sector.pivot,pivot.x,sector.id)
      near(sector.angle,bail.angle+(2*k-1)*sectorPreload,sector.id)
      if(row.mesh>0){
        // When the halves approach or leave mesh the wheels must be
        // detained. In mesh the two angles change by opposite amounts.
        const roll=(ring.angle+bail.angle-tooth/2)/tooth
        near(roll,Math.round(roll),sector.id)
        if(row.mesh<1)near(row.output,Math.round(row.output),ring.id)
        stats.mesh++
      }
    }
    const upper=at('wires',j+bank+1),lower=at('wires',j+bank),bridge=at('bridges',j)
    const opening=upper.y-upper.b-lower.y-lower.b
    if(opening< -eps)throw Error('Wire overlap '+i)
    if(row.aligned&&row.incoming>0){
      near(bridge.x,upper.x,bridge.id)
      near(bridge.y-bridge.b,lower.y+lower.b,bridge.id)
      near(bridge.y+bridge.b,upper.y-upper.b,bridge.id)
      stats.bridges++
    }
    const key=at('keys',j)
    near(key.x,pivot.x,key.id)
    near(key.y-ring.y,.7+row.key,key.id)
    if(t.phi>=270&&t.phi<=315){
      near(row.wire,0,upper.id)
      near(row.bridge,0,bridge.id)
    }
  }
  if(t.rows.length===32){
    const upper=at('wires',34),low=at('wires',33)
    near(upper.y-11,low.y-269,'split wire')
    near(at('relay',0).y-278,low.y-269,'low relay')
    near(at('relay',6).y-2.25,upper.y-11,'high relay')
    if(t.rows[16].incoming===2)stats.relays++
    const rack=at('upper drive rack',0)
    near(rack.x+140,t.drive.x,'upper crosshead')
    const spine=at('upper spine',0)
    near(spine.x,rack.x-120,spine.id)
    for(let i=1;i<=16;i++){
      const bar=at('upper bars',i)
      near(bar.x-bar.a,spine.x+spine.a,bar.id)
    }
    for(let i=0;i<2;i++){
      const pinion=at('upper pinion',i)
      near(Math.sin(pinion.angle-tooth/2-(2*i-1)*rackPreload-t.drive.x/10),0,pinion.id)
    }
  }
  candidates(parts,(a,b)=>{
    if(![a,b].some(p=>p.motion==='sensor'||p.motion==='parked'))return
    if(gap(a,b)>=-eps)return
    // Only the crank boss keyed onto its own bail and the verified
    // involute pairs above have overlapping conservative envelopes.
    const pair=(x,y)=>a.name==='Mill '+x&&b.name==='Mill '+y
    if(pair('cranks','bail')&&a.k%2===1){
      near(a.x,b.x+2*Math.sin(b.angle),a.id)
      near(a.z,b.z+2*Math.cos(b.angle),a.id)
      return
    }
    if(pair('carry rings','split sectors')&&a.k===Math.floor(b.k/2))return
    if(pair('upper drive rack','upper pinion')&&Math.abs(a.z-b.z-11.25)<eps)return
    throw Error(a.id+' / '+b.id+' at '+t.phi+'° gap '+gap(a,b))
  })
}

export function auditMill(step=1){
  if(!Number.isFinite(step)||step<=0||step>15)throw RangeError('Invalid audit step')
  const {engine,m}=fixture()
  const phases=new Set(millStops)
  for(let i=0;i<360;i+=step)phases.add(i)
  const ordered=[...phases].sort((a,b)=>a-b)
  const report={poses:0,mesh:0,followers:0,bridges:0,relays:0,runs:[]}
  for(const [left,right,subtract,axis='A',shift=0] of [
    ['999999999999999','1',false],['1000000000000000','1',true],
    ['0909090909090909','1919191919191919',false],
    ['9090909090909090','1919191919191919',true],
    ['0','9999999999999999',false],['9999999999999999','9999999999999999',true],
    ['9'.repeat(31),'1',false,'P'],['1'+'0'.repeat(31),'1',true,'P'],
    ['0','9'.repeat(16),false,'P',16],['9'.repeat(32),'9'.repeat(16),true,'P',16]
  ]){
    setStroke(m,left,right,subtract,axis,shift)
    let peak=0
    for(const phi of ordered){
      m.phi=phi
      const t=m.view
      engine.update(m,true,'engine')
      const parts=inventory(engine).filter(p=>p.z+p.c>40&&p.z-p.c<130&&p.x+p.a>-284&&p.x-p.a<4)
      inspectPose(parts,t,report)
      peak=Math.max(peak,t.rows.filter(r=>r.latched).length)
      report.poses++
    }
    report.runs.push({left,right,subtract,axis,shift,peak})
  }
  return report
}
