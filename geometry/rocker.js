// [CONCEIVED] The run rocker of the backing gear, and the reversing bar which
// it works through a sheathed line. Two drawings need the same figures.
import {gear} from '../core/backing.js'

export const pivot={y:157,z:36,arm:14,face:1.5}
export const steepest=Math.atan(.2233)      // rocker against its last notch
// Tilt at which the pad touches a nose at height h, d mm from its place at
// rest. The pad leans away from a judge nose and towards a landing nose.
function tilt(d,h,towards=false){
  let a=Math.atan(d/h)
  for(let i=0;i<6;i++)a=Math.atan((d+(towards?-1:1)*pivot.face*(1/Math.cos(a)-1))/h)
  return a
}
// `from` is the rocker's side at the start of a card stroke.
export function rockerAngle(f,from=0){
  const full=j=>f.pull[j]===gear.wire
  if(f.kind==='judge'&&f.bar<gear.judge&&!Number.isInteger(f.run))
    return Math.sign(f.run)*tilt(Math.max(0,f.bar-5),13.6)
  if(f.kind==='card'&&from&&full(from>0?'landF':'landB'))
    return f.run===0?0:Math.sign(from)*Math.min(steepest,Math.max(0,tilt(gear.land-f.land,14.5,true)))
  return Math.max(-steepest,Math.min(steepest,steepest*f.run))
}
// How far the lower arm pushes the button of the line, and the bar with it.
export const buttonPush=angle=>Math.max(0,4.8*Math.tan(-angle)+1/Math.cos(angle)-1.09)
export const barSide=angle=>.5-Math.min(1,buttonPush(angle))
