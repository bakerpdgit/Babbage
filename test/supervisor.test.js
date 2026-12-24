import test from 'node:test'
import assert from 'node:assert/strict'
import {parts} from '../core/parts.js'
import {flats,rails,rings,wires,reach,count,engaged,follow,latched,single,start,cams,disc,small} from '../core/supervisor.js'
import {steepest} from '../core/cam-cut.js'
import {lugs,commandRails,pressed} from '../core/command.js'
import {work,trial} from '../audit/decks.js'
import {cases,find,inspectSupervisor} from '../audit/supervisor.js'
import {fixture} from '../audit/transmission.js'

// The whole order of a run. A faulty one stops at its first difference.
const entry=t=>t.cycle+' '+t.number+':'+t.result
function outcome(make,remove,like){
  const m=make({remove}),limit=like?like.cycle+60:3000
  try{
    while(!m.done&&m.cycle<limit){
      m.step('cycle')
      const i=m.trace.length-1
      if(like&&i>=0&&entry(m.trace[i])!==like.lines[i])return {text:'departs at '+(i+1)}
    }
  }catch(e){return {text:e.message}}
  const lines=m.trace.map(entry)
  return {text:m.cycle+' '+lines.join(' ')+m.printer.lines,lines,cycle:m.cycle}
}
const good=outcome(work,[]),loops=outcome(trial,[])
// The looping deck is much the shorter, so it goes first.
const unnoticed=p=>outcome(trial,[p],loops).text===loops.text&&outcome(work,[p],good).text===good.text

