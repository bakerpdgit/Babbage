import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine} from '../core/machine.js'
import {columns} from '../core/program.js'
import {pitch,timing} from '../core/kinematics.js'
import {rackContact} from '../core/contact.js'
import {inspectTransmission,mill,store,pinionAngle,selectTransfer,stations,transferFrame} from '../core/transmission.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' differs from '+b)
const origin=Array.from({length:16},(_,i)=>(i+9)%10)
const sample=(route,phi,sign=-1)=>transferFrame({route,origin,sign},timing(phi,'read'))

test('headless setup rejects lost contact, excessive preload, short racks and obstructed guides',()=>{
  assert.throws(()=>new Machine({preload:0}).run(),/Lost flank contact/)
  assert.throws(()=>new Machine({preload:.01}).run(),/Tooth interference/)
  const port=stations[0]
  assert.throws(()=>inspectTransmission(undefined,[{...port,z:port.z+.5}]),/Tooth interference/)
  assert.throws(()=>inspectTransmission(undefined,[{...port,x:-401}]),/rack end/)
  assert.throws(()=>inspectTransmission(undefined,stations,[-365]),/tie -306/)
})

test('every Store selector drives both ingresses and accepts the accumulator in either return mode',()=>{
  for(const id of columns.map(n=>'V'+n)){
    for(const [from,to,direction] of [[id,'I',-1],[id,'J',-1],['A',id,1]]){
      for(const restore of [true,false]){
        const route=selectTransfer(from,to,restore)
        const mid=sample(route,120)
        near(mid.rows[0].dx,direction*4.5*pitch)
        near(mid.rows[0].source,4.5)
        near(mid.rows[0].forward,4.5)
        const end=sample(route,180)
        assert.deepEqual(end.source,Array(16).fill(0))
        assert.deepEqual(end.dest,origin)
        assert.equal(end.rows[16].forward,5)
        assert.equal(sample(route,180,1).rows[16].forward,0)
        const back=sample(route,285)
        assert.equal(back.targetPlate,0)
        assert.equal(back.sourcePlate,Number(restore))
        assert.deepEqual(back.dest,origin)
        near(back.rows[0].dx,direction*4.5*pitch)
        near(back.rows[0].source,restore?4.5:0)
        const home=sample(route,360)
        assert.deepEqual(home.source,restore?origin:Array(16).fill(0))
        assert.deepEqual(home.dest,origin)
        assert.ok(home.rows.every(r=>r.dx===0))
        assert.equal(home.rows[16].source,restore?5:0)
        assert.equal(home.sourcePlate,0)
      }
    }
  }
  for(const [a,b] of [['V1','V2'],['A','J'],['V2','Q'],['P','V1'],['V14','I']])
    assert.throws(()=>selectTransfer(a,b,true),/Invalid transfer/)
})

test('full stroke preserves finite rack coverage and split contact at all station offsets',()=>{
  for(const station of stations){
    const {bank,x,z}=station
    assert.ok(bank===store||bank===mill)
    for(let j=-900;j<=900;j++){
      const dx=pitch*j/100
      const at=bank.side*(bank.x+dx-x)
      const gaps=rackContact(pinionAngle(station,dx),at,Math.abs(z-bank.z))
      near(gaps.positive,0)
      near(gaps.negative,0)
      // At a tip height of 2 mm, a 12 mm pinion reaches at most
      // sqrt(12² - 8²) mm either side of its centreline.
      assert.ok(bank.teeth*pitch/2-Math.abs(at)>Math.sqrt(80))
    }
  }
})

test('a missing connection stops turbo before any digit commits on the failing stop',()=>{
  for(const part of ['crosshead','selector.V2','selector.I','bridge.13','clutch.V2.13','clutch.I.13','bridge.16','clutch.I.16','returnDrive']){
    // Number loading now uses the same drive. Disconnect it after the
    // last sheet to isolate the destructive read and restoration of V2.
    const m=new Machine()
    while(m.stroke.numberPress)m.step('cycle')
    m.config.remove=[part]
    assert.throws(()=>m.run(),/Transfer path interrupted/)
    assert.equal(m.failure.part,part)
    assert.equal(m.phi,part==='returnDrive'?255:60)
    assert.equal(m.axes.I.digits[13],part==='returnDrive'?2:0)
    assert.equal(m.axes.V2.digits[13],part==='returnDrive'?0:2)
    assert.equal(m.trace.length,0)
  }
  const route=selectTransfer('V1','I',true)
  assert.throws(()=>transferFrame({route,origin},{...timing(270,'read'),clutch:1}),/out of phase/)
})

test('signed transfers preserve every unselected register including the quotient guard',()=>{
  const m=new Machine({bootstrap:true})
  let negativeReads=0,negativeWrites=0
  while(!m.done){
    const {from,axis,restore,route}=m.stroke
    if(!route){m.step('cycle');continue}
    const before=structuredClone(m.axes)
    if(before[from].sign<0){
      if(from==='A')negativeWrites++
      else negativeReads++
    }
    m.advance(180)
    assert.deepEqual(m.axes[axis],before[from])
    assert.deepEqual(m.axes[from],{sign:1,digits:Array(16).fill(0)})
    m.advance(135)
    assert.deepEqual(m.axes[axis],before[from])
    if(restore)assert.deepEqual(m.axes[from],before[from])
    else assert.deepEqual(m.axes[from],{sign:1,digits:Array(16).fill(0)})
    for(const id in before)if(id!==from&&id!==axis)assert.deepEqual(m.axes[id],before[id])
    m.step('cycle')
  }
  assert.ok(negativeReads>0&&negativeWrites>0)
})
