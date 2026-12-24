// Saved runs of the four programmes, first recorded from commit 31e5c77.
// Values must never change. Turn counts are kept apart from them, because a
// newly mechanised action takes real strokes.
import {readFileSync,writeFileSync} from 'node:fs'
import assert from 'node:assert/strict'
import {display10} from '../core/machine.js'

export const programmes={
  published:{},
  corrected:{corrected:true},
  bootstrap:{bootstrap:true},
  'bootstrap-corrected':{bootstrap:true,corrected:true}
}
const file=new URL('./golden.json',import.meta.url)
const saved=()=>JSON.parse(readFileSync(file,'utf8'))
export const record=m=>({
  V24:display10(m.axes.V24),
  rows:m.trace.map(t=>[t.n,t.number,t.expression,t.left,t.right,t.result].join(' | ')),
  turns:m.cycle,
  ends:m.trace.map(t=>t.cycle)
})
// The paper must hold the very figures which the accumulator gave the Store.
export function checkSheet(m){
  const line=x=>(x[0]==='-'?'-':' ')+x.replace('-','').split('.').map((s,i)=>i?s:s.padStart(3,'0')).join('.')
  assert.deepEqual(m.printer.lines,m.trace.filter(t=>m.config.cards[t.number-1].control.includes('print')).map(t=>line(t.result)))
}
export function compare(name,m){
  checkSheet(m)
  const {turns,ends,...values}=saved()[name],now=record(m)
  assert.deepEqual({V24:now.V24,rows:now.rows},values,name+' values changed')
  assert.deepEqual({turns:now.turns,ends:now.ends},{turns,ends},name+' turn counts changed')
}
// Accept new turn counts only once the values have been shown to match.
export function acceptTurns(name,m){
  checkSheet(m)
  const all=saved(),now=record(m)
  assert.deepEqual({V24:now.V24,rows:now.rows},{V24:all[name].V24,rows:all[name].rows},name+' values changed')
  Object.assign(all[name],{turns:now.turns,ends:now.ends})
  writeFileSync(file,JSON.stringify(all,null,1)+'\n')
}
