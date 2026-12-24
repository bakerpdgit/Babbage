import assert from 'node:assert/strict'
import test from 'node:test'
import {pacer,steps} from '../geometry/picture.js'

// A screen of 60 frames a second. A frame which takes too long waits for the
// next tick, so late work shows as gaps of two ticks.
const tick=1000/60
function play(p,cost,seconds,from=0){
  let now=from,spent=0
  const seen=[]
  while(now-from<seconds*1000){
    spent+=cost(p.step)
    const ticks=Math.max(1,Math.ceil(spent/tick-1e-9))
    const dt=ticks*tick
    spent=Math.max(0,spent-dt);now+=dt
    p.frame(dt,now);seen.push(p.step)
  }
  return {now,seen}
}
const cost=step=>[29,24,21,17.5,15,13][step]

test('the picture is made coarser only until every tick has its frame',()=>{
  const p=pacer();p.look('engine')
  const {seen}=play(p,cost,12)
  assert.equal(p.step,4)
  assert.ok(seen.every((s,i)=>!i||s>=seen[i-1]))
  assert.ok(seen.indexOf(4)*tick<6000)
})
test('a quick card keeps the best picture',()=>{
  const p=pacer();p.look('engine')
  play(p,()=>6,20)
  assert.equal(p.step,0)
})
test('a finer picture is tried less and less often once it proves too slow',()=>{
  const p=pacer();p.look('engine')
  const {seen}=play(p,cost,600)
  const tries=seen.filter((s,i)=>i&&s<seen[i-1]).length
  assert.ok(tries>=2&&tries<=6,tries+' tries in ten minutes')
})
test('the picture recovers when the card has time again, and each view keeps its own',()=>{
  const p=pacer();p.look('engine')
  const {now}=play(p,step=>cost(step)*1.4,20)
  assert.equal(p.step,steps.length-1)
  play(p,()=>5,200,now)
  assert.equal(p.step,0)
  p.look('mill');assert.equal(p.step,0)
  play(p,cost,20,1e6);const mill=p.step
  p.look('engine');assert.equal(p.step,0)
  p.look('mill');assert.equal(p.step,mill)
})
test('a slower screen is not mistaken for a slow card',()=>{
  const p=pacer();p.look('engine')
  for(let i=0;i<900;i++)p.frame(20,20*i)
  assert.equal(p.step,0)
})