test('the trial deck uses all four operations, a rounded figure and the sweep',()=>{
  assert.deepEqual(good.lines.map(l=>l.split(' ')[1]),['1:15.5000000000000','2:6.2000000000000','3:-3.7000000000000',
    '4:0.6451612903226','5:2.5000000000000','6:8.7000000000000'])
})
test('every stud, ring and wire has its rail, finger or line',()=>{
  assert.ok(flats.length<=count)
  for(const f of flats){
    assert.ok(rings.includes(f.ring),f.id)
    for(const r of f.rails)assert.ok(rails.includes(r),f.id+' '+r)
  }
  for(const r of rails)assert.ok(flats.some(f=>f.rails.includes(r)),r)
  for(const r of rings)assert.ok(r==='always'||wires.includes(r),r)
  // The rack can always reach a flat which is wanted without asking.
  for(let i=0;i<count;i++)assert.ok(Array.from({length:reach},(_,k)=>flats[(i+k+1)%count]).some(f=>f?.ring==='always'),'flat '+i)
})
test('the clamp holds the rails before the drum leaves them, and the drum turns only while it is away',()=>{
  assert.equal(disc.follow('cradle',180),1)
  for(const phi of [6,7.5,9])assert.equal(disc.follow('cradle',phi),0,'cradle at '+phi)
  assert.equal(small.follow('clamp',9),0)
  assert.equal(small.follow('clamp',180),0)
  for(let phi=333;phi<=348;phi+=.5)assert.equal(disc.follow('cradle',phi),1,'cradle at '+phi)
  assert.equal(cams.length,4)
})
test('a repeat rail holds the drum only while its feeler is out',()=>{
  const mill=flats.findIndex(f=>f.id==='Mill'),set=engaged(mill)
  assert.equal(follow({flat:mill},set,{mill:true}).flat,mill)
  assert.equal(flats[follow({flat:mill},set,{}).flat].id,'result address')
  assert.equal(flats[follow({flat:mill},set,{print:true}).flat].id,'print')
})
test('another destination turns the drum back by one flat',()=>{
  const at=flats.findIndex(f=>f.id==='result'),set=engaged(at)
  assert.equal(follow({flat:at},set,{more:true}).moved,-1)
  assert.equal(follow({flat:at},set,{}).moved,1)
})
test('each command is nothing but its lugs',()=>{
  assert.equal(lugs.length,29)
  assert.equal(commandRails.length,23)
})
test('no cam of the drum is steeper than 31 degrees',()=>{
  for(const [set,ids] of [[disc,['cradle','index']],[small,['clamp','finger']]])for(const id of ids)
    assert.ok(steepest(set,id)<31,id+' '+steepest(set,id).toFixed(1))
})
test('a lost spring leaves its part where it was last put',()=>{
  const at=id=>flats.findIndex(f=>f.id===id),result=at('result'),load=at('load')
  // A rail stays forward, so two strokes are coupled in the next turn.
  const gone=['supervisor.railSpring.transfer'],next=follow({flat:result},engaged(result),{},gone)
  assert.throws(()=>single(engaged(next.flat,gone,next.stuck)),/Two strokes coupled at once/)
  assert.equal(single(engaged(next.flat)),'clearI')
  // The dog stays with the back rack.
  const dog=['supervisor.reverseSpring'],back=follow({flat:load},engaged(load),{number:true},dog)
  assert.equal(back.moved,-1)
  assert.ok(follow({flat:load,stuck:back.stuck},engaged(load),{},dog).moved<0)
})
test('the deck latch opens once, by its own spring',()=>{
  const state=start()
  assert.equal(latched(state,false).end,false)
  assert.equal(latched(state,true).end,true)
  for(const id of ['endHook','line.end','deckSpring'])assert.equal(latched(state,true,['supervisor.'+id]).end,false,id)
  assert.equal(latched(state,false,['supervisor.clickSpring']).end,true)
})
test('a command rail without its spring lies down in every turn',()=>{
  assert.deepEqual(pressed(26),{zero:true})
  assert.deepEqual(pressed(26,['command.spring.stamp']),{zero:true,stamp:true})
  assert.deepEqual(pressed(26,['command.lug.26.zero']),{})
  // The spring at the far end of a line has the same task.
  assert.deepEqual(pressed(26,['command.return.stamp']),{zero:true,stamp:true})
})
// scripts/parts.js takes out every one of them. Here one of each kind goes.
const kind=p=>p.split('.').slice(0,2).join('.')
const mine=[...parts].filter(p=>/^(supervisor|command)\./.test(p)).filter((p,i,l)=>l.findIndex(q=>kind(q)===kind(p))===i)
test('removing one part of each kind stops or changes the run',()=>{
  assert.ok(mine.length>35)
  assert.deepEqual(mine.filter(unnoticed),[])
})
test('studs, beams, feelers and lugs are drawn as the solver reads them',()=>{
  const {engine}=fixture(),stats={}
  for(const id of Object.keys(cases)){
    const [m,cycle]=find(id)
    for(const phi of [0,7.5,12,120,331,342,354]){
      m.seek(cycle*360+phi);engine.update(m,true,'engine');engine.root.updateMatrixWorld(true)
      assert.doesNotThrow(()=>inspectSupervisor(engine,m,m.view,stats),id+' '+phi)
    }
  }
  assert.ok(stats.studs>30&&stats.knives>600)
})
test('a pilot which hangs in the air or passes through its plate is noticed',()=>{
  const {engine}=fixture()
  for(const [id,name] of [['left operand','Home'],['Mill','Early']]){
    const [m,cycle]=find(id),stats={}
    const show=phi=>{m.seek(cycle*360+phi);engine.update(m,true,'engine');engine.root.updateMatrixWorld(true)}
    const check=()=>inspectSupervisor(engine,m,m.view,stats),pilot=engine.barrelDrive.parts.get(name+' pilot')
    // Held up, then down on its rail while the order is already withdrawn.
    show(0);assert.doesNotThrow(check);assert.equal(stats.fallen??0,0)
    for(const phi of [120,354]){show(phi);assert.doesNotThrow(check)}
    assert.equal(stats.fallen,2)
    show(120);pilot.position.y+=2;engine.root.updateMatrixWorld(true)
    assert.throws(check,new RegExp(name+' pilot stands'))
  }
})
