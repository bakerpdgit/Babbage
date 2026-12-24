import {ratioFixture,extremes} from '../audit/ratio-fixture.js'
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine} from '../core/machine.js'
import {parts} from '../core/parts.js'
import {latchGate} from '../core/decoder-power.js'
import {pitchAngle,barrelFrame,barrelTurn,studs,readComb,position} from '../core/barrel.js'
import {barrelDrive,cams,throwAt,rollerRadius} from '../core/barrel-drive.js'
import {crankAngle} from '../core/steam.js'
import {fixture} from '../audit/transmission.js'
import {installedBarrel} from '../audit/barrel.js'
import {inspectDrive} from '../audit/barrel-drive.js'

function entry(){
  const m=new Machine()
  while(!m.stroke.barrel)m.step('cycle')
  return m
}
function near(a,b){assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b)}

test('all eight profiles follow the common crank in neutral without releasing a latch',()=>{
  for(let i=0;i<=720;i++){
    const phi=i/2,f=barrelFrame(null,phi)
    assert.equal(f.bolt,1)
    assert.equal(f.seat,1)
    assert.equal(f.position,0)
    assert.equal(f.drive.pressed,false)
    assert.equal(f.drive.angle,crankAngle(phi))
    cams.forEach((c,k)=>near(f.drive.lifts[k]+25,c.radii[i]))
  }
  // Quarter degree samples straddle the cut flank. Check that the
  // interpolated contact lies on the chord rather than its extension.
  const cam=cams[0],k=63
  const r=25+throwAt(cam,crankAngle((k+.25)/2))
  const a=Math.PI/360
  near(Math.sin(a)/r,Math.sin(.75*a)/cam.radii[k]+Math.sin(.25*a)/cam.radii[k+1])
})

test('the face drive never shifts the roller under power, including late reversals',()=>{
  for(const late of [false,true])for(const delta of [-1,0,1,...extremes(late)]){
    const plan=ratioFixture(late,delta)
    let last
    const start=late?282:72,end=late?318:168
    for(let phi=0;phi<=360;phi+=.25){
      const d=barrelDrive(plan,phi)
      if(phi<start)near(d.steps,0)
      if(phi>=end)near(d.steps,delta)
      if(phi>=start&&phi<=end){
        assert.equal(d.pressed,true)
        near(d.outputs.bolt,4)
        near(d.outputs.comb,5)
        if(phi>start){
          near(d.radius,last.radius)
          near((d.steps-last.steps)*pitchAngle*rollerRadius,d.radius*Math.PI/720)
        }
      }else assert.equal(d.pressed,false)
      last=d
    }
    near(last.radius,0)
  }
  // The short arm of the beam ends before the pickup could reach the disc.
  assert.throws(()=>barrelDrive(ratioFixture(true,-14),300),/beyond the walking beam/)
})

test('withdrawal, contact and release are reachable with cog stepping and deterministic replay',()=>{
  const m=entry(),start=m.position
  const phases=[]
  while(m.position-start<360){
    m.step('tooth')
    phases.push(m.position-start)
  }
  for(const a of [5,30,54,60,72,168,180,186,210,230,255,355,360])assert.ok(phases.includes(a))
  m.seek(start+95.75)
  const copy=new Machine().restore(m.snapshot())
  assert.deepEqual(m.view.barrel,copy.view.barrel)
  assert.ok(m.view.barrel.drive.pressed)
  m.step('card')
  copy.step('card')
  assert.deepEqual(m.trace,copy.trace)
})

test('loss of torque or any selected transmission link stops the engine before the Mill adds',()=>{
  const m=entry(),checkpoint=[...m.checkpoints.values()].at(-1)
  const missing=['train.shaft','heads.takeoff','heads.shaft','rear.flex','rear.journals','rear.shaft',
    ...['takeoff','journals','camshaft','plate','roller','spindle','crown','forkBox',
      ...['comb','bolt','clutch','fork'].flatMap(id=>['yoke.'+id,'cable.'+id,'receiver.'+id,
        ...['cam','knife','spring','gate'].map(part=>part+'.'+id+'.early')])].map(n=>'barrel.'+n)]
  for(const name of missing){
    m.reset(checkpoint)
    while(!m.stroke.barrel)m.step('cycle')
    const axes=structuredClone(m.axes.A)
    m.stroke.barrel.remove=[name]
    // Some other part is then out of its place, and no part is asked for by name.
    assert.throws(()=>m.step('cycle'),e=>/^barrel\./.test(e.part)&&!parts.has(e.part),name)
    assert.deepEqual(m.axes.A,axes)
    assert.equal(m.barrel.command,0)
  }
  const plan=barrelTurn(readComb(2,studs[2]),[0,2.8,0,0],false,['barrel.cam.clutch.late'])
  latchGate(plan,1,270)
  assert.equal(barrelFrame(plan,345).position,position(2))
})

test('the closed socket carries a one-flat command through the centre of the disc',()=>{
  const {engine}=fixture(),v=engine.barrelDrive
  const setup=installedBarrel(engine).drive
  const p=barrelTurn(readComb(0,studs[0]),[2.8,0,0,0],true)
  const f=barrelFrame(p,120)
  v.update(f)
  engine.readers.barrel.update(f,p.keys)
  const inspect=()=>inspectDrive(engine,f,setup)
  inspect()
  assert.ok(f.drive.radius>0&&f.drive.radius<1.5)
  near(f.position,position(1)/2)
  for(const [name,field,k] of [['Camshaft','rotation','y'],['Face plug','position','x'],
    ['Knife comb.early','position','z'],['Spacer bolt.early','position','y'],
    ['Tine 1','position','y'],['Follower clutch.early','position','z'],
    ['Core fork','position','y'],['Bolt heel','position','z'],['Drawbar comb','position','z'],
    ['Spindle','rotation','y'],['Roller','position','x'],['Plate','position','x']]){
    const v0=v.parts.get(name)[field]
    v0[k]+=.2
    assert.throws(inspect,Error,name)
    v0[k]-=.2
  }
})

test('the installed takeoff and every intervening guide must stay registered',()=>{
  const {engine}=fixture(),v=engine.barrelDrive
  for(const [o,k] of [[engine.rear.parts.get('Rear shaft'),'x'],
    [v.parts.get('Line bolt'),'z'],[v.parts.get('Takeoff'),'y'],[v.parts.get('Journal 108'),'y']]){
    o.position[k]+=.5
    assert.throws(()=>installedBarrel(engine),Error,o.name)
    o.position[k]-=.5
  }
  const points=v.parts.get('Spring comb.early').geometry.attributes.position
  points.setZ(140,0)
  assert.throws(()=>installedBarrel(engine),/Overlapping turns/)
})
