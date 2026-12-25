import test from 'node:test'
import assert from 'node:assert/strict'
import {Machine} from '../core/machine.js'
import {parts} from '../core/parts.js'
import {steepest,lobes} from '../core/cam-cut.js'
import {disc,trains,travel,pinionRadius,delivered} from '../core/card-drive.js'
import {prepareVariable,variableStop,cardStops,readerFrame,face} from '../core/variable.js'
import {noteG} from '../core/program.js'
import {fixture} from '../audit/transmission.js'
import {collect,clashes,loose} from '../audit/install.js'
import {joint,bolted,inspectCardDrive} from '../audit/card-drive.js'

const until=(m,test)=>{while(!test(m))m.step('cycle');return m}
const fault=fn=>{try{fn()}catch(e){return e}}

test('the discs and levers give the full strokes at each event',()=>{
  for(const [id,law] of Object.entries(disc.laws)){
    for(const lobe of lobes(law))assert.deepEqual(lobe.map(p=>disc.follow(id,p)),[0,1,1,0],id)
    for(let p=0;p<=360;p+=.25){const h=disc.follow(id,p);assert.ok(h>=0&&h<=1)}
  }
  // The rack stroke is a quarter turn of its pinion.
  assert.ok(Math.abs(travel.index/pinionRadius-Math.PI/2)<1e-12)
  assert.equal(delivered('varPress','number',240),0)
})
test('no disc is steep enough to jam its follower',()=>{
  for(const id of Object.keys(disc.laws))assert.ok(steepest(disc,id)<30,id+' '+steepest(disc,id))
})
test('the chain moves one face a turn, forwards, backwards and past its seam',()=>{
  const cards=noteG(),read=(k,prior,step)=>{
    const p=prepareVariable(cards[k-1],prior,[],step,25)
    for(const phi of cardStops)variableStop(p,phi)
    return p
  }
  assert.equal(read(4,3,1).number,4)
  assert.equal(read(22,23,-1).number,22)
  assert.equal(read(1,25,1).number,1)
  assert.equal(readerFrame(prepareVariable(cards[0],25,[],1,25),120).position,25.5)
  assert.throws(()=>read(9,7,1),/Card out of register/)
  assert.deepEqual([0,25,26,1].map(n=>face(n,25)),[25,25,1,1])
})
test('Note G runs back over the cards between 23 and 13',()=>{
  const m=until(new Machine(),m=>m.stroke.passing),seen=[]
  assert.equal(m.trace.at(-1).number,23)
  while(m.stroke.kind==='index'){seen.push(m.stroke.card);m.step('cycle')}
  assert.deepEqual(seen,[22,21,20,19,18,17,16,15,14,13])
})
test('the loss of any card-drive part stops the cards through their motion',()=>{
  // The number deck and the first card use every part except the reverse
  // and the trip, which first matters when a second card is read.
  const names=[...parts].filter(id=>id.startsWith('cards.'))
  // 25 trains of six parts, a shaft with its take-off and journals, the
  // reverse, nine gate bars, the index gear and three catches.
  assert.equal(Object.keys(trains).length,25)
  assert.equal(names.length,25*6+3+1+9+10+3)
  const point=until(new Machine(),m=>m.stroke.passing)
  const checkpoint=[...point.checkpoints.values()].at(-1)
  const second=until(new Machine(),m=>m.trace.length===2).trace[1].result
  // The backing gear and the printer have their own tests: without their
  // trains the engine runs on, but over the wrong cards or without a print.
  for(const id of names.filter(id=>!/\.(bkJudge|bkLand|judge|land|prPress|printer)$/.test(id))){
    const m=new Machine({remove:[id]})
    let e=fault(()=>until(m,m=>m.trace.length===1))
    if(!e){m.reset(checkpoint);e=fault(()=>until(m,m=>m.stroke.route))}
    // An old key which stays in works the wrong operation. Its result tells.
    if(!e)e=fault(()=>until(m,m=>m.trace.length===2))
    if(!e)assert.notEqual(m.trace[1].result,second,id+' was not missed')
    else assert.notEqual(e.part,id)
  }
})
test('a recut index disc leaves the card out of register',()=>{
  const cut=disc.cuts.index,saved=[...cut]
  try{
    for(let k=300;k<=430;k++)cut[k]-=.1
    const m=new Machine()
    assert.match(fault(()=>until(m,m=>m.trace.length)).message,/Card out of register/)
  }finally{saved.forEach((v,i)=>{cut[i]=v})}
})
test('a spacer cannot move while its lever is down',()=>{
  assert.throws(()=>delivered('varDetent','card',355,['cards.spring.varDetent']),/Lever failed to return/)
})
test('the installed drive meets its pins, clears its neighbours and is supported',()=>{
  const {engine}=fixture(),drive=engine.cardDrive,m=new Machine()
  const set=collect(engine,drive.root)
  assert.deepEqual(loose(set,bolted),[])
  assert.ok(Object.keys(trains).every(id=>drive.parts.has('Cam '+id)))
  m.seek(12*360+232)
  const show=()=>{drive.update(m.stroke,m.view);engine.readers.update(m,'engine');engine.supervisor.update(m,m.view);engine.root.updateMatrixWorld(true)}
  show()
  inspectCardDrive(drive,m.stroke,m.view,{})
  assert.equal(clashes(set,joint).size,0)
  // The two faults which an earlier version of this audit let through.
  const axle=drive.parts.get('Index axle index').parent
  axle.rotation.y=.4;engine.root.updateMatrixWorld(true)
  assert.throws(()=>inspectCardDrive(drive,m.stroke,m.view,{}),/out of bush/)
  axle.rotation.y=0
  const knife=drive.parts.get('Knife varPress')
  knife.position.y-=.2;engine.root.updateMatrixWorld(true)
  assert.throws(()=>inspectCardDrive(drive,m.stroke,m.view,{}),/Knife varPress/)
  show()
  const post=drive.parts.get('Press post 317')
  post.position.z+=.5;engine.root.updateMatrixWorld(true)
  assert.throws(()=>inspectCardDrive(drive,m.stroke,m.view,{}),/Press variable/)
  show()
  // A lever pushed into the next one, by enough to cross it and by exactly
  // one pitch, where its twin swallows it without any surface crossing.
  const lever=drive.parts.get('Hub varDetent').parent
  for(const shift of [11.5,12]){
    lever.position.x-=shift;engine.root.updateMatrixWorld(true)
    const names=[...clashes(set,joint).keys()]
    assert.ok(names.some(n=>/varDetent/.test(n)&&/varPress/.test(n)),shift+' mm: '+names)
    lever.position.x+=shift;show()
    assert.equal(clashes(set,joint).size,0)
  }
})
