import {test} from 'node:test'
import assert from 'node:assert/strict'
import {profiles,follow} from '../core/decoder-power.js'
import {review} from '../audit/feasibility.js'
import {selectorCuts,clutchFrame} from '../core/actuator.js'
import {barrelFrame,barrelTurn,readComb,studs} from '../core/barrel.js'
import {fixture} from '../audit/transmission.js'
import {installedBarrel} from '../audit/barrel.js'
import {pilots} from '../core/decision.js'
import {parts} from '../core/parts.js'
import {inspectDrive,verifyDrivePairs} from '../audit/barrel-drive.js'

const entry=()=>barrelTurn(readComb(0,studs[0]),[0,0,0,2.8],true)
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b)
test('feasibility screen separates free reversal loss from speed-dependent acceleration',()=>{
  const a=review(),b=review(3)
  assert.throws(()=>review(0),RangeError)
  assert.deepEqual(a.winders,b.winders)
  close(a.winders[1].lost,.18)
  close(a.winders[4].lost,.54)
  close(a.slides[0].lost,.02925)
  // Even opposed errors on both slides leave each tip inside its slot.
  assert.ok(a.slides.every(s=>s.captureMargin>.008))
  for(const [i,bank] of a.approaches.entries()){
    assert.equal(bank.results.length,29)
    // Without the cushion each of these would be an instant stop.
    assert.ok(bank.hardest.stopMS2>1&&bank.hardest.stopMS2<12)
    close(b.approaches[i].hardest.stopMS2/bank.hardest.stopMS2,9)
    close(b.approaches[i].fastest.mmSec,3*bank.fastest.mmSec)
    assert.ok(bank.fastest.mmSec>50)
    // Compare the analytic chord derivative with the actual winding
    // output just before each pin arrests the gauge.
    const sample=phi=>follow(profiles[3+i],-phi*Math.PI/180)
    for(const {degrees,mm,mmSec} of bank.results){
      close(sample(degrees),mm)
      const incoming=(mm-sample(degrees-.00001))*6/.00001
      assert.ok(Math.abs(incoming-mmSec)<.001)
    }
  }
  const fence=a.strokes.find(s=>s.name==='late fence')
  close(fence.peakMS2,.864)
  close(a.previous.lateFence.peakMS2/fence.peakMS2,144)
  for(const [i,s] of a.strokes.entries()){
    close(b.strokes[i].peakMmSec,3*s.peakMmSec)
    close(b.strokes[i].peakMS2,9*s.peakMS2)
  }
  for(const id of ['fork.late','comb.late','lock1'])assert.ok(a.pressureDegrees[id]<30,id)
})

test('only full travel can pick up a pitch wheel and opposed pulls arrest the drive',()=>{
  for(const [rails,seat] of [[[0,0],-1],[[0,3.999],-1],[[4,0],0],[[0,4],1]])
    assert.equal(clutchFrame(rails,20).seat,seat)
  assert.throws(()=>clutchFrame([1,1],1),/Opposed/)
  assert.throws(()=>clutchFrame([0,4.1],1),/overtravel/)
})

test('a damaged fence cam or displaced pilot prevents tappet engagement',()=>{
  const p=entry(),cut=selectorCuts[0].cut,i=7*16,old=cut[i]
  const read=()=>barrelFrame(p,7).drive.valve
  close(read().power.lift,1)
  try{
    cut[i]-=.05
    assert.throws(read,/before fence seat/)
  }finally{cut[i]=old}
  p.pilot.stroke=1.5
  assert.throws(read,/before selection/)
  delete p.pilot.stroke
  assert.throws(read,/pilot stroke/)
})

test('a break at either end of the power train stops the selector',()=>{
  const p=entry()
  for(const id of ['press0.cam','tap0.knife','press0.spacer','press.crosshead','tap.cable','tap.return',
    'hinge','tappet','fenceSpring','clutchBeam','clutchYoke','bankPull.0','forkRing.3',
    'outletReturn.1','socket.entry','rocker.entry','slider.entry','bias.ordinary']){
    p.remove=['barrel.'+id]
    assert.throws(()=>{for(let phi=0;phi<=360;phi+=.25)barrelFrame(p,phi)},e=>/^barrel\./.test(e.part)&&!parts.has(e.part),id)
  }
})

test('measure the installed cam, pins, springs, thrust cheeks and fork independently',()=>{
  const {engine}=fixture(),v=engine.barrelDrive,setup=installedBarrel(engine).drive
  const p=entry(),f=barrelFrame(p,7)
  engine.readers.barrel.update(f,p.keys)
  v.update(f)
  for(const {bank,slot:jaw} of review().slides){
    const part=n=>v.parts.get(n)
    const left=part('Scale '+bank+' 1 -1'),right=part('Scale '+bank+' 1 0')
    close(right.position.x-left.position.x-(left.scale.x+right.scale.x)/2,jaw)
  }
  const check=()=>inspectDrive(engine,f,setup)
  check()
  for(const [name,k,attr='position'] of [
    ['Pilot cam press0','x','rotation'],['Knife guide tap1','x'],['Pilot gate tap0','z'],['Actuator spring press','y'],
    ['Amplifier in entry','y'],['Heel pin entry','z'],['Ratio pin entry','y'],['Bail follower','y'],
    ['Rod spring 3','y'],['Bias strand ordinary','z'],['Clutch input','z'],['Fork ring datum.1','z'],
    ['Clutch flange shoe.0 1','z']
  ]){
    const t=v.parts.get(name)[attr]
    t[k]+=.05
    assert.throws(check,Error,name)
    t[k]-=.05
  }
  check()
})

test('the broad phase includes every close pair with each pilot at full service travel',()=>{
  const {engine}=fixture(),v=engine.barrelDrive,setup=installedBarrel(engine).drive
  const p=entry()
  for(const source of pilots){
    p.pilot.source=source
    for(const phi of [2.5,5,5.75,7,120]){
      const f=barrelFrame(p,phi)
      engine.readers.barrel.update(f,p.keys)
      v.update(f)
      inspectDrive(engine,f,setup)
      assert.ok(verifyDrivePairs(v,setup)>0)
    }
  }
})
