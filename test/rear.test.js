import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine} from '../core/machine.js'
import {catchFrame} from '../core/limits.js'
import {readFrame,readStop,reading,readPhases} from '../core/finish.js'
import {rearLift} from '../core/rear.js'
import {fixture} from '../audit/transmission.js'
import {inspectRear,inspectCrossbars,supports} from '../audit/rear.js'

function stopped(limitTrial='carry',remove=[]){
  const m=new Machine({limitTrial,remove})
  assert.throws(()=>m.run(),{kind:'limit'})
  return m
}
const state=m=>catchFrame(m.stroke,m.phi,m.view)
test('manual barring clears both dogs before the pin lifts, with no new calculation',()=>{
  for(const trial of ['carry','product','quotient']){
    const m=stopped(trial)
    const axes=structuredClone(m.axes),cycle=m.cycle
    assert.equal(state(m).pin,0)
    m.rearm(330-m.phi)
    assert.ok(state(m).keeper>0&&state(m).keeper<2)
    assert.equal(state(m).lift,2)
    assert.equal(state(m).cutoff,2)
    m.rearm(30)
    assert.equal(m.phi,360)
    assert.equal(state(m).keeper,0)
    assert.equal(state(m).ram,0)
    assert.equal(state(m).lift,0)
    assert.equal(state(m).cutoff,2)
    assert.equal(m.steam.update(1,true),0)
    assert.throws(()=>m.steam.transmit(360,1,true),/Trip valve shut/)
    m.rearm(10)
    assert.equal(state(m).pin,.8)
    assert.equal(state(m).cutoff,2)
    m.rearm(5)
    assert.equal(state(m).cutoff,1)
    m.rearm(15)
    assert.equal(state(m).cutoff,0)
    assert.equal(state(m).pin,.2)
    assert.equal(m.steam.tripped,false)
    assert.equal(m.stroke.safety.armed,false)
    assert.equal(m.stroke.safety.locked,false)
    assert.equal(m.steam.valve,0)
    assert.equal(m.cycle,cycle)
    assert.deepEqual(m.axes,axes)
    assert.equal(state(m).keeper,0)
    assert.equal(m.trace.length,0)
    assert.throws(()=>m.advance(1),/overflow/i)
    assert.throws(()=>m.rearm(1),/Isolate/)
  }
})

test('recovery is repeatable from the seated trip through the last spring stroke',()=>{
  const m=stopped('product')
  for(const travel of [0,17.5,27.5,12.4,17.6]){
    m.rearm(travel)
    const copy=new Machine().restore(m.snapshot())
    assert.deepEqual(copy.snapshot(),m.snapshot())
    assert.deepEqual(state(copy),state(m))
    assert.equal(copy.failure.kind,'limit')
  }
  assert.equal(m.steam.tripped,false)
})

test('a missing service part or an open regulator keeps a failed drive isolated',()=>{
  assert.throws(()=>new Machine().rearm(2),/Isolate/)
  const m=stopped()
  assert.throws(()=>m.rearm(-1),RangeError)
  m.steam.valve=.5
  assert.throws(()=>m.rearm(1),/Isolate/)
  m.steam.close()
  // Without the rim there is nothing to bar the crank with. Without its
  // spring the valve stays shut.
  m.steam.remove=['train.rim']
  m.rearm(75)
  assert.equal(m.phi,315)
  m.steam.remove=['train.valveSpring']
  assert.throws(()=>m.rearm(75),/Valve failed to return/)
  assert.equal(m.steam.tripped,true)
})

