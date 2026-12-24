// [CONCEIVED] Four feelers each meet one Mill selector key. The perforations
// are consumed only by the common press solver.
import {MechanicalFault} from './fault.js'
import {keyDrive} from './card-drive.js'
import {readerFrame,pressStop} from './variable.js'

export const operators='+-*/'
export const operationGrid=[-13,-4,5,14].map(x=>({x,y:-4}))
export const keyTravel=2.8
const neutral=()=>[0,0,0,0]
export const punchOperation=card=>Array.from(operators,op=>op===card.op)
export function prepareOperation(card,prior,previous,remove=[],step=1,length=25){
  return {bank:'operation',number:card.number,prior,step,length,holes:punchOperation(card),remove,offset:0,
    previous:previous?[...previous.keys]:neutral()}
}
function jam(phi,id,reason){
  throw new MechanicalFault(phi,'operation.'+id,'Mill selector',reason,'interlock')
}
const lost=(p,k)=>p.remove.length>0&&p.remove.includes('operation.'+k)
// The complete engine never has two keys in, or none. A faulty one may. The
// fourth gauge of the barrel then stops at the first pin in its way, which
// belongs to the last of the keys.
function selected(p,keys,phi){
  if(p.remove.length)return operators[keys.lastIndexOf(keyTravel)]??null
  if(keys?.length!==4||keys.some(x=>x!==0&&x!==keyTravel)||keys.filter(Boolean).length!==1)
    jam(phi,'keys','Exactly one operation key must seat')
  return operators[keys.indexOf(keyTravel)]
}
export function operationFrame(p,phi,f=readerFrame(p,phi,operationGrid)){
  // The latch rises clear before the reset rail returns the previous dog.
  const {lift,reset:comb}=keyDrive(p,phi),reset=lost(p,'reset')?0:comb
  // A bar which never rose keeps the old dog in and every other dog out.
  // Without the bar nothing holds a key once its pin has gone: the levers
  // which feel its far end push it home.
  const barless=lost(p,'keeper'),barred=p.remove.length>0&&!barless&&keyDrive(p,30).lift!==1
  const swept=barred||lost(p,'reset')?0:phi<45?reset:keyDrive(p,45).reset
  const keys=f.tips.map((tip,i)=>{
    if(lost(p,'key.'+i))return 0
    // The cap reaches the wing after 8.5 mm. A blank arrests the pin
    // 0.63 mm short of it. Quantise only the fully seated end contact.
    const pushed=barred||lost(p,'wing.'+i)?0:Math.min(keyTravel,Math.max(0,tip-8.5))
    const old=Math.max(0,p.previous[i]-swept)
    return Math.max(old,pushed,phi>=270&&!barless?p.keys?.[i]??0:0)
  })
  return {...f,keys,lift,reset}
}
export function operationStop(p,phi,variable){
  if(variable&&(p.prior!==variable.prior||p.number!==variable.number))
    jam(phi,'card','Operation and variable cards out of step')
  const f=pressStop(p,phi,operationGrid)
  const {keys,lift,reset}=operationFrame(p,phi,f)
  const whole=!p.remove.length
  if(phi===45){
    if(whole&&keys.some(Boolean))jam(phi,'keys','Previous key still held')
    p.neutral=true
  }
  if(phi>=60&&!p.neutral)jam(phi,'keys','Index before operation release')
  if(phi===255){
    if(reset!==0)jam(phi,'comb','Operation bank obstructed')
    selected(p,keys,phi)
  }
  if(phi===270){
    if(lift)jam(phi,'bar','Unseated keeper')
    if(whole&&keys.some((x,i)=>!!x!==p.held[i]))jam(phi,'keys','Key missed its pin')
    p.keys=keys
    p.locked=selected(p,keys,phi)
  }
  if(phi===330||phi===360){
    // Whatever the levers to the barrel find now is what they pass on.
    if(!whole)p.locked=selected(p,p.keys=keys,phi)
    if(selected(p,p.keys,phi)!==p.locked)jam(phi,'keys','Retained operation moved')
    if(!p.withdrawn||!f.locked||lift||keys.some((x,i)=>x!==p.keys?.[i]))
      jam(phi,'keys','Operation key released during withdrawal')
    if(phi===360){
      p.ready=true
      readOperation(p,phi)
    }
  }
}
export function readOperation(p,phi=0){
  if(!p?.ready)jam(phi,'keys','No retained operation')
  const op=selected(p,p.keys,phi)
  if(op!==p.locked)jam(phi,'keys','Retained operation moved')
  return op
}
// What the rods to the barrel feel. A rod whose foot has come off its key
// stays at home.
export const outputs=p=>p?.keys&&p.remove.length?p.keys.map((x,i)=>lost(p,'output.'+i)?0:x):p?.keys
