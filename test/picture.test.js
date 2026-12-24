import assert from 'node:assert/strict'
import test from 'node:test'
import {best,ladder,pacer} from '../geometry/picture.js'

// A screen of 60 ticks a second. The page is asked for a picture at each tick,
// but not before the card has finished most of the last one.
const tick=1000/60
function play(p,cost,seconds,from=0){
  let now=from,shown=from,spent=0
  const seen=[],gaps=[]
  while(now-from<seconds*1000){
    if(p.due(now)){
      const dt=now-shown
      p.frame(dt,now);shown=now
      seen.push(p.step);gaps.push(Math.round(dt/tick))
      spent+=cost(p.step)
    }
    const ticks=Math.max(1,Math.ceil(spent/tick-1e-9))
    spent=Math.max(0,spent-ticks*tick);now+=ticks*tick
  }
  return {now,seen,gaps}
}
const cost=step=>[29,24,21,17.5,15,13][step]
// What the same card needs for a step of any ladder.
const work=scale=>([samples,share])=>scale*(samples===4?29:samples===2?24:13+8*(share-.6)/.4)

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
  assert.equal(p.step,ladder(2).length-1)
  play(p,()=>5,200,now)
  assert.equal(p.step,0)
  p.look('mill');assert.equal(p.step,0)
  play(p,cost,20,1e6);const mill=p.step
  p.look('engine');assert.equal(p.step,0)
  p.look('mill');assert.equal(p.step,mill)
})
test('a slower screen is not mistaken for a slow card',()=>{
  const p=pacer();p.look('engine')
  for(let i=0;i<900;i++){p.due(20*i);p.frame(20,20*i)}
  assert.equal(p.step,0)
})
test('at slow speeds a picture stays up longer before anything is given up',()=>{
  for(const [speed,ticks] of [[1,2],[.25,2]]){
    const p=pacer();p.look('engine',false,speed)
    const {seen,gaps}=play(p,step=>work(1)(ladder(speed)[step]),40)
    assert.deepEqual(p.grade,[...best.slice(0,2),ticks])
    // Once it has settled every picture stays up equally long.
    const settled=seen.map((s,i)=>s===1&&seen[i-1]===1?gaps[i]:ticks)
    assert.ok(settled.filter(g=>g!==ticks).length<=2)
  }
})
test('a heavy view keeps its sharpness at a quarter turn a second',()=>{
  const settle=(speed,scale)=>{
    const p=pacer();p.look('mill',false,speed)
    play(p,step=>work(scale)(ladder(speed)[step]),40)
    return p.grade
  }
  assert.deepEqual(settle(.25,1.5),[4,1,3])
  assert.deepEqual(settle(1,1.5),[0,1,2])
  assert.equal(settle(2,1.5)[1],.6)
})
test('a quick card draws every tick at any speed',()=>{
  for(const speed of [.25,1,3]){
    const p=pacer();p.look('engine',false,speed)
    const {gaps}=play(p,()=>6,20)
    assert.deepEqual(p.grade,best)
    assert.ok(gaps.slice(1).every(g=>g===1))
  }
})
test('each speed keeps its own place',()=>{
  const p=pacer(),run=(speed,from)=>play(p,step=>work(1)(ladder(speed)[step]),12,from).now
  p.look('engine',false,3);let now=run(3,0);const quick=p.step
  p.look('engine',false,.25);assert.equal(p.step,0);now=run(.25,now)
  p.look('engine',false,3);assert.equal(p.step,quick)
})
test('a chosen picture keeps its quality and only stays up longer',()=>{
  for(const quality of ['full','fine','medium','light']){
    const p=pacer(),steps=ladder(1,quality)
    p.look('engine',false,1,quality)
    play(p,()=>55,30)
    assert.deepEqual(p.grade.slice(0,2),steps[0].slice(0,2))
    assert.ok(p.grade[2]>1)
  }
  assert.deepEqual(ladder(10,'simple'),ladder(10,'full'),'the simplified engine is as sharp as the full render')
})
test('pictures which keep the parts at rest have their own place, and easier shapes start afresh',()=>{
  const p=pacer()
  p.look('engine',false,1,'full');play(p,()=>45,20)
  assert.ok(p.step>0)
  p.look('engine',false,1,'full',true);assert.equal(p.step,0)
  p.look('engine',false,1,'full');assert.ok(p.step>0)
  p.anew();p.look('engine',false,1,'full');assert.equal(p.step,0)
})
