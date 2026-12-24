import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine} from '../core/machine.js'
import {barrelFrame,barrelTurn,readComb,studs,instructions,position} from '../core/barrel.js'
import {lanes} from '../core/decoder.js'
import {selectorCuts} from '../core/actuator.js'
import {slideLoss} from '../core/gearing.js'
import {registerSlides,enter,flanks,slot} from '../core/pitch-lock.js'
import {arrest,buffer,park,searchStroke,nose,latchGate} from '../core/decoder-power.js'
import {ratioFixture} from '../audit/ratio-fixture.js'
import {fixture} from '../audit/transmission.js'
import {installedBarrel} from '../audit/barrel.js'
import {inspectDrive,verifyDrivePairs} from '../audit/barrel-drive.js'

const near=(a,b,id)=>assert.ok(Math.abs(a-b)<1e-9,(id??'')+' '+a+' vs '+b)
const sides=[[-1,1],[1,-1],[1,1],[-1,-1],[0,0]]

test('both scales register every address from every other with the slides out either way',()=>{
  for(const bank of [0,1])for(const a of lanes)for(const b of lanes)for(const slack of sides){
    const datum=-a.stops[bank],pickup=b.stops[bank]-a.stops[bank]
    const r=registerSlides({remove:[],slack},bank?300:100,bank,searchStroke,searchStroke,[datum,pickup],[.07,.07])
    assert.ok(r.datum===datum&&r.pickup===pickup,[bank,a.id,b.id,slack].join())
    assert.deepEqual(r.blades[bank],[.6,.6])
    assert.deepEqual(r.blades[1-bank],[0,0])
  }
})

test('a blade never crosses its slot walls and one resting on a tooth stays short',()=>{
  for(const error of [-.0714,-.03,0,.03,.0714]){
    let last=error
    for(let stroke=0;stroke<=.7;stroke+=.005){
      const r=enter(stroke,error)
      const [left,right]=flanks(Math.max(0,r.travel-.1))
      if(r.travel>.1)assert.ok(r.error+slot/2-right>-1e-9&&slot/2-r.error-left>-1e-9)
      assert.ok(Math.abs(r.error-last)<.02,'smooth')
      last=r.error
    }
    assert.equal(last,0)
  }
  for(const error of [.0801,-.0801,.2])assert.deepEqual(enter(.7,error),{travel:.1,error})
  // Without its leaf a slide on the relieved side is not brought home.
  near(enter(.7,-.06,false).error,-.04)
  near(enter(.7,.06,false).error,0)
})

test('lost motion in either direction leaves every coded move exact',()=>{
  for(const slack of sides)for(const [id,[,next,other]] of instructions.entries())for(const [field,to] of [[0,id],[1,next],[2,other]]){
    if(to===undefined)continue
    // Home moves only on an entry stroke. An ordinary track has one successor.
    if(!lanes[id].bank&&field!==1)continue
    const p=barrelTurn(readComb(id,studs[id]),[0,0,0,2.8],id===0,[],slack)
    if(p.late)latchGate(p,field,270)
    const f=barrelFrame(p,360),bank=Number(p.late),end=id?to:4
    assert.equal(f.address,end)
    assert.equal(f.position,position(end))
    const d=barrelFrame(p,p.late?277.5:13).drive
    near(d.datum,-lanes[id].stops[bank]+slack[0]*slideLoss(bank))
  }
})

test('any broken link to a blade leaves the tongue in and the barrel still',()=>{
  const parts=k=>['cam','knife','spacer','crosshead','lever','line','rocker','driver','bail','blade.0','blade.1','spring.0','spring.1']
    .map(n=>'lock'+k+'.'+n).concat('proofBar.0','proofBar.1','proofBeam','tongueLine')
  for(const late of [false,true]){
    const stop=late?[279,279.25]:[68.5,68.75]
    const blocked=(edit,label)=>{
      const p=ratioFixture(late,5)
      edit(p)
      assert.equal(barrelFrame(p,stop[0]).drive.steps,0,label)
      assert.throws(()=>barrelFrame(p,stop[1]),e=>e.part==='barrel.disc yoke',label)
    }
    for(const id of parts(Number(late)))blocked(p=>p.remove=['barrel.'+id],id)
    // Worn gears: the play is wide enough for a blade to meet a tooth.
    for(const slack of [[3,0],[-3,0],[0,3],[0,-3]])blocked(p=>p.slack=slack,'worn '+slack)
    // A flat lock cam is an ordinary cut the solver has to read.
    const {cut}=selectorCuts.find(c=>c.id==='lock'+Number(late)),whole=cut.slice()
    try{cut.fill(24);blocked(()=>{},'flat cam')}finally{cut.set(whole)}
  }
})

