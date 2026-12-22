import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine,display10} from '../core/machine.js'
import {comparison,balance,senseStop,compareStops} from '../core/comparator.js'
import {fixture} from '../audit/transmission.js'
import {setComparison,inspectComparator} from '../audit/comparator.js'

function trial(axes,left,offset){
  let prior=null
  for(let i=axes[left].digits.length-1;i>=0;i--){
    const p=comparison(axes,left,i,offset,prior)
    for(const phi of compareStops)senseStop(p,phi,axes)
    const end=balance(p,360)
    if(p.exit||i===0){
      assert.deepEqual(end.heights,[13.5,13.5,13.5,13.5])
      return [p.exit,i]
    }
    prior=p.target
    assert.deepEqual(end.heights,prior)
  }
}

test('all 100 land pairs retain the correct sense through withdrawal, without writing either input',()=>{
  const {axes}=new Machine()
  for(let x=0;x<10;x++)for(let y=0;y<10;y++){
    axes.I.digits[5]=x
    axes.J.digits[5]=y
    const before=structuredClone(axes)
    const p=comparison(axes,'I',5,0)
    for(const phi of compareStops){
      senseStop(p,phi,axes)
      const b=balance(p,phi)
      if(phi>=180&&phi<=300)assert.equal(b.decision,Math.sign(x-y))
      if(phi>=270)assert.equal(b.press,0)
    }
    assert.equal(p.exit,Math.sign(x-y))
    assert.deepEqual(axes,before)
  }
})

test('shifted J matches every P position with a real zero stop outside the divisor',()=>{
  const {axes}=new Machine()
  const digits=value=>[...value].reverse().map(Number)
  for(let offset=0;offset<=16;offset++){
    axes.J.digits=digits('5252525252525252')
    const right='5252525252525252'+'0'.repeat(offset)
    axes.P.digits=digits(right.padStart(32,'0'))
    assert.deepEqual(trial(axes,'P',offset),[0,0])
    for(let i=0;i<32;i++){
      const ref=BigInt(right)
      for(const sign of [1,-1]){
        if(sign<0&&!axes.P.digits[i])continue
        axes.P.digits[i]+=sign
        if(i)axes.P.digits[i-1]=sign>0?0:9
        const left=BigInt(axes.P.digits.toReversed().join(''))
        assert.deepEqual(trial(axes,'P',offset),[left<ref?-1:1,i])
        axes.P.digits=digits(right.padStart(32,'0'))
      }
    }
  }
})

test('equality releases one subtraction, then the smaller remainder selects a shift',()=>{
  const m=new Machine()
  const cards=m.config.cards
  cards[0]={...cards[0],op:'/',a:{id:1,restore:true},b:{id:1,restore:true},dest:[4]}
  m.reset()
  let equality=false
  while(!m.trace.length){
    const {probe}=m.stroke
    m.step('cycle')
    if(probe?.place===0&&probe.exit===0){
      assert.equal(probe.offset,14)
      assert.equal(m.stroke.kind,'sense')
      assert.equal(m.stroke.axis,'Q')
      m.step('cycle')
      assert.equal(m.stroke.kind,'subtract')
      equality=true
    }else if(equality&&probe?.exit<0){
      assert.equal(m.stroke.kind,'shift')
      assert.equal(m.stroke.shift,13)
      break
    }
  }
  assert.ok(equality)
  m.step('card')
  assert.equal(display10(m.axes.V4),'1.0000000000')
})

test('faults in the comparison path block execution and the wheels remain locked',()=>{
  for(const id of ['left','right','drive','pivot','pin','clamp','return','trip','zero','0.15','3.15']){
    const m=new Machine({remove:['compare.'+id]})
    assert.throws(()=>m.run(),/Comparator path interrupted/)
    assert.equal(m.failure.part,'compare.'+id)
  }
  const m=new Machine()
  setComparison(m,'P',4,17,8,9)
  m.advance(150)
  m.axes.J.digits[13]=8
  assert.throws(()=>m.step(),/Wheel moved/)
  const broken=new Machine()
  setComparison(broken,'I',0,13,6,5)
  broken.advance(240)
  delete broken.stroke.probe.latch
  assert.throws(()=>broken.step(),/Unlatched comparison/)
})

test('seeking into the release interval reproduces a decisive retained reading',()=>{
  const m=new Machine()
  while(!m.done){
    if(m.stroke.probe&&m.stroke.axis==='P'){
      m.advance(270)
      if(m.stroke.probe.exit!==0)break
    }
    m.step('cycle')
  }
  assert.ok(!m.done)
  const snapshot=m.snapshot(),view=m.view
  assert.equal(view.beam.press,0)
  assert.deepEqual(new Machine().restore(snapshot).view,view)
  m.step('card').seek(snapshot.position)
  assert.deepEqual(m.view,view)
})

test('inspection detects displaced feelers, false wheel angles and lost slot contact',()=>{
  const {m,engine}=fixture()
  setComparison(m,'P',8,16,4,9)
  m.advance(180)
  engine.update(m,true,'engine')
  const inspect=()=>inspectComparator(engine,m,{contacts:0,poses:0,clearance:Infinity})
  inspect()
  for(const name of ['feelers','pin','snails']){
    const mesh=engine.root.getObjectByName('Compare '+name)
    mesh.position.z+=.3
    assert.throws(inspect)
    mesh.position.z-=.3
  }
  inspect()
})
