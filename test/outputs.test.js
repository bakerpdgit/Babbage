import {test} from 'node:test'
import assert from 'node:assert/strict'
import {Machine} from '../core/machine.js'
import {readPhases,reading,readFrame,readStop,selectSign,retained} from '../core/finish.js'
import {neutral,signPosition,zeroBar,guardLever,registerDecision,stopDrive} from '../core/outputs.js'
import {fixture} from '../audit/transmission.js'
import {inspectOutputs,inspectTravel,supports} from '../audit/outputs.js'

const near=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,a+' ≠ '+b)
function sense(axes,id,op='+',remove=[],choice){
  const p=reading(axes,id,remove,op)
  for(const phi of readPhases)readStop(p,phi,axes,choice)
  return p
}

test('J selection clears the opposed yokes, seats the beam and holds until consumption',()=>{
  const {axes}=new Machine()
  for(const i of [-1,1])for(const j of [-1,1])for(const op of ['+','-','*','/']){
    axes.I.sign=i;axes.J.sign=j
    const p=reading(axes,'signs',[],op),s={kind:'signs',reading:p}
    const right=op==='-'?-j:j
    for(const phi of readPhases){
      readStop(p,phi,axes)
      const f=readFrame(p,phi),d=signPosition(s,{phi},f)
      near(d.reverse+d.direct,2*neutral)
      near(d.direct,f.slides[1])
      if(phi<30)assert.ok(d.b>Math.max(d.direct,d.reverse))
      if(phi===210)assert.throws(()=>registerDecision(p,f.slides,phi),/Unseated/)
      if(phi>=240){
        near(d.left,neutral-i*.375)
        near(d.right,neutral-right*.375)
        near(d.difference,(i-right)*.375)
      }
    }
    assert.equal(p.opposed,i!==right)
    assert.equal(selectSign(p,true),op==='*'||op==='/'?i*j:right)
    // The turn of the zero test sends the sign probes home.
    const release={kind:'zero',choice:p,rails:{zero:true}}
    for(const phi of [0,270,285,315,345,352,360]){
      const d=signPosition(release,{phi},retained(release,phi))
      if(phi<=285)near(d.right,neutral-right*.375)
      if(phi>=315)assert.ok(d.b>Math.max(d.direct,d.reverse))
      if(phi===360)near(d.selector,0)
    }
  }
})

test('any one toe clears the zero veto, multiple toes cannot increase throw',()=>{
  const {axes}=new Machine()
  axes.I.sign=-1
  const choice=sense(axes,'signs')
  for(let row=-1;row<=16;row++){
    axes.A.digits.fill(row===16?1:0)
    if(row>=0&&row<16)axes.A.digits[row]=1
    const p=sense(axes,'zero','+',[],choice)
    near(zeroBar(p.held),row<0?0:.65)
    assert.equal(p.socket,row<0?undefined:'minus')
  }
})

test('guard cables admit one interposer across the turn boundary, with no shift under load',()=>{
  const {axes}=new Machine()
  for(const id of ['P','Q'])for(let digit=0;digit<10;digit++){
    axes[id].digits[id==='P'?12:0]=digit
    const p=sense(axes,id),high=digit>=5
    near(guardLever(p.held[0]),Number(high))
    assert.equal(stopDrive({reading:p},270,false).gate,0)
    assert.equal(stopDrive({reading:p},360,false).gate,Number(high))
    const s=high?{rounding:p}:{}
    for(const phi of [0,15,30,60,165,180,195,210,225,240,360]){
      const {lift,travel,gate}=stopDrive(s,phi,false)
      near(travel,high?2*lift:0)
      if(phi>=30&&phi<=180)near(travel,high?3:0)
      if(gate>0&&gate<1)near(lift,0)
      if(phi>=240)near(gate,0)
      near(stopDrive(s,phi,true).travel,0)
    }
  }
  const p=reading(axes,'Q')
  for(const phi of readPhases.slice(0,-1))readStop(p,phi,axes)
  delete p.socket
  assert.throws(()=>readStop(p,360,axes),/Stop latch slipped/)
})

test('broken linkages block the selected path before output',()=>{
  const {axes}=new Machine()
  axes.I.sign=-1;axes.Q.digits[0]=5;axes.P.digits[12]=5;axes.A.digits[3]=1
  for(const [id,op,parts] of [
    ['signs','+',['I','J','shuttle','beam','pivot','fork','direct']],
    ['signs','-',['reverse']],
    ['zero','+',['bar','zeroReturn','zeroLine','veto',...axes.A.digits.map((_,i)=>'toe.'+i)]],
    ['P','*',['guard.P','line.P','roundTrip']],['Q','/',['guard.Q','line.Q']]
  ])for(const part of parts){
    assert.throws(()=>sense(axes,id,op,['output.'+part]),/Output linkage disconnected/,part)
  }
  for(const part of ['selector','signLine']){
    const choice=sense(axes,'signs','+',['output.'+part])
    assert.throws(()=>selectSign(choice),/Output linkage disconnected/)
  }
  for(const minus of [false,true])for(const part of ['Trip','Core','Lug']){
    const remove=['output.'+(minus?'minus':'round')+part]
    assert.throws(()=>{
      const s=minus?{stamp:true,result:sense(axes,'zero','+',remove,sense(axes,'signs'))}:
        {rounding:sense(axes,'Q','/',remove)}
      stopDrive(s,60,minus)
    },/Output linkage disconnected/,part)
  }
})

test('installed links register at contact, with visibly displaced parts rejected',()=>{
  const {engine,m}=fixture()
  inspectTravel(engine)
  for(const [kind,phi,names] of [
    ['signs',270,['Direct pin','Sign beam','J shoe','I flag','J sleeve','P conduit']],
    ['zero',180,['Toe 15','Decision bar','Zero flag','Zero sleeve']],
    ['stamp',85,['minus lug','minus core','minus output','round output']]
  ]){
    while(!m.done&&m.stroke.kind!==kind)m.step('cycle')
    assert.equal(m.stroke.kind,kind)
    m.advance(phi)
    engine.update(m,true,'engine')
    inspectOutputs(engine,m)
    assert.deepEqual(supports(engine),[])
    for(const id of names){
      const o=engine.outputs.parts.get(id)
      o.position.y+=.2
      assert.throws(()=>inspectOutputs(engine,m),Error,id)
      o.position.y-=.2
    }
  }
})
