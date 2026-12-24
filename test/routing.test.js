import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine,readout} from '../core/machine.js'
import {orderOf,scanComplete,captureOrder,operandPath,drivenSeat,trains} from '../core/routing.js'
import {fixture} from '../audit/transmission.js'
import {inspectRouting,supports,inspectSweep} from '../audit/routing.js'
import {comparison,senseStop,compareStops} from '../core/comparator.js'

function trial(op,a,b,remove=[]){
  const m=new Machine({remove})
  m.config.cards[0]={...m.config.cards[0],op,a:{id:1,restore:true},b:{id:2,restore:true},dest:[4]}
  m.reset()
  seek(m,s=>s.kind==='index')
  for(const [name,v] of [['V1',a],['V2',b]]){
    m.axes[name].digits[13]=Math.abs(v)
    m.axes[name].sign=v<0?-1:1
  }
  return m
}
function seek(m,check){
  while(!m.done&&!check(m.stroke))m.step('cycle')
  assert.ok(!m.done)
  return m.stroke
}

test('pointer travel survives the return of the translating scale for all digit pairs',()=>{
  const {axes}=new Machine()
  for(let a=0;a<10;a++)for(let b=0;b<10;b++){
    axes.I.digits[0]=a;axes.J.digits[0]=b
    const p=comparison(axes,'I',0,0)
    let dog
    for(const phi of compareStops){
      senseStop(p,phi,axes)
      if(phi===210)dog=captureOrder(p)
    }
    assert.equal(orderOf(dog),Math.sign(a-b))
    assert.equal(scanComplete({...p,order:dog}),true)
    assert.throws(()=>scanComplete({...p,order:{...dog,travel:dog.travel+1}}),/Lost comparator setting/)
    assert.equal(dog.travel===0,a===b)
    if(a===b)assert.throws(()=>orderOf({...dog,last:false}),/Unseated/)
    else assert.throws(()=>orderOf({...dog,travel:0}),/Unseated/)
  }
})

test('the retained sign pilot and order dog exchange the two source clutches',()=>{
  for(const op of ['+','-'])for(const left of [2,-2,5,-5])for(const right of [2,-2,5,-5]){
    const m=trial(op,left,right)
    const write=seek(m,s=>s.kind==='write')
    const opposed=(left<0)!==((op==='-'?-right:right)<0)
    const swap=opposed&&Math.abs(right)>Math.abs(left)
    assert.equal(write.mill.route.train.source,swap?'J':'I')
    assert.equal(write.mill.route.train.id,'A.return')
    assert.equal(operandPath(write.choice).swap,swap)
    m.step('cycle')
    const s=m.stroke
    assert.equal(s.mill.route.train.source,swap?'I':'J')
    assert.equal(s.mill.route.train.id,opposed?'A.draw':'A.return')
    for(const phi of [0,30,60,105,120,165,210,360]){
      m.advance(phi-m.phi)
      if(phi===360)break
      const t=m.view
      assert.equal(t.sourcePlate,Number(phi>=60&&phi<=165))
      assert.equal(t.targetPlate,Number(opposed?phi>=60&&phi<=105:phi>=120&&phi<=165))
    }
    m.step('card')
    assert.equal(readout(m.axes.V4),(op==='+'?left+right:left-right).toFixed(13))
  }
})

test('a slipped selection arrests the rack before the first receiving wheel moves',()=>{
  for(const slip of [
    s=>s.choice.order.notch=1,
    s=>s.mill.route.train.source='J',
    s=>s.mill.route.train.face='return',
    s=>s.direction=1
  ]){
    const m=trial('-',2,5)
    const s=seek(m,s=>s.kind==='subtract')
    m.advance(45)
    const before=structuredClone(m.axes)
    slip(s)
    assert.throws(()=>m.step('cycle'),/magnitude dog|clutch selection/)
    assert.deepEqual(m.axes,before)
    assert.equal(m.trace.length,0)
  }
  const m=trial('/',2,2)
  const s=seek(m,s=>s.kind==='subtract')
  assert.equal(s.counter.order.notch,0)
  s.counter.order.offset++
  assert.throws(()=>m.step('cycle'),/wrong decade/)
})

test('missing signal takeoffs, pack selection, interposers and return paths spoil the result',()=>{
  // Every loss shows itself by a stop or by a wrong result.
  for(const [op,ids] of [['-',['index','datum','dog','sign','left','right','line.A','line.J']],['*',['pack','line.P','line.upper']]]){
    const good=trial(op,2,5).step('card')
    for(const id of ids){
      const m=trial(op,2,5,['route.'+id])
      let fault
      try{while(!m.trace.length&&m.cycle<=good.cycle)m.step('cycle')}catch(e){fault=e}
      if(fault)assert.notEqual(fault.part,'route.'+id)
      else assert.ok(m.trace[0]?.result!==good.trace[0].result||m.cycle!==good.cycle,id)
    }
  }
  // Without the bar of the shuttle nothing reaches the ingress.
  assert.throws(()=>trial('*',2,5,['route.shuttle']).step('card'),e=>!e.part.startsWith('route.'))
  // A clutch without its disc, finger or plunger stays open. Without its spring it stays closed.
  for(const {id} of trains){
    const lost=k=>({remove:['spacers.'+k+'.'+id]}),phi=id.endsWith('return')?140:90
    assert.equal(drivenSeat({remove:[]},id,phi),1)
    for(const k of ['cam','finger','plunger'])assert.equal(drivenSeat(lost(k),id,phi),0)
    assert.equal(drivenSeat(lost('spring'),id,300),1)
  }
})

test('rendered selectors register on the rods and a displaced cable or follower fails the audit',()=>{
  const {engine}=fixture()
  inspectSweep(engine)
  const m=new Machine()
  seek(m,s=>s.kind==='subtract'&&s.axis==='A'&&s.driver==='I')
  m.advance(75)
  engine.update(m,true,'engine')
  inspectRouting(engine,m)
  assert.deepEqual(supports(engine),[])
  const saved=m.snapshot()
  const replay=new Machine().restore(saved)
  assert.deepEqual(replay.stroke.mill.route.train,m.stroke.mill.route.train)
  assert.deepEqual(replay.view,m.view)
  const parts=engine.routing.parts
  for(const id of ['Left stud','Index saddle','A clutch core','A clutch cable']){
    const o=parts.get(id)
    o.position.y+=.3
    assert.throws(()=>inspectRouting(engine,m),Error,id)
    o.position.y-=.3
  }
  // Reintroduce the original foul during the gap between click positions.
  const cable=parts.get('A clutch cable')
  cable.position.x+=16
  assert.throws(()=>inspectSweep(engine),/sweeps/)
})
