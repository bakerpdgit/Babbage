import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fixture} from '../audit/transmission.js'
import {inspectSpacers,cases,find,joint,bankOf} from '../audit/spacers.js'
import {collect,clashes} from '../audit/install.js'
import {classify} from '../audit/parts.js'
import {least,trial,work} from '../audit/decks.js'
import {parts} from '../core/parts.js'
import {rails,fingers,bails,inserted,remaining,carried} from '../core/spacers.js'
import {free} from '../core/keys.js'
import {cuts,profile} from '../core/heads.js'
import {steepest} from '../core/cam-cut.js'

const mine=[...parts].filter(p=>p.startsWith('spacers.'))
const entry=t=>t.cycle+' '+t.number+':'+t.result
function outcome(make,remove,like){
  const m=make({remove}),limit=like?like.cycle+60:5000
  try{while(!m.done&&m.cycle<limit)m.step('cycle')}catch(e){return {text:e.message,part:e.part}}
  const lines=m.trace.map(entry)
  return {text:m.cycle+lines.join(),lines,cycle:m.cycle}
}
test('no timing disc and no disc of a bail is too steep for a finger',()=>{
  const used=new Set(Object.values(fingers).map(f=>f.law))
  for(const id of used){
    let worst=0
    for(let k=0;k<720;k++)worst=Math.max(worst,Math.atan(Math.abs(profile(id,(k+1)%720)-profile(id,(k+719)%720))/(profile(id,k)*Math.PI/180)))
    assert.ok(worst*180/Math.PI<31.2,id+' '+worst)
  }
  for(const id of Object.keys(bails.laws))assert.ok(steepest(bails,id)<31,id+' '+steepest(bails,id))
})
test('every rail is out while the next command drops, and no disc rises over a moving finger',()=>{
  for(const {bail,laws} of Object.values(rails)){
    if(bail==='bolts'){
      // An armed bolt stays in while the command changes and is fetched back later.
      const [a,,,d]=cuts.bolt
      assert.ok(bails.follow(bail,d)===0&&bails.follow(bail,222)===1&&bails.follow(bail,273)===1)
      for(let phi=285;phi<570;phi+=.5)assert.equal(bails.follow(bail,phi%360),0,'bolts '+phi)
      assert.equal(a,0);continue
    }
    for(let phi=353;phi<365;phi+=.5)assert.ok(bails.follow(bail,phi%360)===1||bail==='late'&&phi<355,bail+' '+phi)
    for(const law of Object.values(laws)){
      const [a,,,d]=cuts[law],[from,to]=bail==='late'?[255,343]:[22,338]
      assert.ok(a>=from&&d<=to,law+' works while the '+bail+' bail moves')
    }
  }
})
test('two movements of one part of the Mill are never coupled together',()=>{
  assert.throws(()=>inserted({...free({}),testJ:true,Pdraw:true}),{part:'spacers.rail.testJ'})
  assert.throws(()=>inserted({...free({}),Adraw:true,Areturn:true}),/coupled at once/)
  // A bail which fails to push leaves its rails in for the next command.
  const set=inserted({Pdraw:true}),kept=remaining(set,null,['spacers.cam.early'])
  assert.deepEqual(kept,{Pdraw:true});assert.deepEqual(remaining(set),{})
  assert.throws(()=>inserted({Preturn:true},kept),/coupled at once/)
})
test('a finger out of line, a lost disc and a lost spring each show at the plunger',()=>{
  const p=(remove=[],set=['Pdraw'])=>({remove,rails:Object.fromEntries(set.map(id=>[id,true]))})
  assert.equal(carried(p(),'P.draw',90),1);assert.equal(carried(p([],[]),'P.draw',90),0)
  for(const k of ['cam','finger','plunger'])assert.equal(carried(p(['spacers.'+k+'.P.draw']),'P.draw',90),0)
  assert.equal(carried(p(['spacers.spring.P.draw'],[]),'P.draw',300),1)
})
test('a stop bolt left up is refused before the racks reach it',()=>{
  const p={socket:'round',rails:{guardQ:true,round:true}}
  assert.deepEqual(remaining(p.rails,p),{round:true});assert.deepEqual(remaining(p.rails,{}),{})
  assert.deepEqual(inserted(free({write:true}),{round:true}),{Areturn:true,round:'armed',minus:true})
  // Without its bail the bolt is still up one turn later.
  const used=inserted(free({write:true}),{round:true}),stuck=remaining(used,null,['spacers.lever.bolts'])
  assert.deepEqual(stuck,{round:true});assert.deepEqual(remaining(used),{})
  assert.throws(()=>inserted(free({operand:true,write:true}),stuck),{part:'finish.stop'})
})
const decks=[least,trial,work].map(make=>({make,good:outcome(make,[])}))
test('every spacer is missed through its motion, not by its name',()=>{
  assert.equal(mine.length,294)
  const kind=p=>p.split('.').slice(0,2).join('.')
  for(const p of mine.filter((p,i)=>mine.findIndex(q=>kind(q)===kind(p))===i)){
    let r=null
    for(const {make,good} of decks){r=outcome(make,[p],good);if(r.text!==good.text)break;r=null}
    assert.ok(r,p+' was not missed');assert.notEqual(r.part,p,p+' was missed by name')
  }
})
test('every solid moves with the part it is registered as',()=>{
  const {engine}=fixture(),drawn=new Set()
  for(const b of ['reader','rear'])bankOf(engine,b).root.traverse(o=>{
    if(!o.isMesh)return
    const c=classify('spacers',o.name),body=o.userData.group
    assert.ok(c,o.name)
    assert.deepEqual(c.kind==='fixed'?['fixed']:c.ids,[body==='fixed'?body:'spacers.'+body],o.name)
    if(c.ids[0])drawn.add(c.ids[0])
  })
  assert.deepEqual(mine.filter(p=>!drawn.has(p)),[])
})
test('fingers, rails and bails are drawn as the solver reads them',()=>{
  const {engine}=fixture(),stats={}
  for(const id of Object.keys(cases)){
    const [m,cycle]=find(id)
    for(const phi of [0,13,60,165,232,247,290,310,342,350]){
      m.seek(cycle*360+phi);engine.update(m,true,'engine');engine.root.updateMatrixWorld(true)
      assert.doesNotThrow(()=>inspectSpacers(engine,m,stats),id+' '+phi)
    }
  }
  assert.equal(stats.plungers,10*Object.keys(cases).length*60);assert.ok(stats.fingers>500,String(stats.fingers))
})
test('a finger out of its fork and a rail in the way are noticed',()=>{
  const {engine}=fixture(),[m,cycle]=find('divisor from P'),set=collect(engine,engine.heads.spacers.root)
  m.seek(cycle*360+90);engine.update(m,true,'engine')
  const finger=engine.heads.spacers.parts.get('Finger P.draw')
  finger.position.x-=1;engine.root.updateMatrixWorld(true)
  assert.throws(()=>inspectSpacers(engine,m),/Finger P.draw in its fork/)
  assert.ok(clashes(set,joint).size)
})
