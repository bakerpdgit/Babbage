// [CONCEIVED] The keys between the command lines and the spacer rails of the
// Mill. Every plunger pushes a blade across the rails. A rail runs through a
// slot in each blade, and carries a tooth beside each blade it has to ask. The
// spring of the rail can take it in only if every tooth finds its slot. Three
// more blades hang from floating beams, which add two motions, and one follows
// the rocker of the place wheel. Two further beams work the fork of the cam
// packs and the ingress shuttle. Lengths in mm along the depth of the engine.
import {press,shuttleThrow,overhang} from './pack.js'
import {thrown} from './countdown.js'
import {verdict} from './comparator.js'
import {MechanicalFault} from './fault.js'

export const pull=2                       // stroke of the dogs and of the place rocker at a key
export const digitPull=1.2                // stroke of the slide which feels a digit of J
// How far a slot reaches on either side of the bar in it, with the blade at rest.
export const slot=[-.4,2.4]
const wide=[-.8,2.4],front=[-.85,Infinity]
// How far a tooth reaches from the middle of its bar.
const pressed=[-1.3,-.3],clear=[.3,1.2]   // passes when the blade is in, or when it is out
const tooth=(at,within=[slot])=>({at,within})
const need=tooth(pressed),bar=tooth(clear)
// The teeth of each rail. The blade of a plunger has the plunger's name.
export const teeth={
  compare:{compare:need},finished:{compare:need,home:tooth(pressed,[front])},
  testJ:{test:need,J:need},releaseJ:{test:need,J:need,release:tooth(pressed,[front])},countJ:{count:need,J:need},
  testQ:{test:need,Q:need},countQ:{count:need,Q:need},
  // The first operand meets the parity blade at either end of its travel, the
  // second in the middle. A subtraction needs the draw blade all the way in.
  Isource:{operand:need,parity:tooth([-.4,.4],[[-.55,.55],[1.4,2.5]])},Jsource:{operand:need,parity:tooth([-1.7,1.2],[wide])},
  Adraw:{operand:need,draw:tooth([-1.9,-.3])},Areturn:{write:need,I:bar,draw:bar},
  Pdraw:{subtract:need},Preturn:{write:need,I:need},
  signs:{signs:need},zero:{zero:need},guardP:{guardP:need},guardQ:{guardQ:need},
  // The latch of a stop bolt trips only in the stroke which arms it.
  round:{},minus:{}
}
export const late=['home','release'],floats=['draw','parity','release','home']
export const blades=[...new Set(Object.values(teeth).flatMap(t=>Object.keys(t)))]
export const passes=({at:[a,b],within},d)=>within.some(([lo,hi])=>a+d>=lo-1e-9&&b+d<=hi+1e-9)

const lost=(remove,id)=>!!remove?.length&&remove.includes('keys.'+id)
const mean=(a,b)=>(a+b)/2
// How far each blade stands in. `r` are the plungers, `q` what the dogs of the
// clutch case, the slide of the J head and the place rocker report.
export function stand(r,q={},remove=[]){
  const has=k=>!lost(remove,k),key=id=>r[id]?press:0,wire=(k,on,by)=>on&&has('wire.'+k)?by:0
  const float=(id,a,b,most)=>!has('spring.'+id)?most:has('beam.'+id)?mean(a,b):0
  const second=has('arm.second')?key('second'):0,divisor=has('arm.divisor')?key('divisor'):0
  const at=Object.fromEntries(blades.filter(id=>!floats.includes(id)).map(id=>[id,key(id)]))
  at.draw=float('draw',second,wire('opposed',q.opposed,pull),mean(press,pull))
  at.parity=float('parity',second,wire('less',q.less,pull),mean(press,pull))
  // The wire of the slide stands in while no digit is felt.
  at.release=float('release',divisor,wire('digit',!q.digit,digitPull),mean(press,digitPull))
  at.home=has('spring.home')?wire('home',q.home,pull):pull
  for(const id of blades)if(!has('blade.'+id))delete at[id]
  return at
}
export const allows=(rail,at,which=()=>true)=>Object.entries(teeth[rail]).every(([id,t])=>!which(id)||!(id in at)||passes(t,at[id]))
// The rails which may go in once the command has dropped. The two late rails
// also ask blades which move later in the turn.
export function free(r,q,remove=[]){
  const at=stand(r,q,remove)
  return {...Object.fromEntries(Object.keys(teeth).map(id=>[id,allows(id,at,k=>!late.includes(k))])),
    // Without a figure to send, the return clutch may use an armed stop bolt.
    bolt:!!r.write&&!r.operand&&!r.I&&!r.P&&!r.Q}
}
// What the late blades say once the readings are clamped.
export function answered(id,p){
  const {remove=[]}=p,at=stand({divisor:p.divisor},{digit:p.blocked===false,
    home:thrown(Number.isFinite(p.latch)?(p.order?p.order.notch:verdict(p.latch))!==0:!!p.exit,!!p.last,remove)},remove)
  return allows(id,at,k=>late.includes(k))
}

// Two more beams float between two plungers each, and a spring holds them
// against both. The first lies between the shift and the pickup. An arm across
// it turns with it and moves the fork of the cam packs. The second lies between
// I and the subtraction, and reaches far beyond I. Its end moves the shuttle one
// way for I and the other way for the subtraction.
export function packs(r,remove=[]){
  const has=(...ids)=>!ids.some(k=>lost(remove,k)),key=(id,arm)=>r[id]&&(!arm||has(arm))?press:0
  const tilt=has('beam.pack','spring.pack','wire.pack')?key('pick')-key('shift','arm.shift'):0
  const a=key('I','arm.I'),b=key('subtract','arm.subtract')
  // Without its spring the beam falls away from both plungers.
  const slide=!has('beam.port','wire.port')||remove.includes('route.shuttle')?0:has('spring.port')?b*overhang-a*(1+overhang):-press
  return {fork:Math.sign(tilt),port:Object.keys(shuttleThrow).find(k=>Math.abs(shuttleThrow[k]-slide)<1e-9)??null}
}
// A stroke must find no other pack or ingress than the one it needs. If it
// finds none at all, the pack stands still or the pads miss the plungers.
export function coupled(packed,fork,port){
  if(packed.fork&&packed.fork!==fork)throw new MechanicalFault(5,'cam packs','fork','Cam pack coupled to a stroke of another kind','interlock')
  if(fork>0&&packed.port&&packed.port!==port)throw new MechanicalFault(5,'ingress bars','shuttle','Shuttle stands at the wrong ingress','interlock')
  return {...(packed.fork===fork?{}:{idle:true}),...(fork>0&&packed.port!==port?{port:null}:{})}
}
