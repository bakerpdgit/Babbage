// The programme library: its text, its rehearsal on paper, and each example
// run on the engine itself.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine} from '../core/machine.js'
import {noteG,columns} from '../core/program.js'
import {punchNumber} from '../core/number.js'
import {examples,blank,read,write,rehearse,line} from '../ui/programmes.js'

const run=p=>new Machine({cards:p.cards,numberCards:p.numbers.map(([id,v])=>punchNumber(id,v)),cardLimit:1000}).run()
const whole=lines=>lines.map(Number)
const wanted={
  'Count down from 10':[10,9,8,7,6,5,4,3,2,1,0],
  'Fibonacci numbers':[1,1,2,3,5,8,13,21,34,55,89,144,233,377,610,987],
  'Squares by differences':Array.from({length:20},(_,i)=>(i+1)**2),
  'Primes from x² + x + 41':Array.from({length:20},(_,x)=>x*x+x+41),
  'Factorials':[1,2,6,24,120,720]
}
for(const p of examples)test(p.name+' prints the same on the engine as on paper',()=>{
  const paper=rehearse(p),m=run(p)
  assert.equal(paper.problem,'')
  assert.deepEqual(m.printer.lines,paper.lines)
  assert.equal(m.trace.length,paper.results.length)
  if(wanted[p.name])assert.deepEqual(whole(paper.lines),wanted[p.name])
})
test('the last lines of the other examples are right',()=>{
  const last=(name,i=-1)=>Number(rehearse(examples.find(p=>p.name===name)).lines.at(i))
  assert.ok(Math.abs(last('Square root of 2',-2)-Math.SQRT2)<2e-13)
  assert.ok(Math.abs(last('The number e')-Math.E)<1e-12)
  assert.ok(Math.abs(last('Money at 5 per cent')-100*1.05**10)<1e-11)
})
test('a programme survives being written out and read back',()=>{
  for(const p of [...examples,read(blank),{name:'Note G',numbers:[[1,'1'],[2,'2'],[3,'4']],cards:noteG()}]){
    const {name,numbers,cards}=read(write(p))
    assert.equal(name,p.name);assert.deepEqual(numbers,p.numbers)
    assert.deepEqual(cards.map(({description,...c})=>({...c,control:[...c.control].sort()})),p.cards.map(({description,...c})=>({...c,control:[...c.control].sort()})))
  }
})
test('the paper rehearsal agrees with the engine on Note G',()=>{
  const numbers=[[1,'1'],[2,'2'],[3,'4'],[21,'0.1666666666667'],[22,'-0.0333333333333'],[23,'0.0238095238095']],cards=noteG({corrected:true})
  const m=new Machine({corrected:true}).run(),paper=rehearse({numbers,cards})
  assert.equal(paper.problem,'')
  assert.deepEqual(paper.lines,m.printer.lines)
  assert.equal(paper.results.length,m.trace.length)
  const F=13,value=({digits,sign})=>BigInt(sign)*digits.reduceRight((s,d)=>s*10n+BigInt(d),0n)
  assert.equal(line(value(m.axes.V24)),paper.lines.at(-1))
  assert.ok(columns.includes(24)&&F)
})
test('mistakes are named with their line',()=>{
  const card=(a,b='V1 + V2 → V6')=>'Numbers\nV1 = 1\nCards\n'+a+'\n'+b
  const says=(text,re)=>assert.throws(()=>read(text),re)
  says(card('V1 + V14 → V4'),/^Error: Line 4: “V14” is not a Store column/)
  says(card('V1 + V2 → V1'),/Line 4: V1 receives the result.*V1c/)
  says(card('V1 plus V2'),/Line 4: Write a card as/)
  says(card('V1 + V2 → V4 ; jump'),/Unknown order “jump”/)
  says(card('V1 + V2 → V4 ; repeat unless zero'),/needs a card marked “repeat from here”/)
  says('Numbers\nV1 = 1234\nCards\n',/Line 2: Use up to 3 figures/)
  says('V1 = 1',/Line 1: Expected/)
  says('Cards\nV1 + V2 → V4\nV1 + V2 → V5',/at least one number/)
})
test('the rehearsal foresees what would stop the engine',()=>{
  const deck=(...cards)=>read('Numbers\nV1 = 1\nV2 = 999\nCards\n'+cards.join('\n'))
  const both=(p,re,engine)=>{assert.match(rehearse(p).problem,re);assert.throws(()=>run(p),engine)}
  both(deck('V1 + V2c → V4','V1 + V5 → V4 ; stop'),/Card 1: The result needs more than 3 figures/,/./)
  both(deck('V1 + V3 → V4','V1 + V5 → V4 ; stop'),/Card 2: V4 still holds a number/,/V4 must be cleared/)
  both(deck('V1 ÷ V3 → V4','V1 + V5 → V4 ; stop'),/Card 1: Division by zero/,/./)
  assert.match(rehearse(deck('V1c + V3 → V1','V1c + V3 → V1')).problem,/still running after 1000 cards/)
})
