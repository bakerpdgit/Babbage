import {test} from 'node:test'
import assert from 'node:assert/strict'
import {SteamDrive,enginePose} from '../core/steam.js'
import {Machine} from '../core/machine.js'
import {fixture} from '../audit/transmission.js'
import {auditSteam,checkMounts} from '../audit/steam.js'

test('quartered cylinders develop leverage even when one reaches dead centre',()=>{
  for(let i=0;i<=3600;i++){
    const t=enginePose(i/10)
    assert.ok(t.leverage>15)
    for(const c of t.cylinders)assert.ok(c.length>=96-1e-8&&c.length<=128+1e-8)
  }
})

test('admission opens progressively and a separate blowdown leaves the shaft locked',()=>{
  const m=new Machine()
  m.drive(.1,1,true)
  assert.ok(m.steam.valve>0&&m.steam.valve<1)
  assert.ok(m.position>0&&m.position<36)
  m.drive(1,1,true)
  const here=m.position
  const before=structuredClone(m.axes)
  let peak=0,opened=false
  for(let i=0;i<100;i++){
    m.drive(.05,1,false)
    assert.equal(m.steam.valve,0)
    peak=Math.max(peak,m.steam.pressure)
    opened ||= m.steam.lift===1
    assert.equal(m.position,here)
  }
  assert.ok(opened&&peak>=.9&&peak<1)
  assert.ok(m.steam.pressure<=.74&&!m.steam.active)
  assert.deepEqual(m.axes,before)
  m.drive(.1,1,true)
  assert.ok(m.position>here)
})

test('pulse stepping, continuous running and snapshot restoration use the same takeoff',()=>{
  const m=new Machine()
  m.drive(.2,1,true)
  m.drive(.1,1,false)
  const copy=new Machine().restore(m.snapshot())
  assert.deepEqual(copy.snapshot(),m.snapshot())
  for(const level of ['tooth','cycle','card']){
    m.step(level)
    assert.equal(m.steam.valve,0)
    const other=new Machine().advance(m.position)
    assert.deepEqual(other.axes,m.axes)
    assert.equal(other.phi,m.phi)
  }
  assert.equal(new Machine({mode:'carry'}).steam,null)
})

test('loss of pressure or a broken steam drive arrests input before any wheel turns',()=>{
  for(const name of ['regulator','manifold','rearRod','frontRod','crank','bearings','flywheel','shaft','cones','spindle','indexer']){
    const m=new Machine({remove:['steam.'+name]})
    assert.throws(()=>m.run(),/Steam transmission interrupted/)
    assert.equal(m.position,0)
    assert.equal(m.steam.valve,0)
  }
  const drive=new SteamDrive()
  assert.equal(drive.transmit(0,360,false),0)
  drive.pressure=0
  assert.throws(()=>drive.transmit(0,360,true),/No driving effort/)
})

test('rendered drive clears its bed and displaced parts fail the support check',()=>{
  const report=auditSteam(5)
  assert.equal(report.minBedGap,6)
  assert.ok(report.minEndGap>=4.999)
  const {engine}=fixture()
  const root=engine.steam.root
  root.getObjectByName('Steam throttle').position.y+=100
  assert.throws(()=>checkMounts(root),/Disconnected from foundation/)
})
