// [CONCEIVED] Hand-set addresses for testing both extremes of the
// ratio lever. Use the same fences and pitch scales as the programme.
import {readComb,position} from '../core/barrel.js'
export function ratioFixture(late,delta){
  const address=late?delta>0?26:1:delta>0?27:0
  const target=position(address)+delta
  const to=target>=0?target:4-target
  let bits=address|(to<<5)|(to<<10)
  if(!(bits.toString(2).replaceAll('0','').length%2))bits|=1<<15
  return {word:readComb(address,bits),to,keys:[0,0,0,2.8],pilot:{source:'service',travel:3,stroke:1.5},gate:1,lane:4,late,remove:[]}
}
