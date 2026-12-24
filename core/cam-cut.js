// Cut discs from timed lifts and read them back along a radial ray. The
// solver and the drawing share one half-degree table, so a changed cut
// changes both.
export const ease=(p,a,b)=>{
  const u=Math.max(0,Math.min(1,(p-a)/(b-a)))
  return u*u*(3-2*u)
}
// laws: id => [start of rise, end of rise, start of fall, end of fall], or a
// list of such lobes on one disc.
export const lobes=law=>Array.isArray(law[0])?law:[law]
export function discs(laws,{base,lift}){
  const cuts=Object.fromEntries(Object.entries(laws).map(([id,law])=>
    [id,Array.from({length:721},(_,i)=>base+lift*Math.max(...lobes(law).map(([a,b,c,d])=>ease(i/2,a,b)*(1-ease(i/2,c,d)))))]))
  const step=Math.PI/360
  return {base,lift,laws,cuts,profile:(id,k)=>cuts[id][k],
    // Lift as a fraction of the full throw.
    follow(id,phi){
      const k=Math.max(0,Math.min(719,Math.floor(phi*2))),a=cuts[id][k],b=cuts[id][k+1]
      if(a===b)return clean((a-base)/lift)
      const u=phi*2-k,r=a*b*Math.sin(step)/(a*Math.sin(u*step)+b*Math.sin((1-u)*step))
      return clean((r-base)/lift)
    }
  }
}
// The steepest angle between a disc's flank and its follower, in degrees.
export const steepest=(disc,id)=>Math.max(...disc.cuts[id].slice(0,720).map((r,k,cut)=>
  Math.atan(Math.abs(cut[(k+1)%720]-cut[(k+719)%720])/(r*Math.PI/180))*180/Math.PI))
const clean=v=>v<1e-9?0:v>1-1e-9?1:v
