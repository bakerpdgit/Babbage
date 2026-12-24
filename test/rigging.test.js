import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine} from '../core/machine.js'
import {power,lineState,spring,delivered} from '../core/rigging.js'
import {programmes} from '../audit/ablation.js'
import {seating,packPhase,crankAt} from '../core/pack.js'
import {cams,routes} from '../core/selector-drive.js'
import {fixture} from '../audit/transmission.js'
import {inspectPickup} from '../audit/pickup.js'
import {candidates,tolerance} from '../audit/scene.js'
import {inventory} from '../audit/transmission.js'
import {setStroke,countStroke} from '../audit/mill.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-7,a+' differs from '+b)

test('both cam packs are stationary in neutral and only the seated face transmits rotation',()=>{
  for(const shift of [true,false])for(const port of shift?[null]:[null,'I','J']){
    let last=0
    for(let i=0;i<=3600;i++){
      const d=power(shift,i/10,port)
      assert.ok(d.phase>=last)
      assert.ok(!(d.lower&&d.upper))
      if(d.phase>0&&d.phase<360){
        assert.equal(d.lower,shift)
        assert.equal(d.upper,!shift)
        assert.equal(d.branch,port)
      }
      // The fork and the shuttle are home before a pack moves and stay until it stops.
      if(i>=50&&i<=3550){assert.equal(d.lower,shift);assert.equal(d.upper,!shift);assert.equal(d.branch,port)}
      if(i<49||i>3551){assert.ok(!d.lower&&!d.upper);assert.equal(d.branch,null);assert.ok(d.phase===0||d.phase===360)}
      last=d.phase
    }
    assert.equal(last,360)
  }
})

test('the fork waits for the command fence and the pack then catches up smoothly',()=>{
  for(const phase of [2,4,9.3,13,15,180,345,351.5,356])near(packPhase(crankAt(phase)),phase)
  assert.equal(packPhase(seating.home),0)
  assert.equal(packPhase(360-seating.home),360)
  let last=0
  for(let phi=0;phi<=360;phi+=.05){
    const step=packPhase(phi)-last
    last+=step
    assert.ok(step>=0&&step<=.05*2.5,'the pack never turns back or runs away')
    if(phi>=15&&phi<=345)near(last,phi)
  }
})
test('all main lines retain tension and knife contact through maximum travel',()=>{
  for(const [i,cam] of cams.entries()){
    const route=routes[i]
    for(let j=0;j<=100;j++){
      const rise=cam.throwMm*j/100
      const f=lineState(route,0,rise)
      near(f.travel,rise)
      near(f.follower+rise,spring.follower.installed)
      near(f.takeup-rise,spring.takeup.installed)
      assert.ok(f.reaction>0&&f.tension>0)
      assert.ok(f.follower>spring.follower.gauge*spring.follower.turns)
    }
    for(const turn of route.turns){
      near(Math.hypot(...turn.entry.map((x,k)=>x-turn.centre[k])),turn.r)
      near(Math.hypot(...turn.exit.map((x,k)=>x-turn.centre[k])),turn.r)
    }
  }
  const route=routes[2]
  assert.throws(()=>lineState(route,180,12.8,-8),/Lost preload/)
  assert.throws(()=>lineState(route,0,0,14),/Spring bound/)
  assert.throws(()=>lineState(route,0,0,9),/Lost preload/)
})

test('a line runs out when it breaks and stops short without its take-up',()=>{
  const route=routes[7],most=cams[7].throwMm,ends=remove=>[0,most].map(x=>delivered(route,x,most,remove))
  assert.equal(route.id,'clamp')
  assert.deepEqual(ends([]),[0,most])
  for(const id of ['cable.clamp','adjuster.clamp','spring.clamp','control.follower.clamp','pulley.clamp.3'])assert.deepEqual(ends([id]),[most,most],id)
  for(const id of ['tensioner.clamp','control.link.clamp','control.cam.clamp'])assert.deepEqual(ends([id]),[0,0],id)
  assert.deepEqual(ends(['cable.bail']),[0,most])
})

test('broken lines, take-ups, selectors and branch springs spoil the commanded stroke',()=>{
  // What goes out of place is at fault, never the lost part.
  const at={'drive.input':'counter.J','drive.collar':'counter.J','drive.fork':'counter.J','buffer.blade.I':'zero blades','buffer.seat.I':'I.source',
    'pulley.bail.4':'counter.dog','cable.seat':'ingress bars','spring.lock':'decade.shoes','tensioner.gate':'counter.dog','adjuster.draw':'crossbar'}
  for(const [id,part] of Object.entries(at)){
    const m=new Machine({...programmes.carries,remove:[id]})
    assert.throws(()=>m.run(),{part},id)
    assert.ok(m.cycle<60,id)
  }
})

test('the installed I, J and neutral returns remain clear at maximum press travel',()=>{
  const {engine,m}=fixture()
  const stats={contacts:0,poses:0,dogs:0,wheels:0}
  for(const driver of ['I','J',null]){
    setStroke(m,'0','9'.repeat(16),false,'P',8)
    if(driver==='J')m.axes.J.digits=m.axes.I.digits.slice()
    m.sequence=[driver?{...m.stroke,driver}:countStroke(m,'Q',8)].values()
    m.next()
    m.advance(crankAt(4))
    assert.equal(m.view.bank.cam.drive.branch,driver)
    engine.update(m,true,'engine')
    inspectPickup(engine,m,stats)
  }
  assert.equal(stats.sheaves,180)
  const drum=engine.root.getObjectByName('Control sheaves')
  drum.position.z+=.4
  assert.throws(()=>inspectPickup(engine,m,stats),/Control sheaves/)
  drum.position.z-=.4
  engine.root.getObjectByName('Control runs').scale.x=1.2
  assert.throws(()=>inventory(engine),/Rig radius/)
})

test('the packed broad phase matches exhaustive box pairs on the selector and its neighbours',()=>{
  const {engine}=fixture()
  const parts=inventory(engine).filter((p,i)=>p.motion==='control'||i%31===0)
  const actual=[],expected=[]
  candidates(parts,(a,b)=>actual.push([a.index,b.index]))
  for(let i=0;i<parts.length;i++)for(let j=i+1;j<parts.length;j++){
    const a=parts[i],b=parts[j]
    if(a.body!==b.body&&Math.abs(a.x-b.x)<a.a+b.a-tolerance&&
      Math.abs(a.y-b.y)<a.b+b.b-tolerance&&Math.abs(a.z-b.z)<a.c+b.c-tolerance)
      expected.push([a.index,b.index])
  }
  assert.deepEqual(actual.sort(),expected.sort())
})
