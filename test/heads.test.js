import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine} from '../core/machine.js'
import {cuts,throwAt,lifts,profile,baseRadius,drumRadius,scanDrive} from '../core/heads.js'
import {comparison,balance,senseStop,comb} from '../core/comparator.js'
import {detectorPlan,testCounter,counterFrame,testStops,detector} from '../core/counter.js'
import {fixture} from '../audit/transmission.js'
import {setComparison} from '../audit/comparator.js'
import {inspectHeads,supports,inspectMarkerSweeps,inspectGuideSweeps,clashes} from '../audit/heads.js'

test('cam lift follows each cut including fractional crank angles and a seated dwell',()=>{
  for(const [id,[a,b,c,d]] of Object.entries(cuts)){
    for(let i=0;i<=720;i++){
      const travel=throwAt(id,i/2)
      assert.ok(Math.abs(travel+baseRadius-profile(id,i))<1e-10)
      if(i>=2*b&&i<=2*c)assert.ok(Math.abs(travel-lifts(id))<1e-10)
      if(i<=2*a||i>=2*d)assert.ok(travel<1e-10)
      if(i<720){
        const dx=throwAt(id,(i+.5)/2)
        assert.ok(dx>=0&&dx<=lifts(id)+1e-10)
      }
    }
  }
})

test('drums pay out at crank speed, stop separately and preserve the next scan start',()=>{
  const m=new Machine(),p=comparison(m.axes,'P',31,16)
  const at=phi=>balance(p,phi)
  // The clutch closes at 37 degrees, and the gear is 64:1.
  const moving=at(55).drive.drums[3]
  assert.ok(Math.abs(moving.rotation-(55-37)*64*Math.PI/180)<1e-10)
  assert.ok(Math.abs(moving.y-comb.home-moving.rotation*drumRadius)<1e-10)
  assert.equal(at(30).drive.drums[0].y,comb.home)
  assert.deepEqual(at(86).heights,p.target)
  for(const phi of [180,210,270,360])senseStop(p,phi,m.axes)
  const next=comparison(m.axes,'P',30,16,p.target)
  assert.deepEqual(at(360).heights,balance(next,0).heights)
  assert.deepEqual(balance(next,86).heights,next.target)
  next.target[1]+=.1
  assert.throws(()=>balance(next,86),/between detents/)
  p.last=true
  assert.equal(at(270).clamp,1)
  assert.deepEqual(at(318).heights,p.prior)
})

test('a pawl holds the reading across an intervening turn and drops before rewinding',()=>{
  for(const [axis,row,digit,divisor] of [['Q',16,8],['J',15,9],['J',12,0],['J',14,2,true]]){
    const p=detectorPlan(axis,row,digit,divisor)
    for(const phi of testStops)testCounter(p,phi,digit)
    const sense=counterFrame(p,360,'sense')
    if(!p.ready){
      assert.equal(sense.clamp,0)
      assert.equal(sense.y,detector.home)
      assert.deepEqual(sense.slides,[0,0])
      continue
    }
    assert.equal(sense.clamp,1)
    assert.deepEqual(sense.travel,[0,0])
    for(const phi of [0,90,180,270,360]){
      const held=counterFrame(p,phi,'add')
      assert.deepEqual(held.slides,sense.slides)
      assert.equal(held.y,sense.y)
      assert.equal(held.clamp,1)
    }
    const count=phi=>counterFrame(p,phi,'count')
    assert.equal(count(210).clamp,1)
    assert.equal(count(225).clamp,0)
    assert.deepEqual(count(240).slides,[0,0])
    assert.equal(count(244).y,sense.y)
    assert.equal(count(326).y,detector.home)
  }
})

