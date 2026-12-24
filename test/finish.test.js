import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine,readout} from '../core/machine.js'
import {reading,readStop,readPhases,readFrame,stopTravel} from '../core/finish.js'
import {fixture,inventory} from '../audit/transmission.js'
import {inspectFinish} from '../audit/finish.js'
import {candidates,gap} from '../audit/scene.js'

function input(value){
  const [head,tail='']=String(value).replace('-','').split('.')
  return {digits:[...head.padStart(3,'0')+tail.padEnd(13,'0')].reverse().map(Number),sign:String(value).startsWith('-')?-1:1}
}
function trial(op,left,right,remove=[]){
  const m=new Machine({remove})
  m.config.cards[0]={...m.config.cards[0],op,a:{id:1,restore:true},b:{id:2,restore:true},dest:[4]}
  m.reset()
  while(m.stroke.kind!=='index')m.step('cycle')
  m.axes.V1=input(left)
  m.axes.V2=input(right)
  return m
}

test('both sign detents select the right magnitude, order and sign for all four operations',()=>{
  for(const i of [-1,1])for(const j of [-1,1])for(const [a,b] of [[2,4],[4,2]]){
    const x=i*a,y=j*b
    for(const [op,result] of [['+',x+y],['-',x-y],['*',x*y],['/',x/y]]){
      const m=trial(op,x,y)
      m.step('card')
      assert.equal(readout(m.axes.V4),result.toFixed(13),[x,op,y].join(' '))
      assert.equal(m.trace[0].result,readout(m.axes.V4))
    }
  }
})

test('P and Q guard latches distinguish 4 from 5 and hold through withdrawal',()=>{
  const {axes}=new Machine()
  for(const which of ['P','Q'])for(let d=0;d<10;d++){
    axes[which].digits[which==='P'?12:0]=d
    const p=reading(axes,which)
    for(const phi of readPhases){
      readStop(p,phi,axes)
      if(phi<270)assert.equal(p.raise,undefined)
      if(phi===270){
        assert.deepEqual(readFrame(p,phi).tips,[0])
        assert.deepEqual(readFrame(p,phi).slides,p.held)
        assert.equal(p.raise,d>=5)
      }
    }
    if(d<5)assert.throws(()=>stopTravel(p),/Unarmed/)
    else assert.ok(Math.abs(stopTravel(p)-2*Math.PI)<1e-9)
  }
})

test('negative and positive ties round away from zero, including a carry into units',()=>{
  for(const sign of ['','-']){
    const tiny=sign+'0.0000000000001'
    for(const [op,x,y,expected] of [
      ['*',tiny,'0.5','0.0000000000001'],
      ['/',tiny,2,'0.0000000000001'],
      ['*',sign+'1.9999999999999','0.5','1.0000000000000'],
      ['/',sign+'1.9999999999999',2,'1.0000000000000']
    ]){
      const m=trial(op,x,y).step('card')
      assert.equal(readout(m.axes.V4),sign+expected)
    }
  }
})

test('zero fingers test all sixteen places, cancellation and tiny results inhibit minus',()=>{
  const {axes}=new Machine()
  for(let row=0;row<16;row++)for(let digit=0;digit<10;digit++){
    axes.A.digits.fill(0)
    axes.A.digits[row]=digit
    const p=reading(axes,'zero')
    for(const phi of readPhases)readStop(p,phi,axes)
    assert.equal(p.empty,digit===0)
  }
  for(const args of [['+',-3,3],['-',-1,-1],['*','-0.0000000000001','0.4'],['/','-0.0000000000001',3]]){
    const m=trial(...args)
    while(!m.trace.length){
      assert.notEqual(m.stroke.kind,'stamp')
      m.step('cycle')
    }
    assert.equal(m.axes.V4.sign,1)
    assert.equal(m.backing.set,0)
    assert.equal(readout(m.axes.V4),'0.0000000000000')
  }
})

test('a guard impulse through sixteen nines reaches the Mill overflow stop',()=>{
  const m=trial('/','0.0000000000001',2)
  while(m.stroke.kind!=='guard')m.step('cycle')
  m.axes.A.digits.fill(9)
  m.step('cycle')
  assert.equal(m.stroke.rounding.raise,true)
  assert.throws(()=>m.step('cycle'),/Wheel overflow/)
  assert.equal(m.phi,315)
})

test('disconnections and a slipped latch stop the machine before an incorrect output',()=>{
  // A feeler without its point runs out and reports a five or a minus.
  for(const [name,op,a,b] of [['I','+',1,2],['J','+',1,2],['P','*','0.0000000000001','0.1'],['Q','/',1,3],
    ['zero.0','-',0,'0.0000000000001'],['stop','*','0.0000000000005','0.1']]){
    const good=trial(op,a,b).step('card'),m=trial(op,a,b,['finish.'+name])
    try{m.step('card')}catch(e){assert.notEqual(e.part,'finish.'+name);continue}
    assert.notEqual(m.trace[0].result,good.trace[0].result,name)
  }
  const m=trial('+',1,-2)
  while(m.stroke.kind!=='signs')m.step('cycle')
  m.advance(180)
  m.stroke.reading.held[1]=0
  assert.throws(()=>m.step('cycle'),/Lost selector reading/)
  const q=trial('/','0.0000000000001',2)
  while(!q.stroke.rounding)q.step('cycle')
  // Only the bolt remembers a guard digit after its own turn.
  delete q.stroke.rounding.socket
  assert.throws(()=>q.step('cycle'),/Rounding trip lost|Unseated stop latch/)
})

test('sign motion, retained slides and guard contacts replay at fractional phases',()=>{
  const m=new Machine()
  for(const [kind,phi] of [['signs',210],['guard',187.5],['zero',180],['stamp',132.5]]){
    while(!m.done&&m.stroke.kind!==kind)m.step('cycle')
    assert.equal(m.stroke.kind,kind)
    m.advance(phi)
    if(kind==='stamp'){
      assert.ok(Math.abs(m.view.signSteps-2.5)<1e-9)
      assert.equal(m.axes.A.sign,1)
    }
    const snap=m.snapshot(),copy=new Machine().restore(snap)
    assert.deepEqual(m.view,copy.view)
    m.step('cycle')
    if(kind==='stamp')assert.equal(m.axes.A.sign,-1)
    m.seek(snap.position)
    assert.deepEqual(m.stroke,copy.stroke)
  }
})

test('installed probes have a support path and a displaced rear tip fails inspection',()=>{
  const {engine,m}=fixture()
  while(m.stroke.kind!=='signs')m.step('cycle')
  m.advance(180)
  engine.update(m,true,'engine')
  const parts=inventory(engine)
  const supported=new Set(parts.filter(o=>o.motion!=='finish')),pairs=[]
  for(const o of parts){o.a+=.0001;o.b+=.0001;o.c+=.0001}
  candidates(parts,(a,b)=>{
    if((a.motion==='finish'||b.motion==='finish')&&gap(a,b)<.0003)pairs.push([a,b])
  })
  for(let n=-1;n!==supported.size;){
    n=supported.size
    for(const [a,b] of pairs)if(supported.has(a)||supported.has(b)){supported.add(a);supported.add(b)}
  }
  assert.deepEqual(parts.filter(o=>!supported.has(o)).map(o=>o.id),[])
  const stats={contacts:0,pins:0,poses:0,stops:0}
  inspectFinish(engine,m,stats)
  engine.root.getObjectByName('Finish probes').position.z+=.2
  assert.throws(()=>inspectFinish(engine,m,stats),/Finish heels|Finish probes|Probe through/)
})
