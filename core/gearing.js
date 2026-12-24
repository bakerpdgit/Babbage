import {flankRelief} from './contact.js'
// [CONCEIVED] Millimetres, radians, external spur pairs. The input
// pinion runs under a 0.1 module rack. All output barrels wind at r=1.
export const drivers=[[40,40,50],[80,40,40],[40,40,40],[60,80,40],[60,80,80]]
export const pinion=20,mod=.1,drum=1
const clean=v=>Math.abs(v-Math.round(v*32)/32)<1e-10?Math.round(v*32)/32||0:v
export function winding(teeth,lift){
  const turns=[-lift/(pinion*mod/2)]
  for(const n of teeth)turns.push(-turns.at(-1)*n/pinion)
  return {turns,lift,travel:clean(turns.at(-1)*drum)}
}

// Both ratios use 8.4 mm centres. A sliding clutch keys ONE driven
// wheel on each sun shaft. Unselected wheels idle on the spindle.
export const change=[[36,48],[56,28]]
export const reelRadius=1.8
export const orbit=3.6,spread=2*Math.asin(1/3)
export const reelY=[420,403.2,436.8]
export const cageY=[428.4,411.6]
// Free slide travel on a full reversal: both input wheels and three
// sun and planet contacts in the same sense. The carrier takes the mean.
const losses=change.map(([,n])=>reelRadius*(4*flankRelief(.2)/(.1*n)+3*4*flankRelief(.15)/(2*2.4)))
export const slideLoss=bank=>losses[bank]
export function differential(origin,selected,reference,bank){
  const reels=[-origin,selected,reference].map(u=>u/reelRadius)
  const free=reels.map(a=>change.map(([driver,driven])=>-a*driver/driven))
  const stages=[2,1].map(k=>{
    const suns=[free[0][bank],free[k][bank]]
    // Roll the first planet on its sun, its mate on that planet,
    // then close against the second sun in the rotating frame.
    const carrier=(suns[0]+suns[1])/2
    const roll=-32/16*(suns[0]-carrier)
    const planets=[carrier+roll,carrier-roll]
    return {suns,planets,carrier,travel:clean(carrier*reelRadius)}
  })
  return {reels,free,stages}
}
