import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine,readout} from '../core/machine.js'
import {interlock, timing, sense} from '../core/kinematics.js'
import {carriagePose} from '../core/carriage.js'

test('five anticipated carries engage together, only one primary warning',()=>{
  const m=new Machine({mode:'carry'}).advance(180)
  assert.equal(readout(m.axes.A,0),'099990')
  assert.deepEqual(m.stroke.warnings,[true,false,false,false,false,false])
  m.advance(75)
  assert.deepEqual(m.stroke.sectors,[false,true,true,true,true,true])
  m.advance(15)
  assert.equal(m.view.wires,0)
  m.advance(22.5)
  assert.deepEqual(m.view.dest,[10,9.5,9.5,9.5,9.5,0.5])
  assert.equal(readout(m.run().axes.A,0),'100000')
})
test('borrow through zero, independent carries, no carry and overflow',()=>{
  for(const [op,left,right,result] of [['-','100000','1','099999'],['+','009090','001010','010100'],['+','111111','222222','333333']]){
    const m=new Machine({mode:'carry',op,left,right}).run()
    assert.equal(readout(m.axes.A,0),result)
    assert.equal(readout(m.axes.I,0),'000000')
  }
  assert.throws(()=>new Machine({mode:'carry',left:'999999'}).run(),/overflow/)
  assert.deepEqual(sense([0,9,9],[true,false,false],1).runUp,true)
})
test('pinions stay in mesh on forward drive, release, carry and return',()=>{
  for(const op of ['+','-']){
    const m=new Machine({mode:'carry',left:'499999',right:'123459',op})
    for(let i=0;i<=360;i++){
      const view=carriagePose(m)
      assert.ok(Math.abs(view.gap)<1e-8)
      assert.ok(!(view.wires && view.carry))
      if(view.engaged) for(const r of view.rows){
        const drive=view.reverse?r.idler:r.front-Math.PI/10
        assert.ok(Math.abs(Math.sin((drive-r.output)*5))<1e-10)
      }
      m.advance(1)
    }
  }
})
test('reject impossible coupling combinations',()=>{
  const t=timing(90,'add')
  for(const patch of [{clutch:0},{returnClutch:1},{wires:1,carry:0.3},{index:0.5}])
    assert.throws(()=>interlock({...t,...patch}))
})
