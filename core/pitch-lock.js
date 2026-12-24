// [CONCEIVED] Sprung register blades between the setting slides and the
// disc yoke. The upper blade of a bank holds the scale to the frame. The
// lower blade holds the travelling shoe to the scale. Dimensions in mm.
import {lanes} from './decoder.js'
import {slideLoss} from './gearing.js'
import {sequencing} from './actuator.js'

// Half-widths about the blade centre line. The left flank is ground to
// the slot wall. The right flank is relieved for a bowed leaf spring.
export const slot=.24
export const blade={tip:.04,hard:.12,relief:.08,taper:.2,lead:.1,leaf:[.25,.4],bow:.06}
// The tip starts clear of the strip. The head lands on its chuck at the
// full seat and the drive spring takes the rest of the stroke.
export const approach=.1,seat=.6,leverage=10
// The tongue overlaps the yoke by its full travel less a working gap.
export const yokeGap=.8,tongueLap=1.75
const ramp=(a,b,u)=>Math.min(1,Math.max(0,(u-a)/(b-a)))

export const flanks=s=>[
  blade.tip+(blade.hard-blade.tip)*ramp(0,blade.taper,s),
  blade.tip+(blade.relief-blade.tip)*ramp(0,blade.lead,s)
]
export const leafBow=s=>blade.bow*ramp(...blade.leaf,s)
// Error is the slot centre less the blade centre. A tip meeting a tooth
// stays on it. Otherwise each flank, then the leaf, moves the free slide.
export function enter(stroke,error,leaf=true){
  const half=slot/2
  if(stroke<=approach||Math.abs(error)+blade.tip>half)return {travel:Math.min(stroke,approach),error}
  const travel=Math.min(stroke,seat),s=travel-approach
  const [left,right]=flanks(s)
  const top=half-left,low=right+(leaf?leafBow(s):0)-half
  return {travel,error:Math.min(top,Math.max(low,error))}
}
const nearest=(stops,x)=>stops.reduce((a,b)=>Math.abs(b-x)<Math.abs(a-x)?b:a)

// Free gear play, as a multiple of the full loss on reversal. The default
// puts both slides on the leaf side, with their errors opposed.
export const slack=[-1,1]
export function registerSlides(p,phi,bank,drive,full,geared,lifts){
  const lost=id=>p.remove.includes('barrel.'+id)
  const strokes=lifts.map((h,k)=>k===bank?leverage*h:0)
  const blades=[[0,0],[0,0]],errors=[[0,0],[0,0]]
  let [datum,pickup]=geared
  if(bank<0)return {strokes,blades,errors,datum,pickup,tongue:0}
  const n='lock'+bank,release=sequencing[bank].lock[2]
  if(['cam','knife','spacer','crosshead','lever','line','rocker'].some(id=>lost(n+'.'+id)))strokes[bank]=0
  else if(lost(n+'.return')&&phi>=release)strokes[bank]=leverage*.07
  // The slides stay where the blades left them until the reels have
  // taken up the same play on the way home.
  const play=Math.min(slideLoss(bank),drive,phi>=release?full-drive:Infinity)
  const [a,b]=p.slack??slack
  datum+=a*play
  pickup+=b*play
  const stops=lanes.map(l=>l.stops[bank])
  const push=side=>lost(n+(side?'.bail':'.driver'))||lost(n+'.blade.'+side)||lost(n+'.spring.'+side)||lost('scale')||side&&lost('crossSlide')?0:strokes[bank]
  const upper=nearest(stops,-datum)
  const high=enter(push(0),datum+upper,!lost(n+'.leaf.0'))
  datum=high.error-upper
  const lower=nearest(stops,pickup-datum)
  const low=enter(push(1),datum+lower-pickup,!lost(n+'.leaf.1'))
  pickup=datum+lower-low.error
  blades[bank]=[high.travel,low.travel]
  errors[bank]=[high.error,low.error]
  // Two proof bars turn one floating beam. Its outer pin adds twice the
  // upper travel to the lower. A break leaves the tongue on its spring.
  const read=side=>lost('proofBar.'+side)?0:blades[bank][side]
  const tongue=lost('proofBeam')||lost('tongueLine')?0:2*read(0)+read(1)
  return {strokes,blades,errors,datum,pickup,tongue}
}