test('loss of common drive, a row dog or a release linkage stops the affected train',()=>{
  const m=new Machine(),p=comparison(m.axes,'I',15,0)
  p.exit=1
  // A head without its cord or drum, or without the fork of them all, stays below.
  for(const part of ['drum.scan0','cord.scan0','scan']){
    p.remove=['heads.'+part]
    assert.throws(()=>senseStop(p,180,m.axes),/Unseated row dog/,part)
  }
  const frame=(phi,...ids)=>scanDrive({...p,remove:ids.map(k=>'heads.'+k)},phi,comb.home)
  for(const [part,side] of [['bail.left','left'],['bail.right','right']]){
    assert.equal(frame(165)[side],3)
    assert.equal(frame(165,part)[side],0)
  }
  assert.equal(frame(300).left,0);assert.throws(()=>frame(300,'centering'),/engaged plunger/)
  assert.equal(frame(200).clamp,1);assert.equal(frame(200,'brake').clamp,0)
  assert.equal(frame(260).pin,1);assert.equal(frame(260,'pin').pin,0)
  for(const [part,why] of [['carrier.J',/Unseated row dog/],['rod.J.1',null],['pawl.J',null]]){
    const q=detectorPlan('J',15,0,true,['heads.'+part])
    if(why)assert.throws(()=>testCounter(q,150,0),why,part)
    else assert.notDeepEqual(counterFrame(q,200,'sense').drive,counterFrame({...q,remove:[]},200,'sense').drive,part)
  }
  const broken=new Machine({remove:['heads.shaft']})
  assert.throws(()=>broken.run(),{part:'barrel.fences'})
  assert.equal(broken.steam.valve,0)
})

test('installed drive catches shaft phase errors, lost contact, loose parts and fouling',()=>{
  const {engine,m}=fixture()
  setComparison(m,'P',16,31,0,9)
  m.advance(195)
  engine.update(m,true,'engine')
  const inspect=()=>inspectHeads(engine,m)
  assert.deepEqual(supports(engine),[])
  inspect()
  for(const [id,key,axis,d] of [['Pin lug','position','y',-.1],['Bank 1 drum','rotation','z',.3],['J tape 1','position','x',1],
    ['Q sleeve','rotation','y',.4],['Web -26','position','x',2]]){
    const o=engine.heads.parts.get(id)
    o[key][axis]+=d
    assert.throws(inspect,id)
    o[key][axis]-=d
  }
  inspect()
  engine.heads.parts.get('Bank 2 mark').position.z+=8
  assert.ok(supports(engine).includes('Bank 2 mark'))
})

test('the complete drum witness orbits clear the frame between samples',()=>{
  const {engine}=fixture()
  inspectMarkerSweeps(engine)
  // Return the J marker to its original cheek. At rest there is no
  // overlap, but part of the orbit enters the steel frame by 0.05 mm.
  engine.heads.parts.get('J mark').position.z-=1.12
  assert.deepEqual(clashes(engine),[])
  assert.throws(()=>inspectMarkerSweeps(engine),/Witness sweep J mark.*-0.0500/)
})

test('a fixed obstacle partway up the J lift fouls the guide sweep',()=>{
  const {engine}=fixture()
  inspectGuideSweeps(engine)
  const obstacle=engine.heads.parts.get('Post -391')
  obstacle.scale.set(1,1,1)
  obstacle.position.set(-347,156,62.8)
  assert.throws(()=>inspectGuideSweeps(engine),/Lift sweep J/)
})

test('reader hardware clears other Note G strokes and all three steam cutoffs',()=>{
  const {engine}=fixture()
  const m=new Machine(),seen=new Set()
  const inspect=machine=>{
    engine.update(machine,true,'engine')
    inspectHeads(engine,machine)
  }
  // Sample the first occurrence of each stroke, distinguishing transfer
  // destinations and each register's reset mechanism.
  while(!m.done){
    const s=m.stroke
    const key=s.kind+(['clear','read'].includes(s.kind)?s.axis:'')
    if(!seen.has(key)){
      seen.add(key)
      for(const phi of [0,30,90,150,180,210,255,270,315,345]){
        m.advance(phi-m.phi)
        inspect(m)
      }
    }
    m.step('cycle')
  }
  assert.ok(seen.size>=35)
  for(const limitTrial of ['carry','product','quotient']){
    const trial=new Machine({limitTrial})
    assert.throws(()=>trial.run(),{kind:'limit'})
    assert.equal(trial.steam.tripped,true)
    inspect(trial)
  }
})
