import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine} from '../core/machine.js'
import {parts} from '../core/parts.js'
import {banks,dropOf,keyed,lands,open,released,sampleTrip} from '../core/control-train.js'
import {inspectLimits,cases,joint} from '../audit/limits.js'
import {collect,clashes} from '../audit/install.js'
import {fixture} from '../audit/transmission.js'
import {work} from '../audit/decks.js'

const mine=[...parts].filter(p=>/^train\.(feel|limit|(cam|shoe|return)\.feel)/.test(p))
// Runs to the end of the deck or to the first fault, and tells what happened.
function outcome(make,remove){
  const m=make({remove})
  try{while(!m.done&&m.cycle<400)m.step('cycle')}catch(e){return {cycle:m.cycle,phi:m.phi,part:e.part,kind:e.kind}}
  return {cycle:m.cycle,done:m.done}
}
const decks={
  product:o=>new Machine({limitTrial:'product',...o}),
  quotient:o=>new Machine({limitTrial:'quotient',...o}),
  work:o=>work(o)
}

test('the bail lets the feelers in while the receivers stand still, and draws them back before rest',()=>{
  for(const [phi,want] of [[0,0],[150,0],[180,1],[240,1],[285,1],[310,0],[345,0]])
    assert.ok(Math.abs(released(phi)-want)<1e-9,'at '+phi)
  assert.equal(released(90,['train.return.feel']),1)
  assert.equal(released(240,['train.shoe.feel']),0)
})
test('a plate in the way stops its feeler, and a feeler which has passed stays past',()=>{
  assert.equal(open('width',lands.width-.01),true);assert.equal(open('width',lands.width+.01),false)
  assert.equal(open('quotient',lands.quotient+.01),true);assert.equal(open('quotient',lands.quotient-.01),false)
  const [m]=cases['quotient trips'](),s=m.stroke
  assert.equal(s.picks.quotient,true)
  // The receiver has gone home by 260 degrees, with the feeler still through.
  assert.equal(dropOf('quotient',s,260,m.view),2)
  for(const id of ['width is free','quotient is free']){
    const [m,cycle]=cases[id]();m.seek(cycle*360+180)
    const k=id.split(' ')[0]
    assert.equal(m.stroke.picks[k],false,id)
    assert.equal(keyed(k,m.stroke),true,id)
    assert.equal(dropOf(k,m.stroke,180,m.view),.5,id)
  }
})
test('only the command for a test puts a key under its striker',()=>{
  for(const [name,want] of [['width is free','width'],['quotient is free','quotient'],['Mill adds',null],['magnitudes are compared',null],['J is tested',null]]){
    const [m,cycle]=cases[name]();m.seek(cycle*360+200)
    for(const id of Object.values(banks))assert.equal(keyed(id,m.stroke),id===want,name+' '+id)
  }
})
test('a feeler without its spring or its bail cannot find an overflow',()=>{
  const [m]=cases['width trips']()
  m.seek(m.position-m.phi+180)
  assert.equal(sampleTrip('width',m.stroke,m.view),true)
  for(const k of ['feeler.width','feelSpring.width','cam.feel','shoe.feel'])
    assert.equal(sampleTrip('width',m.stroke,m.view,['train.'+k]),false,k)
})
test('every part of the two limit tests is missed through its motion',()=>{
  const clean=Object.fromEntries(Object.entries(decks).map(([k,make])=>[k,outcome(make,[])]))
  assert.equal(mine.length,14)
  const silent=[],named=[]
  for(const part of mine){
    const found=Object.entries(decks).map(([k,make])=>[clean[k],outcome(make,[part])]).find(([a,b])=>JSON.stringify(a)!==JSON.stringify(b))
    if(!found)silent.push(part)
    else if(found[1].part===part)named.push(part)
  }
  assert.deepEqual({silent,named},{silent:[],named:[]})
})
test('the drawing is refused with a feeler, key or plate out of place',()=>{
  const {engine}=fixture(),[m,cycle]=cases['width trips']()
  m.seek(cycle*360+270);engine.update(m,true,'engine');engine.root.updateMatrixWorld(true)
  inspectLimits(engine,m)
  const {limits}=engine.train
  for(const [name,axis,by,want] of [['Limit feeler width','x',.4,/width/],['Limit key width','z',.6,/Key width|striker/],['Limit plate width','y',.3,/Plate of width/],['Limit push','x',.3,/Push of the bail/]]){
    const o=limits.parts.get(name)
    o.position[axis]+=by;engine.root.updateMatrixWorld(true)
    assert.throws(()=>inspectLimits(engine,m),want,name)
    o.position[axis]-=by
  }
  engine.root.updateMatrixWorld(true)
  inspectLimits(engine,m)
  // The clearance check must see a key pushed too far.
  const set=collect(engine,limits.root),found=new Map(),key=limits.parts.get('Limit key width')
  clashes(set,joint,found,'as drawn');assert.equal(found.size,0)
  key.position.y+=1;engine.root.updateMatrixWorld(true)
  clashes(set,joint,found,'moved');assert.ok(found.size>0)
  key.position.y-=1
})