test('rear lifts feed independent spring plungers and the slides remain locked after withdrawal',()=>{
  const {axes}=new Machine()
  axes.J.sign=-1
  axes.A.digits[4]=9
  for(const which of ['signs','P','Q','zero']){
    const p=reading(axes,which,[],'*')
    const ratio=(which==='zero'?13:2.5)/1.5
    for(const phi of [30,48.25,75,90,112.48,147]){
      const f=readFrame(p,phi)
      assert.ok(Math.abs(f.travel-ratio*rearLift('approach',phi))<1e-10)
    }
    for(const phi of readPhases){
      readStop(p,phi,axes)
      const f=readFrame(p,phi)
      if(phi===180&&which==='zero'){
        assert.equal(f.tips[4],13)
        assert.equal(f.tips[3],12.35)
      }
      if(phi===270){
        assert.deepEqual(f.slides,p.held)
        assert.equal(f.lock,1)
        assert.ok(f.tips.every(x=>x===0))
      }
      if(phi===360&&which!=='signs')assert.ok(f.slides.every(x=>x===0))
    }
  }
})

test('removing either takeoff, a rear disc or its finger, a brake or any probe spring stops sensing',()=>{
  const {axes}=new Machine()
  for(const [which,parts] of [
    ['signs',['train.shaft','heads.shaft','rear.shaft','rear.flex','rear.journals']],
    ['P',['rear.lift.P','rear.brake.P']]
  ])for(const part of parts){
    const p=reading(axes,which,[part],'*')
    assert.throws(()=>{for(const phi of readPhases)readStop(p,phi,axes)},e=>/^(probe|finish\.probe|heads\.shaft)/.test(e.part),part)
  }
  // A slide which nothing pushes stays at home and so reports no figure.
  axes.Q.digits[0]=axes.P.digits[12]=5
  for(const [which,part] of [['P','rear.pawl.P'],['Q','rear.spring.Q.0']]){
    const read=remove=>{const p=reading(axes,which,remove,'*');for(const phi of readPhases)readStop(p,phi,axes);return p}
    assert.equal(read([]).raise,true);assert.equal(read([part]).raise,false,part)
  }
  const slides=k=>{const p=reading(axes,'zero',k===undefined?[]:['rear.spring.A.'+k],'*');for(const phi of readPhases)readStop(p,phi,axes);return p.held}
  for(let k=0;k<16;k++)assert.deepEqual(slides(k),slides().map((v,i)=>i===k?0:v))
  // Without its disc, finger or plunger a probe simply does not make the move.
  for(const [which,part,reason] of [['signs','cam.I.approach',/Clamp open/],['signs','finger.J.capture',/Clamp open/],
    ['P','plunger.P.erase',/Incomplete selector/],['Q','cam.Q.unclamp',/Probe sequence/],['zero','spring.A.capture',/Probe sequence/]]){
    const p=reading(axes,which,['spacers.'+part],'*')
    assert.throws(()=>{for(const phi of readPhases)readStop(p,phi,axes)},reason,part)
  }
  const broken=new Machine({remove:['rear.flex']})
  assert.throws(()=>broken.run(),{part:'barrel.fences'})
  assert.equal(broken.trace.length,0)
})

test('the installed audit rejects a slipped shaft, a loose finger, the old pillar route and a missed trip',()=>{
  const {engine,m}=fixture()
  const part=id=>engine.rear.parts.get(id)
  const inspect=()=>inspectRear(engine,m)
  inspect()
  inspectCrossbars(engine)
  assert.deepEqual(supports(engine),[])
  part('Rear pillar -225').position.x=-119
  assert.throws(()=>inspectCrossbars(engine),/Crossbar sweep/)
  part('Rear pillar -225').position.x=-225
  for(const [id,key,axis,d] of [['Rear shaft','rotation','y',.25],
    ['Zero 13 nose','position','x',-.1],['Release rod','position','x',.3]]){
    const o=part(id)
    o[key][axis]+=d
    assert.throws(inspect,id)
    o[key][axis]-=d
  }
  const trip=stopped()
  trip.rearm(45)
  engine.update(trip,true,'engine')
  inspectRear(engine,trip)
  part('Trip pin').position.z+=.2
  assert.throws(()=>inspectRear(engine,trip),/pin|Pin/)
})
