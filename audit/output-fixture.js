// [CONCEIVED] The sign and output sweeps manually set the registers
// for isolated strokes. Hand-set the corresponding key and barrel flat
// too, then use the production latch, interlock and successor motion.
import {readComb,studs,barrelTurn} from '../core/barrel.js'
import {keyTravel,operators} from '../core/operation.js'
import {pressed} from '../core/command.js'
import {free} from '../core/keys.js'
import {inserted} from '../core/spacers.js'

export function setOutputStroke(m,stroke){
  const bank=stroke.rounding?.which??stroke.reading?.which
  const op=bank==='Q'?'/':bank==='P'?'*':stroke.choice?.op??stroke.reading?.op??'+'
  const track={signs:operators.indexOf(op)+1,guard:bank==='P'?14:24,add:25,zero:26,stamp:27}[stroke.kind]
  m.serviceKeys=Array.from(operators,key=>key===op?keyTravel:0)
  m.barrel=readComb(track,studs[track])
  stroke.barrel=barrelTurn(m.barrel,m.serviceKeys,false)
  // The rails which the plungers let in, with the bolt armed the turn before.
  const kept={...stroke.rounding&&{round:true},...stroke.result&&{minus:true}}
  stroke.rails=inserted(free(pressed(track)),kept)
  if(stroke.reading)stroke.reading.rails=stroke.rails
  m.sequence=[stroke].values()
  m.done=false
  m.next()
}
