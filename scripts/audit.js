// [CONCEIVED] Reproducible sweep of the registered assembly, independent of
// playback speed. Include exact contact transitions between regular samples.
import {Bench} from '../core/bench.js'
import assert from 'node:assert/strict'

const cases=[
  ['099999','+','000001','100000'],
  ['100000','-','000001','099999'],
  ['009090','+','001010','010100'],
  ['123456','+','234321','357777'],
  ['000000','+','999999','999999'],
  ['999999','-','999999','000000']
]
const grid=Array.from({length:3601},(_,i)=>i/10)
let samples=0,checks=0
for(const [left,op,right,expected] of cases){
  for(const restore of [false,true]){
    const b=new Bench({left,op,right,restore})
    const angles=[...new Set([...grid,...b.stops])].sort((a,b)=>a-b)
    let frame
    for (const phi of angles){
      frame=b.solve(phi)
      assert.ok(!frame.bail||frame.rows.every(r=>!r.incoming&&!r.wire&&!r.bridge))
      checks+=frame.inspection.contacts
      samples++
    }
    const digits=name=>frame.rows.map(row=>row[name]).reverse().join('')
    assert.equal(digits('outputDigit'),expected)
    assert.equal(digits('inputDigit'),restore?right:'000000')
    assert.ok(frame.rows.every(r=>r.locked&&!r.latched&&!r.warningSet&&!r.carry&&!r.travel))
    console.log(left,op,right,'=',expected,restore?'restore':'clear','OK')
  }
}
console.log(samples,'sampled poses,',checks,'required contact and registration checks passed')
