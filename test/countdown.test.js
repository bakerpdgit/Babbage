import test from 'node:test'
import assert from 'node:assert/strict'
import {parts} from '../core/parts.js'
import {wheels,counting,disc,cords,wires,pins,half,highest,pitch,rest,reading,combReading,held,ended,asked,stroke,countFrame} from '../core/countdown.js'
import {steepest} from '../core/cam-cut.js'
import {classify} from '../audit/parts.js'
import {work,trial,least} from '../audit/decks.js'
import {cases,find,inspectCountdown,dogHome} from '../audit/countdown.js'
import {fixture} from '../audit/transmission.js'

const inn={step:true,clear:false},home={step:false,clear:true},idle={step:false,clear:false}
test('each wheel counts down by one tooth and goes home in one stroke',()=>{
  for(const id of counting){
    const {start}=wheels[id]
    let at=start
    for(let k=1;k<=start;k++){at=stroke(id,at,inn).to;assert.equal(at,start-k)}
    assert.equal(stroke(id,at,idle).to,0)
    assert.equal(stroke(id,at,inn).stopped,true,'no tooth below the last')
    assert.equal(stroke(id,at,home).to,start)
  }
})
test('a pawl clears its tooth and no cam is steeper than 31 degrees',()=>{
  for(const id of counting){
    assert.ok(pitch(id)<disc.lift-.4,id)
    assert.ok(steepest(disc,id)<31,id+' '+steepest(disc,id).toFixed(1))
    assert.ok(wheels[id].start<wheels[id].teeth,id)
  }
  // At rest every pin of the place wheel is clear of the bottom.
  const {start,teeth}=wheels.place
  for(const [k,at] of Object.entries(pins))assert.ok((start-at)%teeth>1&&(teeth+at-start)%teeth>1,k)
})
test('one spacer steps, the other lets the wheel go home',()=>{
  assert.deepEqual(asked({down:true}).decade,inn)
  assert.deepEqual(asked({top:true}).decade,home)
  assert.deepEqual(asked({divisor:true}).row,inn)
  assert.deepEqual(asked({divisor:true},{digit:true}).row,idle,'a digit draws the spacer out')
  assert.deepEqual(asked({compare:true}).place,inn)
  assert.deepEqual(asked({compare:true},{order:true}).place,home)
  assert.deepEqual(asked({compare:true},{last:true}).place,home)
})
test('a pin ends only the scan it belongs to',()=>{
  const at=place=>({...rest(),place})
  for(const kind of ['P','I','width'])assert.equal(ended(at(pins.end),kind),true)
  assert.equal(ended(at(half),'I'),true);assert.equal(ended(at(half),'P'),false)
  assert.equal(ended(at(pins.width),'width'),true);assert.equal(ended(at(pins.width),'P'),false)
  assert.equal(ended(at(half),'P',['count.wireSpring.I']),true,'the feeler of I was left below the wheel')
  assert.equal(ended(at(20),'P',['count.feelerSpring.end']),true)
  assert.equal(ended(at(0),'P',['count.feeler.end']),false)
})
test('a cord can only pull',()=>{
  const teeth={decade:9,row:4,place:20}
  assert.equal(reading(teeth,'row'),4)
  assert.equal(reading(teeth,'row',['count.cord.row']),0)
  assert.equal(reading(teeth,'row',['count.stopSpring.row']),wheels.row.start)
  assert.equal(combReading(7,'J'),7)
  for(const k of ['comb.drum','comb.spring','cord.comb.J'])assert.equal(combReading(7,'J',['count.'+k]),0,k)
  for(const k of ['comb.cord','stopSpring.comb.J'])assert.equal(combReading(7,'J',['count.'+k]),highest,k)
  assert.equal(held('I',false),false);assert.equal(held('I',false,['count.wireSpring.I']),true)
})
test('a lost spring leaves its part where it was put',()=>{
  // A tappet which stays up moves nothing, and a spacer stays in until a rocker pulls it.
  assert.equal(stroke('row',9,inn,['count.spring.row']).to,9)
  assert.equal(asked({},{},['count.back.step.row']).row.step,true)
  assert.equal(asked({},{digit:true},['count.back.step.row']).row.step,false)
  assert.equal(asked({},{order:true},['count.back.step.place']).place.step,false)
  // A click without its spring holds nothing, so the wheel runs home.
  assert.equal(stroke('decade',9,inn,['count.clickSpring.decade']).to,wheels.decade.start)
  assert.equal(stroke('decade',9,home,['count.returnSpring.decade']).to,9)
  // The finger tips under load, and its spring takes the rocker along later.
  assert.deepEqual(asked({compare:true},{last:true},['count.fingerSpring']).place,inn)
  assert.deepEqual(asked({compare:true},{order:true},['count.fingerSpring']).place,home)
})
test('the drawn wheel moves only while its tappet is high',()=>{
  const s={...Object.fromEntries(counting.map(id=>[id,stroke(id,9,inn)]))}
  for(const id of counting){
    const [a,b,c,d]=disc.laws[id]
    assert.equal(countFrame(s,a)[id].tooth,9)
    assert.ok(Math.abs(countFrame(s,(b+c)/2)[id].tooth-8)<1e-9)
    assert.ok(Math.abs(countFrame(s,d+1)[id].tooth-8)<1e-9)
  }
})
// The shortest deck which misses a part is enough.
const entry=t=>t.cycle+' '+t.number+':'+t.result
function outcome(make,remove,like){
  const m=make({remove}),limit=like?like.cycle+60:3000
  try{
    while(!m.done&&m.cycle<limit){
      m.step('cycle')
      const i=m.trace.length-1
      if(like&&i>=0&&entry(m.trace[i])!==like.lines[i])return {text:'departs at '+(i+1)}
    }
  }catch(e){return {text:e.message,part:e.part}}
  const lines=m.trace.map(entry)
  return {text:m.cycle+' '+lines.join(' '),lines,cycle:m.cycle}
}
const decks=[least,trial,work].map(make=>({make,good:outcome(make,[])}))
const mine=[...parts].filter(p=>p.startsWith('count.'))
test('a divisor with one figure in its lowest row is divided',()=>{
  assert.deepEqual(decks[0].good.lines.map(l=>l.split(':')[1]),['1.5000000000000','1.4999999999998'])
})
test('every countdown part is missed through its motion, not by its name',()=>{
  assert.equal(mine.length,89)
  assert.deepEqual([...cords,...wires].filter(k=>!mine.includes('count.'+(cords.includes(k)?'cord.':'wire.')+k)),[])
  // scripts/parts.js takes out every one of them. Here one of each kind goes.
  const kind=p=>p.split('.').slice(0,2).join('.')
  for(const p of mine.filter((p,i)=>mine.findIndex(q=>kind(q)===kind(p))===i)){
    const r=decks.map(({make,good})=>()=>[outcome(make,[p],good),good]).reduce((seen,run)=>seen??(([r,good])=>r.text===good.text?null:r)(run()),null)
    assert.ok(r,p+' was not missed');assert.notEqual(r.part,p,p+' was missed by name')
  }
})
test('every solid moves with the part it is registered as',()=>{
  const {engine}=fixture(),drawn=new Set()
  engine.countdown.root.traverse(o=>{
    if(!o.isMesh)return
    const c=classify('countdown',o.name),body=o.userData.group
    assert.ok(c,o.name);if(c.kind==='trim')return
    assert.deepEqual(c.kind==='fixed'?['fixed']:c.ids,[body==='fixed'?body:body==='dog'?'route.dog':'count.'+body],o.name)
    drawn.add(c.ids[0])
  })
  assert.deepEqual(mine.filter(p=>!drawn.has(p)),[])
})
test('spacers, pawls, pins and wires are drawn as the solver reads them',()=>{
  const {engine}=fixture(),stats={dog:dogHome(engine)}
  for(const id of Object.keys(cases)){
    const [m,cycle]=find(id)
    for(const phi of [0,5.5,45,210,249.5,273.5,295,312,328]){
      m.seek(cycle*360+phi);engine.update(m,true,'engine');engine.root.updateMatrixWorld(true)
      assert.doesNotThrow(()=>inspectCountdown(engine,m,m.view,stats),id+' '+phi)
    }
  }
  assert.ok(stats.spacers===39&&stats.pawls>=5&&stats.wires>500)
})
test('a spacer which does not follow its plunger is noticed',()=>{
  const {engine}=fixture(),[m,cycle]=find('comb down'),stats={dog:dogHome(engine)}
  m.seek(cycle*360+5.5);engine.update(m,true,'engine')
  engine.countdown.parts.get('Count spacer step decade').position.z+=1.5
  engine.root.updateMatrixWorld(true)
  assert.throws(()=>inspectCountdown(engine,m,m.view,stats),/step spacer of the decade wheel/)
})
