import assert from 'node:assert/strict'
import {test} from 'node:test'
import {fixture,inventory,inspect,verifyMates,verifyPose} from '../audit/transmission.js'
import {Machine} from '../core/machine.js'
import {selectTransfer,transferFrame} from '../core/transmission.js'
import {timing,pitch} from '../core/kinematics.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' differs from '+b)

test('the same indexed drawbar seats both forks, arrests individual wheels and slips at home',()=>{
  for(const [from,to,sign] of [['V1','I',-1],['A','V24',1]])for(const restore of [false,true]){
    const route=selectTransfer(from,to,restore)
    const stroke={route,origin:Array.from({length:16},(_,i)=>i%10),sign:-1}
    const at=phi=>transferFrame(stroke,timing(phi,'read'))
    near(at(45).drive.source.gap,.15)
    near(at(60).drive.source.gap,0)
    near(at(60).drive.receiver.gap,0)
    const mid=at(120)
    near(mid.drive.x,sign*4.5*pitch)
    assert.equal(mid.rows[0].caught,true)
    assert.equal(mid.rows[2].caught,true)
    assert.equal(mid.rows[5].caught,false)
    near(mid.rows[2].slip,sign*2.5*pitch)
    near(mid.rows[9].slip,0)
    assert.ok(at(180).rows.every(row=>row.caught))
    assert.ok(at(240).rows.every(row=>!row.caught))
    const reverse=at(285)
    near(reverse.drive.source.gap,restore?0:.3)
    near(reverse.drive.receiver.gap,.3)
    assert.equal(reverse.rows[2].home,true)
    assert.equal(reverse.rows[9].home,false)
    near(reverse.rows[9].dx,sign*4.5*pitch)
    near(reverse.rows[2].source,restore?2:0)
    near(reverse.rows[16].source,restore?4.5:0)
    assert.ok(at(360).rows.every(r=>!r.dx&&!r.slip))
  }
})

test('a missing selector, fork, stop, drawbar or return part changes how far each wheel goes',()=>{
  // A three stands in place 13 of V2. What V2 keeps and what I receives:
  const figures={'':[3,3],'rod.V2':[3,9],'fork.V2.13':[3,9],'fork.I.13':[3,0],'groove.I.13':[3,0],
    'catchRail.V2':[3,9],'zeroPin.V2.13':[3,9],'catch.V2.13':[3,9],'drivePinion':[3,0],'drawbar.13':[3,0],'shoe.13':[3,0],'bridge.13':[3,0]}
  const at=(part,phi)=>{
    const s={route:selectTransfer('V2','I',true,part?[part]:[]),origin:Array.from({length:16},(_,i)=>i===13?3:0),sign:1}
    return transferFrame(s,timing(phi,'read')).rows[13]
  }
  for(const [part,[kept,given]] of Object.entries(figures)){
    near(at(part,180).forward,given)
    near(at(part,360).source,kept)
  }
  // The home jaws end the return. Without them the rack goes on for the whole
  // stroke and takes the wheel with it.
  near(at('homeJaw',360).dx,-at('homeJaw',180).slip)
  near(at('homeJaw',360).source,9)
  assert.throws(()=>at('returnDrive',360),{part:'crossbar'})
})

test('full rendered transmission sweeps resolve with registered motion and connected joints',()=>{
  const {engine,m}=fixture(),home=inventory(engine)
  verifyMates(home)
  const {issues,counts}=inspect(home)
  assert.deepEqual(issues,[])
  assert.equal(counts.zero,340)
  assert.equal(counts.home,34)
  assert.equal(counts.mesh,780)
  assert.equal(counts.hex,1133+2*17) // Q adds one neck and cap per wheel
  for(const phi of [45,80,180,225,264,315,355]){
    m.advance(phi-m.phi)
    engine.update(m,true,'engine')
    verifyPose(home,inventory(engine),m)
  }
  const now=inventory(engine)
  now.find(p=>p.name==='Drawbar spine').z+=.5
  assert.throws(()=>verifyPose(home,now,m),/Drawbar spine/)
  const fork=home.find(p=>p.name==='Selector forks')
  fork.y+=.2
  assert.throws(()=>verifyMates(home),/Selector forks/)
  fork.y-=.2
  const support=home.find(p=>p.name==='Drive supports'&&p.x===-218&&p.z===-45)
  support.x=-212
  assert.ok(inspect(home).issues.some(i=>i.a.includes('Drive supports')&&i.b.includes('Crossbars')||
    i.b.includes('Drive supports')&&i.a.includes('Crossbars')))
})
