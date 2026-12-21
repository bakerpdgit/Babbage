import test from 'node:test'
import assert from 'node:assert/strict'
import {Bench} from '../core/bench.js'
import {sceneAudit,gap,candidates,tolerance} from '../audit/scene.js'
import {sweep} from '../audit/sweep.js'
import {resolve} from '../audit/contacts.js'

test('different bodies clear one another throughout complete carry and borrow strokes',()=>{
  for(const [op,left] of [['+','099999'],['-','100000']]){
    const checks=new Set()
    const parts=sweep({op,left,right:'1',restore:true},{
      step:4,visit(a,b,start,end,f,A,B,oldA,oldB){
        const method=resolve(a,b,f,oldA,oldB)
        if(method==='unresolved'||method==='overlap')
          assert.fail([method,op,a.id,b.id,start,end].join(' '))
        checks.add(method)
      }
    })
    assert.deepEqual([...checks].sort(),['follower','linked','profile','teeth'])
    assert.ok(parts.length>1000)
    assert.ok(parts.some(p=>p.body==='belt'))
    for(const p of parts)if(p.moved)assert.notEqual(p.body,'frame',p.id)
  }
})

test('stationary fittings and rigid mountings fail closed on unregistered motion',()=>{
  const b=new Bench({op:'+',left:'099999',right:'1'})
  for(const body of ['frame','shaft']){
    const scene=sceneAudit()
    const parts=scene.pose(b.solve(0))
    const leaf=parts.find(s=>s.body===body)
    leaf.mesh.position.y+=.5
    assert.throws(()=>scene.pose(b.solve(180)),body==='frame'?/Unregistered/:/Nonrigid/)
  }
})

test('an unbored camshaft bearing must be caught even with the shaft fully inside',()=>{
  const scene=sceneAudit(),parts=scene.pose(new Bench({op:'+',left:'0',right:'0'}).solve(0))
  const axle=parts.find(s=>s.body==='camshaft'&&s.c>50)
  const bearing=parts.find(s=>s.body==='frame'&&s.role==='camshaft'&&s.bore>2&&s.r===4)
  assert.ok(gap(axle,bearing)>.1)
  assert.ok(gap(axle,{...bearing,bore:0})<-1.99)
})

test('a thin fixed obstacle between clear endpoints fails the swept check',()=>{
  const slider={id:'one',role:'one',body:'one',index:0,axis:-1,x:0,y:0,z:0,a:.1,b:.5,c:.5}
  const stop={...slider,id:'two',role:'two',body:'frame',index:1,x:2,a:.02}
  const end={...slider,x:4}
  const swept={...slider,x:2,a:2.1}
  assert.ok(gap(slider,stop)>0&&gap(end,stop)>0)
  let hits=0
  candidates([swept,stop],(a,b)=>{
    assert.ok(gap(a,b)<-tolerance)
    assert.equal(resolve(end,stop,{},slider,stop),'unresolved')
    hits++
  })
  assert.equal(hits,1)
})

test('a drive pair cannot mask penetration or slip by sharing a contact label',()=>{
  const s={axis:-1,x:0,y:0,z:0,a:1,b:1,c:1,role:'lug.1',body:'rack.1'}
  const t={...s,x:2,role:'hook.1',body:'dog.1'}
  assert.equal(resolve({...s,x:2},{...t,x:4},{},s,t),'linked')
  assert.equal(resolve({...s,x:2},{...t,x:3.9},{},s,t),'overlap')
  assert.equal(resolve({...s,x:2},{...t,x:4.1},{},s,t),'unresolved')
})
