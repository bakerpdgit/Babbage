import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine} from '../core/machine.js'
import {operators,punchOperation,keyTravel} from '../core/operation.js'
import {studs,readComb,position,checkBarrel,keyStops} from '../core/barrel.js'
import {fixture} from '../audit/transmission.js'
import {installedBarrel,inspectBarrel,checkIndexSweep} from '../audit/barrel.js'

function first(op='*'){
  const m=new Machine()
  while(!m.stroke.operation)m.step('cycle')
  m.stroke.operation.holes=punchOperation({number:1,op})
  next(m)
  return m
}

// On to the next stroke in which the barrel turns.
function next(m){do m.step('cycle');while(!m.stroke.barrel)}

test('the retained key selects the first track without changing the drum',()=>{
  const saved=[...studs]
  for(const [i,op] of Array.from(operators).entries()){
    const m=first(op),word=i+1
    assert.equal(m.config.cards[0].op,'*')
    assert.equal(m.barrel.command,0)
    assert.equal(m.stroke.barrel.to,word)
    m.advance(120)
    assert.equal(m.view.barrel.position,word/2)
    assert.equal(m.view.barrel.seat,0)
    assert.equal(m.view.barrel.bolt,0)
    m.advance(90)
    assert.equal(m.view.barrel.bolt,1)
    assert.equal(m.view.barrel.seat,0)
    m.advance(45)
    assert.equal(m.view.barrel.bits,studs[word])
    m.step('cycle')
    while(m.stroke.address)m.step('cycle')
    assert.equal(m.barrel.command,word)
    assert.equal(m.stroke.axis,'J')
    m.step('cycle')
    assert.equal(m.stroke.reading.op,op)
    m.step('cycle')
    assert.equal(m.barrel.command,[6,5,8,15][i])
    assert.equal(m.operation.number,1)
    assert.equal(m.variable.number,1)
  }
  assert.deepEqual(studs,saved)
})

test('a misread command jams and no occupied flat aliases another',()=>{
  assert.equal(new Set(studs.map((_,i)=>position(i)&31)).size,studs.length)
  for(const [i,bits] of studs.entries()){
    assert.equal(readComb(i,bits).command,i)
    for(let j=0;j<5;j++)assert.throws(()=>readComb(i,bits^(1<<j)),/Invalid stud/)
  }
  for(const keys of [[0,0,0,0],[0,keyTravel,0,keyTravel],[1,0,0,0]])
    assert.throws(()=>keyStops(keys),/stop/)
})

test('broken barrel connections and a missing stud prevent arithmetic',()=>{
  for(const [id,at] of [['key.2','disc yoke'],['shaft','drum'],['drive','reading'],['index','drum'],['comb','reading'],['bolt','drum'],
    ['finger.0','reading'],['stud.3.0','reading']]){
    const m=first()
    m.stroke.barrel.remove=['barrel.'+id]
    assert.throws(()=>m.step('cycle'),e=>e.part==='barrel.'+at,id)
    assert.equal(m.trace.length,0)
    assert.equal(m.barrel.command,0)
    assert.ok(m.axes.A.digits.every(d=>d===0))
  }
  // Without its spring a finger is stuck once it has read a stud.
  const s=new Machine({remove:['barrel.return']})
  assert.throws(()=>s.run(),e=>e.part==='barrel.reading')
  const m=first()
  next(m)
  m.stroke.barrel=null
  assert.throws(()=>m.step('cycle'),/Missing barrel/)
})

test('no rotation against a bolt or comb and no premature engagement',()=>{
  const m=first()
  m.advance(130)
  const f=m.view.barrel
  for(const bad of [{bolt:1},{seat:.1},{moving:false,bolt:1},{position:4}]){
    assert.throws(()=>checkBarrel({...f,...bad},130),e=>e.part.startsWith('barrel.'))
  }
  m.advance(50)
  assert.throws(()=>checkBarrel({...m.view.barrel,seat:.1},180),/before detent/)
  m.stroke.barrel.to=2
  assert.throws(()=>m.step('cycle'),/Wrong entry/)
})

test('a late decision waits for the latch, replays mid-index and returns home',()=>{
  const m=new Machine()
  m.config.cards[0].op='-'
  m.reset()
  while(!m.stroke.barrel)m.step('cycle')
  next(m)
  m.advance(255)
  assert.equal(m.stroke.barrel.to,null)
  m.advance(15)
  assert.equal(m.stroke.barrel.to,5)
  assert.equal(m.view.barrel.position,2)
  m.advance(31.25)
  const pos=m.position,view=m.view.barrel
  assert.ok(view.moving)
  const copy=new Machine().restore(m.snapshot())
  assert.deepEqual(copy.view.barrel,view)
  assert.equal(copy.position,pos)
  m.step('card')
  assert.equal(m.barrel.command,0)
  const replay=first()
  next(replay)
  replay.advance(120)
  const other=new Machine().restore(replay.snapshot())
  assert.deepEqual(replay.view.barrel,other.view.barrel)
  const back=replay.position
  replay.step('card')
  replay.seek(back)
  assert.deepEqual(replay.view.barrel,other.view.barrel)
})

test('a broken branch lever or false destination arrests the next transfer',()=>{
  for(const [at,damage] of [['disc yoke',p=>p.remove=['barrel.branch']],['branch latch',p=>p.to=6]]){
    const m=first('-')
    next(m)
    m.advance(240)
    damage(m.stroke.barrel)
    assert.throws(()=>m.step('cycle'),e=>e.part==='barrel.'+at)
  }
})

test('installed sweep rejects displaced bridges, pins, seats and an obstructing bolt',()=>{
  const {engine,m}=fixture()
  const b=engine.readers.barrel,setup=installedBarrel(engine)
  m.advance(255)
  engine.update(m,true,'engine')
  const inspect=()=>inspectBarrel(engine,m.view.barrel,m.operation.keys,setup)
  inspect()
  for(const [name,axis,delta] of [['Bridge 0','z',.1],['Riser 1','x',.3],
    ['Finger 0','z',.1],['Spring 2','z',.25],['Keeper','z',.3],['Bolt','x',1.3],
    ['Stud 3 0','y',.2],['Extension 1','z',.2]]){
    const o=b.parts.get(name)
    o.position[axis]+=delta
    assert.throws(inspect,Error,name)
    o.position[axis]-=delta
  }
})

test('a retracted bolt must clear the tooth corners between index positions',()=>{
  const {engine,m}=fixture()
  const b=engine.readers.barrel,setup=installedBarrel(engine)
  m.advance(60)
  engine.update(m,true,'engine')
  const inspect=()=>inspectBarrel(engine,m.view.barrel,m.operation.keys,setup)
  inspect()
  const sweep=()=>checkIndexSweep(b,setup.pairs)
  assert.ok(sweep().bolt>.97)
  // Shorten the pull by 1 mm. The bolt still fits in the current
  // notch, but the corner of the next tooth will catch the nose.
  b.parts.get('Bolt').position.z-=1
  b.root.updateMatrixWorld(true)
  assert.throws(sweep,/Bolt inside sweep/)
})
