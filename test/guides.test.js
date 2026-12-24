// The programmes in the Programming Guide. Each is worked out on paper for
// the reader, so the engine has to agree with every step of it.
import {test} from 'node:test'
import assert from 'node:assert/strict'
import {existsSync,readFileSync} from 'node:fs'
import {Machine,readout} from '../core/machine.js'
import {columns} from '../core/program.js'
import {punchNumber} from '../core/number.js'
import {holes,line,plain,read,rehearse,walk,write} from '../ui/programmes.js'

const file=name=>readFileSync(new URL('../ui/'+name,import.meta.url),'utf8')
const primer=file('programming-guide.html'),field=file('field-guide.html')
const plainText=t=>t.replaceAll('&lt;','<').replaceAll('&gt;','>').replaceAll('&amp;','&')
const lessons=[...primer.matchAll(/<pre data-run data-prints="([^"]*)">([\s\S]*?)<\/pre>/g)].map(([,prints,text])=>({prints,text:plainText(text)}))

assert.equal(lessons.length,primer.split('data-run').length-1)
assert.ok(lessons.length>=12)
for(const {prints,text} of lessons){
  const p=read(text)
  test(p.name+' does on the engine what the guide shows',()=>{
    assert.equal(rehearse(p).problem,'')
    const m=new Machine({cards:p.cards,numberCards:p.numbers.map(([id,v])=>punchNumber(id,v)),cardLimit:1000})
    const steps=[...walk(p)],figure=x=>line(x).trim().replace(/^(-?)0*(?=\d)/,'$1')
    assert.equal(steps.filter(s=>s.printed!==null).map(s=>plain(s.x).replace('−','-')).join(' '),prints)
    for(const [i,s] of steps.entries()){
      while(!m.done&&m.trace.length<=i)m.step('cycle')
      assert.equal(m.trace.length,i+1)
      const row=m.trace.at(-1)
      assert.equal(row.number,s.card.number)
      assert.equal(row.left,figure(s.left.x));assert.equal(row.right,figure(s.right.x));assert.equal(row.result,figure(s.x))
      for(const id of columns)assert.equal(readout(m.axes['V'+id]),figure(s.after[id]),'V'+id+' after card '+s.card.number)
      // The accumulator is handed on before the next card.
      assert.equal(Number(readout(m.axes.A)),0)
    }
    m.run()
    assert.equal(m.trace.length,steps.length)
    assert.deepEqual(m.printer.lines,steps.filter(s=>s.printed!==null).map(s=>s.printed))
  })
}
test('remarks on numbers survive being written out and read back',()=>{
  for(const {text} of lessons){const p=read(text);assert.deepEqual(read(write(p)).numbers,p.numbers)}
})
test('the instruction set names every order',()=>{
  const list=primer.slice(primer.indexOf('class="prog-set"'),primer.indexOf('</details>'))
  for(const [word] of Object.values(holes))assert.ok(list.includes('<code>'+word+'</code>'),word)
})
test('every picture of the guides exists and is described',()=>{
  const pictures=[...(field+primer).matchAll(/<img [^>]*>/g)].map(([t])=>t)
  assert.ok(pictures.length>=8)
  for(const t of pictures){
    assert.ok(existsSync(new URL('../public/'+t.match(/src="([^"]+)"/)[1],import.meta.url)),t)
    assert.match(t,/alt="[^"]{20,}"/)
  }
})
