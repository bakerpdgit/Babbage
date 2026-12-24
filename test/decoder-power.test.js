import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine} from '../core/machine.js'
import {parts} from '../core/parts.js'
import {barrelTurn,barrelFrame,studs,readComb,position} from '../core/barrel.js'
import {profiles,baseCircle,follow,latchGate,transmission} from '../core/decoder-power.js'
import {crankAngle} from '../core/steam.js'
import {fixture} from '../audit/transmission.js'
import {installedBarrel} from '../audit/barrel.js'
import {inspectDrive} from '../audit/barrel-drive.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' vs '+b)
function turn(id=0,field=1){
  const plan=barrelTurn(readComb(id,studs[id]),[0,0,0,2.8],id===0)
  if(plan.late)latchGate(plan,field,270)
  return plan
}

test('every decoder cam follows the rotating cut and neutral keeps the three receivers parked',()=>{
  for(let k=0;k<=5760;k++){
    const phi=k/16
    const f=barrelFrame(null,phi)
    for(const c of profiles)near(follow(c,crankAngle(phi)),(c.cut[k]-baseCircle)*c.gain)
    assert.deepEqual([f.register.back,f.register.depth,f.register.open],[0,2,0])
    assert.equal(f.drive.drive,0)
  }
})

test('a changed cam profile changes actual tray travel and stops an incomplete scan',()=>{
  const p=turn()
  const tray=profiles[0],k=2*16,old=tray.cut[k]
  try{
    tray.cut[k]=baseCircle+.1
    near(barrelFrame(p,2).register.back,1)
  }finally{tray.cut[k]=old}
  const clamp=profiles[1],index=358*16,saved=clamp.cut[index]
  try{
    clamp.cut[index]=baseCircle
    assert.throws(()=>barrelFrame(p,358),/closed clamp/)
  }finally{clamp.cut[index]=saved}
  const d=barrelFrame(p,13).drive
  assert.throws(()=>transmission(p,13,{...d.gear,back:4},0),/before selection/)
  // The locks follow their own cam, so take the shaft on to its flank.
  const {gear}=barrelFrame(p,14).drive
  assert.throws(()=>transmission(p,14,{...gear,early:35},0),/ahead of gauge/)
})

test('entry, hold, ordinary and alternate channels resolve signed motion through the wire lengths',()=>{
  const cases=[[0,3],[4,1],[15,0],[15,1],[19,2],[26,1],[26,2],[28,0],[28,2]]
  for(const [id,field] of cases){
    const p=turn(id,field),phi=p.late?300:120,d=barrelFrame(p,phi).drive
    assert.equal(d.dogs.filter(v=>v===2).length,1)
    assert.equal(d.dogs[field],2)
    near(d.target,200+position(p.to)*1.25)
    near(d.pickup,(position(p.to)-position(id))*(p.late?1.25:.46875))
    near(d.datum,-position(id)*(p.late?1.25:.46875))
    near(d.radius,d.pickup)
    near(d.reference,200)
    if(p.late){
      const waiting=barrelFrame(p,269).drive
      assert.equal(waiting.field,-1)
      assert.equal(waiting.engage,0)
    }
  }
  const p=turn(26,1)
  p.gate=2
  assert.throws(()=>barrelFrame(p,300),/successor stop/)
  assert.throws(()=>latchGate(p,3,270),/Invalid branch gate/)
})

test('missing decoder power, gauge or signal stops the affected stroke before arithmetic',()=>{
  const m=new Machine()
  while(!m.stroke.barrel)m.step('cycle')
  const checkpoint=m.snapshot()
  const links=['trayLink','clampLink','bailLink','gate','shoeLine','differential','pitchSleeve',
    'gauge.3','gaugeBuffer.3','signal.3','reference','search','gaugeReturn','selectedLine']
  for(const c of profiles.slice(0,4))for(const n of ['profile','stylus','winder','line'])links.push(n+'.'+c.id)
  for(const link of links){
    m.restore(checkpoint)
    const original=structuredClone(m.axes.A),part='barrel.'+link
    m.stroke.barrel.remove=[part]
    // The register drive stands somewhere else, but nothing asks for the part.
    assert.throws(()=>m.step('cycle'),e=>/^barrel\./.test(e.part)&&!parts.has(e.part),link)
    assert.deepEqual(m.axes.A,original)
  }
  const p=turn(26,2)
  p.remove=['barrel.signal.2']
  assert.throws(()=>barrelFrame(p,300),/beyond the walking beam/)
  for(const link of ['profile.conditional','line.conditional']){
    p.remove=['barrel.'+link]
    // The scale stays at home, so the lever stays level and the drum still.
    assert.equal(barrelFrame(p,300).drive.radius,0)
    assert.equal(barrelFrame(p,360).position,position(26))
  }
})

test('installed audit rejects displaced drive contacts and broken remote transmission',()=>{
  const {engine}=fixture(),v=engine.barrelDrive,setup=installedBarrel(engine).drive
  const p=turn(19,2),f=barrelFrame(p,300)
  engine.readers.barrel.update(f,p.keys)
  v.update(f)
  const check=()=>inspectDrive(engine,f,setup)
  check()
  for(const [n,k,attr='position'] of [
    ['Extension axle','y','rotation'],['Timing lift','x','rotation'],['Stylus clamp','z'],
    ['Winder tray','x','rotation'],['Winder lift','y','rotation'],['Tray core','z'],['Clamp shoe','x'],['Bail seat','y'],
    ['Address 2.18','z'],['Gauge 0','y'],['Signal rail 2','x'],['Branch finger 2','x'],
    ['Search crossbar','z'],['Reference stop','z'],['Input wire selected','z'],
    ['Reel selected','z','rotation'],['Reel zero','y','rotation'],['Output wire 0','x'],['Output wire 1','x']
  ]){
    const o=v.parts.get(n)[attr]
    o[k]+=.1
    assert.throws(check,Error,n)
    o[k]-=.1
  }
})
