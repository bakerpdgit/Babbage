// [CONCEIVED] The last four feelers each meet one Mill selector key.
// The perforations are consumed only by the common press solver.
import {MechanicalFault} from './fault.js'
import {rise} from './control-train.js'
import {readerFrame,pressStop} from './variable.js'

export const operators='+-*/'
export const operationGrid=[
  ...Array.from({length:6},(_,i)=>({x:-21,y:4.5-i*3.45})),
  ...[-13,-4,5,14].map(x=>({x,y:-4}))
]
export const keyTravel=2.8
const neutral=()=>[0,0,0,0]
export function punchOperation(card){
  return operationGrid.map((_,i)=>i<6?!!(card.number&(1<<i)):operators[i-6]===card.op)
}
export function prepareOperation(card,prior,previous,remove=[]){
  return {bank:'operation',number:card.number,prior,holes:punchOperation(card),remove,offset:0,
    previous:previous?[...previous.keys]:neutral()}
}
function jam(phi,id,reason){
  throw new MechanicalFault(phi,'operation.'+id,'Mill selector',reason,'interlock')
}
function need(p,phi,id){
  if(p.remove.includes('operation.'+id))jam(phi,id,'Operation linkage disconnected')
}
function selected(keys,phi){
  if(keys?.length!==4||keys.some(x=>x!==0&&x!==keyTravel)||keys.filter(Boolean).length!==1)
    jam(phi,'keys','Exactly one operation key must seat')
  return operators[keys.indexOf(keyTravel)]
}
export function operationFrame(p,phi,f=readerFrame(p,phi,operationGrid)){
  // The latch rises clear before the reset rail returns the previous dog.
  const lift=rise(phi,0,15)*(1-rise(phi,255,270))
  const reset=keyTravel*rise(phi,15,30)*(1-rise(phi,30,55))
  const keys=f.tips.slice(6).map((tip,i)=>{
    // The cap reaches the wing after 8.5 mm. A blank arrests the pin
    // 0.63 mm short of it. Quantise only the fully seated end contact.
    const pushed=Math.min(keyTravel,Math.max(0,tip-8.5))
    const old=phi<30?Math.max(0,p.previous[i]-reset):0
    return Math.max(old,pushed,phi>=270?p.keys?.[i]??0:0)
  })
  return {...f,keys,lift,reset}
}
export function operationStop(p,phi,variable){
  if(variable&&(p.prior!==variable.prior||p.number!==variable.number))
    jam(phi,'number','Operation and variable cards out of step')
  const f=pressStop(p,phi,operationGrid)
  const {keys,lift,reset}=operationFrame(p,phi,f)
  if(phi===15)need(p,phi,'release')
  if(phi===30){
    need(p,phi,'reset')
    if(keys.some(Boolean)||reset!==keyTravel||lift!==1)jam(phi,'reset','Previous key still held')
    p.neutral=true
  }
  if(phi>=60&&!p.neutral)jam(phi,'reset','Index before operation release')
  if(phi===255){
    need(p,phi,'guides')
    if(lift!==1||reset!==0)jam(phi,'keeper','Operation bank obstructed')
    for(let i=0;i<4;i++){
      need(p,phi,'wing.'+i)
      need(p,phi,'key.'+i)
    }
    selected(keys,phi)
  }
  if(phi===270){
    need(p,phi,'keeper')
    if(lift)jam(phi,'keeper','Unseated keeper')
    const number=p.held.slice(0,6).reduce((n,on,i)=>n+Number(on)*(1<<i),0)
    if(number!==p.number||variable&&p.held.slice(0,6).some((b,i)=>b!==variable.held[i]))jam(phi,'number','Operation and variable cards out of step')
    if(keys.some((x,i)=>!!x!==p.held[i+6]))jam(phi,'keys','Key missed its pin')
    p.keys=keys
    p.locked=selected(keys,phi)
  }
  if(phi===330||phi===360){
    if(selected(p.keys,phi)!==p.locked)jam(phi,'keys','Retained operation moved')
    if(!p.withdrawn||!f.locked||lift||keys.some((x,i)=>x!==p.keys?.[i]))
      jam(phi,'keeper','Operation key released during withdrawal')
    if(phi===360){
      p.ready=true
      readOperation(p,phi)
    }
  }
}
export function readOperation(p,phi=0){
  if(!p?.ready)jam(phi,'keeper','No retained operation')
  const op=selected(p.keys,phi)
  if(op!==p.locked)jam(phi,'keys','Retained operation moved')
  if(p.remove.length){
    need(p,phi,'keeper')
    need(p,phi,'key.'+operators.indexOf(op))
    need(p,phi,'output.'+operators.indexOf(op))
  }
  return op
}
