// [CONCEIVED] The clock of the two control cam packs. The fork which couples a
// pack follows the plungers of the command, and these are home from 5 to 355
// degrees of the crank. The pack stands still until the fork is home. Then it
// catches up with the crank without a shock, and runs in step from 15 degrees.
// It slows down in the same way at the end of the turn.
// Lengths in mm: the stroke of a plunger, and what the beams between two
// plungers make of it, see core/keys.js.
export const press=1.9,forkThrow=1.4,overhang=53.5/40.5
export const shuttleThrow={I:-press*(1+overhang),J:press*overhang}
export const seating={home:6.5,joined:15}
const ease=x=>x*x*(3-2*x)
export function packPhase(phi){
  const edge=Math.min(phi,360-phi),{home,joined}=seating,run=joined-home,u=(edge-home)/run
  const part=edge<=home?0:edge>=joined?edge:joined*ease(u)+run*u*u*(u-1)
  const phase=phi<=180?part:360-part
  return Math.abs(phase-Math.round(phase))<1e-9?Math.round(phase):phase
}
// The angle of the crank at which a pack has reached a given angle.
export function crankAt(phase){
  if(phase<=0||phase>=360||phase>=seating.joined&&phase<=360-seating.joined)return phase
  let [a,b]=phase<180?[seating.home,seating.joined]:[360-seating.joined,360-seating.home]
  for(let i=0;i<60;i++){const mid=(a+b)/2;if(packPhase(mid)<phase)a=mid;else b=mid}
  return b
}
