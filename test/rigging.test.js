import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine} from '../core/machine.js'
import {power,lineState,spring} from '../core/rigging.js'
import {cams,routes} from '../core/selector-drive.js'
import {fixture} from '../audit/transmission.js'
import {inspectPickup} from '../audit/pickup.js'
import {candidates,tolerance} from '../audit/scene.js'
import {inventory} from '../audit/transmission.js'
import {setStroke} from '../audit/mill.js'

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
      if(i<15||i>3585){
        assert.ok(!d.lower&&!d.upper)
        assert.equal(d.branch,null)
      }
      last=d.phase
    }
    assert.equal(last,360)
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
  assert.throws(()=>lineState(route,180,12.8,[],-8),/Lost preload/)
  assert.throws(()=>lineState(route,0,0,[],14),/Spring bound/)
  assert.throws(()=>lineState(route,0,0,[],9),/Lost preload/)
})

test('broken lines, take-ups, selectors and branch springs arrest the commanded stroke',()=>{
  for(const id of ['drive.input','drive.collar','drive.fork','drive.index','drive.pickup',
    'drive.shuttle','drive.I','drive.J','pulley.blade.I.0','buffer.blade.J','buffer.seat.I',
    'pulley.index.2','pulley.bail.4','cable.seat','spring.lock','tensioner.gate','adjuster.draw']){
    const m=new Machine({remove:[id]})
    assert.throws(()=>m.run(),/interrupted/)
    assert.equal(m.failure.part,id)
    assert.equal(m.done,false)
  }
})

test('the installed I, J and neutral returns remain clear at maximum press travel',()=>{
  const {engine,m}=fixture()
  const stats={contacts:0,poses:0,dogs:0,wheels:0}
  for(const driver of ['I','J',null]){
    setStroke(m,'0','9'.repeat(16),false,'P',8)
    if(driver==='J')m.axes.J.digits=m.axes.I.digits.slice()
    m.sequence=[driver?{...m.stroke,driver}:{kind:'count',axis:'Q',direction:1,
      counts:Array.from({length:17},(_,i)=>Number(i===8))}].values()
    m.next()
    m.advance(4)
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
