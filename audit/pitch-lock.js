// [CONCEIVED] Read the blades, both rockers and the yoke tongue back from the
// installed geometry. Nothing here uses the solver's travel or its errors.
import {near} from './variable.js'
import {slideLoss} from '../core/gearing.js'

const jaw=.24,rack=396,frame=157
// A ground blade is convex in XY. Compare its actual outline with a
// neighbouring box, so its taper can lie beside a tooth.
const outlines=new WeakMap()
function outline(o){
  if(!outlines.has(o.geometry)){
    const p=o.geometry.attributes.position,seen=new Map()
    for(let i=0;i<p.count;i++)seen.set(p.getX(i).toFixed(4)+','+p.getY(i).toFixed(4),[p.getX(i),p.getY(i)])
    outlines.set(o.geometry,[...seen.values()])
  }
  return outlines.get(o.geometry)
}
export const isBlade=o=>/^Lock [01] -?1$/.test(o.name)
export function bladeGap(a,b){
  if(isBlade(b))[a,b]=[b,a]
  if(!isBlade(a)||b.geometry.type!=='BoxGeometry'||b.rotation.z)return false
  const pts=outline(a).map(([x,y])=>[a.position.x+x-b.position.x,a.position.y+y-b.position.y])
  const w=b.scale.x/2,h=b.scale.y/2
  for(const [i,[x,y]] of pts.entries())for(const [u,v] of [[1,0],[0,1],...pts.filter((_,j)=>j!==i).map(p=>[y-p[1],p[0]-x])]){
    const l=Math.hypot(u,v)
    if(l<1e-6)continue
    const at=pts.map(p=>(p[0]*u+p[1]*v)/l),r=(w*Math.abs(u)+h*Math.abs(v))/l
    if(Math.min(...at)>=r-2e-5||Math.max(...at)<=2e-5-r)return true
  }
  return false
}
// Half-widths of the ground outline, measured a distance s from the tip.
function width(o,sign,s){
  const pts=outline(o).map(([x,y])=>[x,sign*y]).sort((a,b)=>a[1]-b[1])
  return [-1,1].map(hand=>{
    const side=pts.filter(p=>p[0]*hand>0),k=Math.max(1,side.findIndex(p=>p[1]>=s-1e-7))
    const [a,b]=[side[k-1],side[k]],t=Math.min(1,Math.max(0,(s-a[1])/(b[1]-a[1])))
    return hand*(a[0]+(b[0]-a[0])*t)
  })
}

export function installLocks(v){
  const get=n=>v.parts.get(n)
  for(const k of [0,1])for(const sign of [1,-1]){
    const o=get('Lock '+k+' '+sign),pts=outline(o)
    if(pts.length!==6)throw Error('Misground '+o.name)
    near(Math.min(...pts.map(p=>p[0])),-jaw/2,o.name+' register face')
    const [left,right]=width(o,sign,0),lost=slideLoss(k)
    // Both slides can be out by the full free play in opposite senses.
    if(Math.max(left,right)+2*lost>jaw/2)throw Error('Tip cannot enter past the free play '+o.name)
    for(let i=0;i<29;i++){
      const a=get('Scale '+k+' '+sign+' '+(i-1)),b=get('Scale '+k+' '+sign+' '+i)
      near(b.position.x-a.position.x-(a.scale.x+b.scale.x)/2,jaw,'Scale slot')
    }
  }
}

