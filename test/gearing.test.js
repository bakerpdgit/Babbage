import {test} from 'node:test'
import assert from 'node:assert/strict'
import {drivers,winding,differential} from '../core/gearing.js'
import {barrelFrame,barrelTurn,readComb,studs,position} from '../core/barrel.js'
import {parts as register} from '../core/parts.js'
import {latchGate} from '../core/decoder-power.js'
import {Machine} from '../core/machine.js'
import {inspectDrive} from '../audit/barrel-drive.js'
import {installedBarrel} from '../audit/barrel.js'
import {sweepCuts,toothSweep} from '../audit/teeth.js'
import {fixture} from '../audit/transmission.js'

const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-9,a+' vs '+b)
const entry=k=>barrelTurn(readComb(0,studs[0]),[0,1,2,3].map(j=>k===j?2.8:0),true)
function decision(){
  const p=barrelTurn(readComb(19,studs[19]),[0,0,0,2.8],false)
  latchGate(p,2,270,{source:'order',travel:6,stroke:2.25})
  return p
}

function home(){
  const p=barrelTurn(readComb(26,studs[26]),[0,0,0,2.8],false)
  latchGate(p,1,270)
  return p
}

test('compound winders reverse at each mesh and the pinion counts determine payout',()=>{
  for(const [i,gain] of [10,16,8,24,48].entries()){
    const {turns,travel}=winding(drivers[i],.25)
    close(travel,gain/4)
    for(let k=1;k<4;k++)assert.ok(turns[k]*turns[k-1]<0)
    const broken=[...drivers[i]]
    broken[1]--
    assert.notEqual(winding(broken,.25).travel,travel)
  }
})

test('both differential cages close their rolling constraints for either sense of motion',()=>{
  for(const bank of [0,1])for(const a of [0,1,6,18.75,36])for(const b of [0,1,6,18.75,36]){
    const g=differential(a,b,6,bank)
    for(const [i,{carrier,suns,planets,travel}] of g.stages.entries()){
      close(travel,(a-(i?b:6))*(bank?1:3/8))
      close(planets[0]+planets[1],2*carrier)
      for(let j=0;j<2;j++)close(32*(suns[j]-carrier),-16*(planets[j]-carrier))
    }
  }
})

test('key graduation follows the installed key even if the plan retains an old lane',()=>{
  for(let k=0;k<4;k++){
    const p=entry(k)
    const d=barrelFrame(p,120).drive
    close(d.target,200+1.25*(k+1))
    close(d.pickup,.46875*(k+1))
    p.keys[k]=1.4
    assert.throws(()=>barrelFrame(p,120),/Unseated key/)
    p.keys[k]=2.8
    p.keys[(k+1)%4]=2.8
    assert.throws(()=>barrelFrame(p,120),/Unseated key/)
  }
})

test('the bail cannot push a rod while the distributor is moving or releasing',()=>{
  const p=decision()
  for(const phi of [270,270.75,271.5,272.25,273,352,352.75,353.5,354.25,355]){
    assert.deepEqual(barrelFrame(p,phi).drive.dogs,[0,0,0,0])
  }
  assert.deepEqual(barrelFrame(p,274).drive.dogs,[0,0,2,0])
  p.pilot.travel=4
  assert.throws(()=>barrelFrame(p,270.25),/between outlets/)
  p.pilot=null
  assert.throws(()=>barrelFrame(p,270.375),/branch stop/)
})

test('broken pilot, gear or key links arrest the active path',()=>{
  for(const [p,parts] of [[entry(3),['entryPin.3','pilot.entry','reel.origin','rack.tray','spur0.clamp',
    'spur1.lift','spur2.ordinary','shoe.carrier']],
    [decision(),['distributor','pilot.order','spur2.conditional','reel.zero','reel.selected','shoe.sun1',
      'shoe.planet0','shoe.change1']],
    // The scale has as many slots on one side as the longest call home needs.
    [home(),['datum.planet1','datum.sun0','datum.carrier','datum.change1','datumLine']]]){
    for(const part of parts){
      p.remove=['barrel.'+part]
      const run=()=>{for(let phi=0;phi<360;phi+=.25)barrelFrame(p,phi);return barrelFrame(p,360)}
      let f
      try{f=run()}catch(e){assert.ok(/^barrel\./.test(e.part)&&!register.has(e.part),part+' '+e.part);continue}
      assert.notEqual(f.position,position(p.to),part)
    }
  }
  const m=new Machine()
  while(!m.stroke.barrel?.late)m.step('cycle')
  m.advance(270)
  const p=m.stroke.barrel
  p.remove=['barrel.pilot.'+p.pilot.source]
  assert.throws(()=>m.step('cycle'),e=>e.part==='barrel.disc yoke')
  assert.equal(m.barrel.address,p.word.address)
})

test('the installed drive detects shifted journals, mistimed teeth and detached rods',()=>{
  const {engine}=fixture(),v=engine.barrelDrive,setup=installedBarrel(engine).drive
  const p=decision(),f=barrelFrame(p,300)
  engine.readers.barrel.update(f,p.keys)
  v.update(f)
  const inspect=()=>inspectDrive(engine,f,setup)
  inspect()
  assert.equal(setup.gearing.pairs.length,29)
  const sweeps=sweepCuts(v,setup.gearing)
  assert.equal(sweeps.length,9)
  assert.ok(sweeps.every(t=>t.clearance>.0019))
  // Turn one blank by half a tooth to put the tips directly opposite.
  const {a,b,B}=setup.gearing.pairs[0]
  assert.throws(()=>toothSweep(a,b,Math.PI/B.n),/tooth interference/)
  for(const [name,axis,attr='position'] of [
    ['Pinion lift.0','z','rotation'],['Rack tray','z'],['Driver clamp.1','z','rotation'],
    ['Arbor tray.1','y'],['Winding gear 0.1','z','rotation'],['Planet datum.1','z','rotation'],
    ['Sun shoe.1','y'],['Clutch datum.1','z'],['Payout shoe','z','rotation'],
    ['Carrier arm shoe.1','z','rotation'],['Entry pin 3','z'],['Key pickup 2','z'],
    ['Pilot order','z'],['Pilot fence','z'],['Distributor toe','y'],['Outlet cap 2','y']
  ]){
    const o=v.parts.get(name)[attr]
    o[axis]+=.05
    assert.throws(inspect,Error,name)
    o[axis]-=.05
  }
  inspect()
})
