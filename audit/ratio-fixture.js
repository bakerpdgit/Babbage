// [CONCEIVED] Hand-set addresses for testing both extremes of the
// ratio lever. Use the same fences and pitch scales as the programme.
import {readComb,position} from '../core/barrel.js'
import {fitted,lanes} from '../core/decoder.js'
// The longest moves in each direction. An ordinary move has the finer pitch.
// The studs code no conditional return beyond Align dividend to Round.
export const extremes=late=>late?[22,-12]:[22,-22]
export function ratioFixture(late,delta){
  const aim=address=>{
    const target=position(address)+delta
    return target>=0?target:4-target
  }
  // Start where the move ends on a track which some other one calls.
  const address=[late?delta<0?1:26:delta>0?27:0,...lanes.filter(l=>l.bank===Number(late)).map(l=>l.id)]
    .find(id=>fitted[1].includes(aim(id))||fitted[2].includes(aim(id)))
  const to=aim(address)
  // The gauge of the second bank needs a fence in the first bank as well.
  const gate=fitted[1].includes(to)?1:2,bits=address|(gate===1?to<<5:fitted[1][1]<<5|to<<10)
  return {word:readComb(address,bits),to,keys:[0,0,0,2.8],pilot:{source:'advance',travel:3*gate,stroke:.75*(gate+1)},gate,lane:4,late,remove:[]}
}