test('a missing leaf or return spring is caught by the motion it leaves behind',()=>{
  for(const late of [false,true]){
    const k=Number(late),run=remove=>{
      const p=ratioFixture(late,5)
      p.remove=remove.map(id=>'barrel.lock'+k+'.'+id)
      for(let phi=0;phi<=360;phi+=.25)barrelFrame(p,phi)
    }
    run([])
    for(const leaf of ['leaf.0','leaf.1'])assert.throws(()=>run([leaf]),/Index against comb or detent/)
    assert.throws(()=>run(['return']),/Locks ahead of gauge stops/)
  }
})

test('each gauge slows evenly on its cushion and stops on the hard face',()=>{
  const step=.001
  for(let id=0;id<29;id++){
    const stop=nose(id),at=d=>arrest(park-d,stop)
    const contact=park-stop-buffer
    near(at(contact),stop+buffer)
    assert.equal(at(searchStroke),stop)
    let speed=1
    for(let d=contact;d<Math.min(searchStroke,contact+2*buffer)-step;d+=step){
      const v=(at(d)-at(d+step))/step
      assert.ok(v<=speed+1e-9&&speed-v<.003,'no sudden stop at '+id)
      speed=v
    }
    assert.ok(speed<.01)
  }
})

test('a programme with worn gears stops before the Store moves',()=>{
  const m=new Machine({slack:[0,4]}),axes=structuredClone(m.axes)
  assert.throws(()=>m.run(),e=>e.part==='barrel.disc yoke')
  // Without the tongue, or with its spring gone, the disc runs in and the drum overruns.
  for(const id of ['tongue','tongueSpring'])assert.throws(()=>new Machine({slack:[0,4],remove:['barrel.'+id]}).run(),e=>e.part==='barrel.drum')
  assert.equal(m.barrel.command,0)
  for(const id in axes)if(m.axes[id].digits.every(v=>v===0))assert.deepEqual(m.axes[id].digits,axes[id].digits)
})

test('installed audit catches each displaced blade, rocker, proof and nose part',()=>{
  const {engine}=fixture(),v=engine.barrelDrive,setup=installedBarrel(engine).drive
  const p=barrelTurn(readComb(26,studs[26]),[0,0,0,2.8],false)
  latchGate(p,1,270)
  const show=phi=>{
    const f=barrelFrame(p,phi)
    engine.readers.barrel.update(f,p.keys)
    v.update(f)
    return ()=>inspectDrive(engine,f,setup)
  }
  for(const phi of [276.5,277.625,277.75,278,300,345.25]){
    show(phi)()
    assert.ok(verifyDrivePairs(v,setup)>0)
  }
  const check=show(300)
  for(const [name,k,attr='position'] of [
    ['Pilot cam lock1','x','rotation'],['Actuator head lock1','y'],['Lock tee 1','y'],['Lock output 1','y'],['Lock core 1','y'],
    ['Lock ram 1','y'],['Rocker pin 1.0','y'],['Lock stem 1','y'],['Lock bail 1','y'],['Lock driver 1','y'],
    ['Lock 1 1','y'],['Lock 1 -1','x'],['Lock head 1 -1','y'],['Lock spring 1 1','y'],['Lock leaf 1 1','x'],['Lock foot 1','y'],
    ['Lock 0 1','y'],['Proof bar 1','y'],['Proof bar -1','y'],['Proof pin -1','y'],['Proof output','y'],['Tongue draw','y'],
    ['Lock tongue','y'],['Lock tongue','x'],['Tongue core','y'],['Tongue spring','y'],['Bridge','x'],
    ['Gauge 1','z'],['Gauge 1 nose','z'],['Gauge 1 cushion 0','z'],['Reference stop nose','z'],
    ['Step input fork','z'],['Step output comb','z'],['Step heel comb','z'],['Step cap fork','z']
  ]){
    const o=v.parts.get(name)[attr]
    o[k]+=.05
    assert.throws(check,Error,name)
    o[k]-=.05
  }
  check()
})

test('round parts and fixed frames are compared with every other mechanism',()=>{
  const {engine}=fixture(),part=n=>engine.barrelDrive.parts.get(n)
  installedBarrel(engine)
  // A ring without a depth once had no bounds, so it passed every check.
  const {journal}=part('Journal 108').userData,{depth}=journal
  delete journal.depth
  assert.throws(()=>installedBarrel(engine),/Unbounded part Journal 108/)
  journal.depth=depth
  for(const [name,k,by,other] of [['Gauge saddle','y',-8,'Steam pipe'],['Gauge leg rear','z',-6,'Plug']]){
    part(name).position[k]+=by
    assert.throws(()=>installedBarrel(engine),e=>e.message===name+' obstructed by '+other)
    part(name).position[k]-=by
  }
  installedBarrel(engine)
})