export function inspectLocks(v,d,stats){
  const get=n=>v.parts.get(n),at=n=>get(n).position
  const lo=(n,k='y')=>at(n)[k]-get(n).scale.y/2,hi=(n,k='y')=>at(n)[k]+get(n).scale.y/2
  const datum=at('Moving datum').x-frame,shoe=at('Travelling shoe').x-frame
  const travel=[[],[]]
  for(const k of [0,1]){
    const head=at('Actuator head lock'+k).y-340.5
    // Crosshead to short arm, long arm to line, line to ram.
    near(hi('Actuator core lock'+k),lo('Lock tee '+k),'Lock core')
    near(lo('Actuator core lock'+k),340.5+head+.5,'Lock crosshead')
    near(at('Lock input '+k).y-349,head,'Lever input')
    near(at('Lock fork '+k).y,at('Lock input '+k).y-.65,'Input fork')
    near(at('Lock drop '+k).y,at('Lock output '+k).y+.65,'Output fork')
    near(lo('Lock core '+k),at('Lock cap '+k).y+.15,'Line terminal')
    near(hi('Lock core '+k),354,'Line socket')
    const out=at('Lock output '+k).y-349
    near(out,10*head,'Lock leverage')
    near(hi('Lock ram '+k),405,'Ram socket')
    const drop=392.4-lo('Lock ram '+k)
    near(drop,out,'Lock line')
    // The rocker returns the ram's descent as a rise of the bail.
    const [a,b]=[0,1].map(i=>at('Rocker pin '+k+'.'+i)),pivot=at('Rocker pivot '+k)
    near(rack-a.y,drop,'Ram pin')
    near((a.y-pivot.y)/(a.x-pivot.x),(b.y-pivot.y)/(b.x-pivot.x),'Rocker arms')
    near(Math.tan(get('Lock rocker '+k+' lip 1').rotation.z),(b.y-pivot.y)/(b.x-pivot.x),'Rocker slot')
    near(b.y-rack,drop,'Equal rocker')
    near(at('Lock stem '+k).y-get('Lock stem '+k).scale.y/2,hi('Lock crank '+k),'Bail stem')
    near(at('Lock bail '+k).y+get('Lock bail '+k).scale.y/2,390.9+b.y-rack,'Bail lift')
    near(at('Lock driver '+k).y-.5,400.9-drop,'Upper driver')
    near(at('Lock arm '+k).y,at('Lock driver '+k).y,'Driver arm')
    for(const [i,sign] of [1,-1].entries()){
      const n=k+' '+sign,o=get('Lock '+n),x=i?shoe:0
      near(o.position.x,frame+x,'Blade guide')
      const t=1-sign*(o.position.y-rack),plate=at('Lock head '+n)
      near(plate.y,o.position.y+sign*2.2,'Blade head')
      near(plate.x,o.position.x,'Blade head')
      const cushion=get('Lock spring '+n)
      const from=i?at('Lock foot '+k).y+.1:plate.y+.1,to=i?plate.y-.1:at('Lock driver '+k).y-.5
      near(cushion.position.y,from,'Blade spring')
      near(cushion.scale.y,to-from,'Blade spring')
      near(cushion.position.x,o.position.x,'Blade spring')
      if(i)near(at('Lock foot '+k).y-.1,at('Lock bail '+k).y+get('Lock bail '+k).scale.y/2,'Bail shoe')
      if(cushion.scale.y<.67)throw Error('Bound blade spring '+n)
      // Seated heads bear on the chuck. The spring holds the overtravel.
      const chuck=i?at('Moving chuck 0').y-.5:at('Fixed chuck 0').y+.5
      if(sign*(plate.y-sign*.1-chuck)<-1e-5)throw Error('Blade through its stop '+n)
      travel[k].push(t)
      const s=t-.1
      if(s<=1e-6)continue
      // Inside the strip: the faces beside this blade at the strip mouth.
      const pitch=k?1.25:.46875
      const slot=24+Math.round((x-datum)/pitch)
      const left=get('Scale '+k+' '+sign+' '+(slot-1)),right=get('Scale '+k+' '+sign+' '+slot)
      if(!left||!right)throw Error('Blade off the scale '+n)
      const [near0,near1]=width(o,sign,s)
      const a0=o.position.x-(left.position.x+left.scale.x/2)-near0
      const b0=right.position.x-right.scale.x/2-o.position.x-near1
      if(Math.min(a0,b0)<-2e-5)throw Error('Blade overlaps a tooth '+n)
      if(t>.6-1e-6){
        near(a0,0,'Register face '+n)
        const leaf=get('Lock leaf '+n)
        near(leaf.position.x-leaf.scale.x/2,o.position.x+near1,'Leaf root')
        near(leaf.position.x+leaf.scale.x/2,right.position.x-right.scale.x/2,'Leaf contact')
        if(stats)stats.bladeSeats=(stats.bladeSeats??0)+1
      }
    }
  }
  // Heads to proof bars, both bars to the beam, beam to the tongue.
  const [high,low]=[0,1].map(i=>Math.max(travel[0][i],travel[1][i]))
  near(at('Proof bar 1').y,rack+3-high,'Upper proof')
  near(at('Proof bar -1').y,rack-3+low,'Lower proof')
  for(const sign of [1,-1]){
    near(at('Proof arm '+sign).y,at('Proof bar '+sign).y,'Proof arm')
    near(at('Proof pin '+sign).y,at('Proof bar '+sign).y-3*sign,'Proof pin')
  }
  const [a,b,c]=['Proof pin 1','Proof pin -1','Proof output'].map(at)
  near((a.y-b.y)/(a.x-b.x),(a.y-c.y)/(a.x-c.x),'Proof beam')
  near(Math.tan(get('Proof beam lip 1').rotation.z),(a.y-b.y)/(a.x-b.x),'Proof slot')
  near(lo('Tongue draw'),at('Proof clip').y+.3,'Tongue terminal')
  near(at('Proof clip').y,c.y,'Tongue clip')
  near(hi('Tongue draw'),405,'Tongue socket')
  const tongue=get('Lock tongue'),foot=tongue.position.y-tongue.scale.y/2
  near(rack-c.y,foot-310.75,'Tongue line')
  near(lo('Tongue core'),foot+5,'Tongue core')
  near(get('Tongue spring').position.y,foot+5,'Tongue return')
  near(get('Tongue spring').scale.y,316-foot,'Tongue return')
  const yoke=get('Bridge'),top=yoke.position.y+yoke.scale.y/2
  const gap=tongue.position.x-.5-yoke.position.x-yoke.scale.x/2
  if(foot<top&&gap<-1e-6)throw Error('Yoke through the lock tongue')
  if(d.pressed&&foot<top)throw Error('Disc engaged behind the tongue')
  near(get('Tongue keeper').position.x-1,tongue.position.x+.5,'Tongue thrust')
  return {datum,shoe,travel,foot}
}
