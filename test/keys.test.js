import {test} from 'node:test'
import assert from 'node:assert/strict'
import {fixture} from '../audit/transmission.js'
import {proveKeys,inspectKeys,barred,crossed} from '../audit/keys.js'
import {collect,clashes} from '../audit/install.js'
import {joint} from '../audit/keys.js'
import {classify} from '../audit/parts.js'
import {least,trial,work} from '../audit/decks.js'
import {parts} from '../core/parts.js'
import {teeth,stand,allows,free,packs,answered} from '../core/keys.js'
import {rails} from '../core/spacers.js'
import {lugs,pressed} from '../core/command.js'

const mine=[...parts].filter(p=>p.startsWith('keys.'))
const entry=t=>t.cycle+' '+t.number+':'+t.result
function outcome(make,remove,like){
  const m=make({remove}),limit=like?like.cycle+60:5000
  try{while(!m.done&&m.cycle<limit)m.step('cycle')}catch(e){return {text:e.message,part:e.part}}
  return {text:m.cycle+m.trace.map(entry).join(),cycle:m.cycle}
}
const set=(c,q)=>Object.entries(free(pressed(c),q)).filter(([k,v])=>v&&k!=='bolt'&&rails[k].bail!=='bolts').map(([k])=>k).sort().join(' ')
test('each command lets in the rails of one movement',()=>{
  const like={opposed:false,less:false},far={opposed:true,less:false},swapped={opposed:true,less:true}
  assert.equal(set(6,like),'Areturn Isource');assert.equal(set(7,like),'Areturn Jsource')
  assert.equal(set(6,far),'Areturn Isource');assert.equal(set(7,far),'Adraw Jsource')
  assert.equal(set(6,swapped),'Areturn Jsource');assert.equal(set(7,swapped),'Adraw Isource')
  assert.equal(set(9,like),'Preturn');assert.equal(set(21,like),'Pdraw');assert.equal(set(8,like),'releaseJ testJ')
  assert.equal(set(13,far),'Areturn');assert.equal(set(25,like),'Areturn');assert.equal(set(26,like),'zero')
  assert.equal(set(5,like),'compare finished');assert.equal(set(22,like),'countQ');assert.equal(set(11,like),'')
  for(let c=0;c<lugs.length;c++)for(const q of [like,far,swapped])
    assert.ok(new Set(set(c,q).split(' ').filter(Boolean).map(id=>rails[id].kind)).size<2,'command '+c)
})
test('a floating blade stands at the mean of its two motions',()=>{
  const second={second:true},at=(r,q,remove)=>stand(r,q,remove)
  assert.equal(at({},{}).draw,0);assert.equal(at(second,{}).draw,.95);assert.equal(at(second,{opposed:true}).draw,1.95)
  assert.equal(at(second,{less:true}).parity,1.95);assert.equal(at({},{less:true}).parity,1)
  assert.equal(at({},{digit:false}).release,.6);assert.equal(at({},{digit:true}).release,0);assert.equal(at({divisor:true},{digit:true}).release,.95)
  // Without its arm or its wire an end stays behind. Without its spring nothing brings the blade back.
  assert.equal(at(second,{opposed:true},['keys.arm.second']).draw,1);assert.equal(at(second,{opposed:true},['keys.wire.opposed']).draw,.95)
  assert.equal(at({},{},['keys.spring.draw']).draw,1.95)
  assert.ok(!('draw' in at({},{},['keys.blade.draw'])))
})
test('the late rails wait for a digit, for the divisor or for the place wheel',()=>{
  assert.equal(answered('releaseJ',{blocked:false}),false);assert.equal(answered('releaseJ',{blocked:true}),true)
  assert.equal(answered('releaseJ',{blocked:false,divisor:true}),true)
  assert.equal(answered('releaseJ',{blocked:true,remove:['keys.wire.digit']}),false)
  assert.equal(answered('finished',{exit:0,last:false}),false);assert.equal(answered('finished',{exit:0,last:true}),true)
  assert.equal(answered('finished',{exit:1,last:false}),true);assert.equal(answered('finished',{exit:1,remove:['keys.wire.home']}),false)
})
test('the two long beams choose the cam pack and the ingress',()=>{
  assert.deepEqual(packs(pressed(9)),{fork:1,port:'I'});assert.deepEqual(packs(pressed(21)),{fork:1,port:'J'})
  assert.deepEqual(packs(pressed(10)),{fork:1,port:null});assert.deepEqual(packs(pressed(11)),{fork:-1,port:null})
  assert.equal(packs(pressed(11),['keys.arm.shift']).fork,0);assert.equal(packs(pressed(9),['keys.spring.port']).port,null)
  assert.equal(packs(pressed(9),['keys.wire.pack']).fork,0);assert.equal(packs(pressed(21),['keys.arm.subtract']).port,null)
})
const decks=[least,trial,work].map(make=>({make,good:outcome(make,[])}))
test('every key is missed through its motion, not by its name',()=>{
  assert.equal(mine.length,39)
  for(const p of mine){
    let r=null
    for(const {make,good} of decks){r=outcome(make,[p],good);if(r.text!==good.text)break;r=null}
    assert.ok(r,p+' was not missed')
    // The two beams of the control packs are themselves the parts which jam.
    if(!/^keys\.beam\.(pack|port)$/.test(p))assert.notEqual(r.part,p,p+' was missed by name')
  }
})
test('every solid moves with the part it is registered as',()=>{
  const {engine}=fixture(),drawn=new Set()
  engine.keys.root.traverse(o=>{
    if(!o.isMesh)return
    const c=classify('keys',o.name),body=o.userData.group
    assert.ok(c,o.name)
    assert.deepEqual(c.kind==='fixed'?['fixed']:c.ids,[body==='fixed'?body:'keys.'+body],o.name)
    if(c.ids[0])drawn.add(c.ids[0])
  })
  assert.deepEqual(mine.filter(p=>!drawn.has(p)),[])
})
test('the drawn blades hold back the same rails as the solver, for every command and every answer',()=>{
  const {engine}=fixture(),m=least()
  engine.update(m,true,'engine');engine.root.updateMatrixWorld(true)
  const stats=proveKeys(engine)
  assert.equal(stats.states,552);assert.equal(stats.rails,552*Object.keys(teeth).length)
  // A blade which is left behind is noticed.
  const {down}={down:id=>pressed(8)[id]?1.9:0}
  engine.keys.update({down,opposed:0,less:0,digit:1.2,home:0});engine.keys.root.updateMatrixWorld(true)
  assert.deepEqual(barred(engine,'testJ'),[]);assert.ok(allows('testJ',stand(pressed(8))))
  const blade=engine.keys.parts.get('Key blade J');blade.position.z+=1.2;blade.updateMatrixWorld(true)
  assert.deepEqual(barred(engine,'testJ'),['J']);assert.ok(crossed.testJ.length>10)
})
test('a bent beam and a blade off its plunger are noticed',()=>{
  const {engine}=fixture(),m=work(),set=collect(engine,engine.keys.root)
  while(m.barrel.command!==9)m.step('cycle')
  m.seek(m.cycle*360+90);engine.update(m,true,'engine');engine.root.updateMatrixWorld(true)
  assert.doesNotThrow(()=>inspectKeys(engine,m));assert.equal(clashes(set,joint).size,0)
  for(const [name,axis,by,why] of [['Key beam port','z',.4,/Shuttle beam/],['Key blade write','z',.4,/Blade write/],['Pack beam','x',.5,/Fork/]]){
    const o=engine.keys.parts.get(name),home=o.position[axis]
    o.position[axis]+=by;o.updateMatrixWorld(true)
    assert.throws(()=>inspectKeys(engine,m),why)
    o.position[axis]=home;o.updateMatrixWorld(true)
  }
  const blade=engine.keys.parts.get('Key blade count');blade.position.x+=3;engine.root.updateMatrixWorld(true)
  assert.ok(clashes(set,joint).size)
})
