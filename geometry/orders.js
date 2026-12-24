// [CONCEIVED] The orders of the supervising barrel. Each rail pushes a wire
// through a sheath to the gate it couples, and each condition pulls a wire
// from the place where it is felt. Coordinates in mm, installed machine.
// The ways of the sheaths are in routes.js.
import * as T from 'three'
import {rails,rings} from '../core/supervisor.js'
import {gear} from '../core/backing.js'
import {extrude,round} from './address.js'
import {routes} from './routes.js'
import {pilotFall} from './decision.js'

const pi=Math.PI
// Where a lug reaches forward from each gate bar of the card drive.
export const lugs={card:210,number:340,transfer:413.1,load:436,address:478.5,judge:501.3,land:512.5,read:455,printer:533}
export const lugZ=id=>id==='land'?100:92 // the last stands before the shelf
const back=8.5 // from a lug to the mouth of its sheath
export const combs={I:321,J:326,P:331,Q:341,V6:346,V7:351,V11:356}
export const ports={I:-370,J:-314,A:-268}
const railX=id=>405+4*rails.indexOf(id),boltX=id=>504+2.6*rings.indexOf(id)+.55
export const keys={run:'repeatRun',mill:'repeatMill',more:'backMore',number:'backNumber'}
const keyX=id=>railX(keys[id])
// The rail works the upper end of a floating beam and the condition the
// lower. The pivot moves far enough to reach the bar only when both have.
export const beam={top:435.9,low:417.9,rail:3.6,wire:2.2,r:.7,z:104}
beam.share=beam.wire/(beam.rail+beam.wire)
beam.pivot=beam.low+beam.share*(beam.top-beam.low)
beam.gap=beam.share*beam.rail+.05
export const barTravel=(a,b)=>Math.max(0,beam.share*a+(1-beam.share)*b-beam.gap)
const front=[435.9,112],low=433.2
// Each line runs from its first mouth along `out` and enters the second along `in`.
const X=[1,0,0],Y=[0,1,0],Z=[0,0,1],neg=v=>v.map(x=>-x)
const middle=id=>[id].flat().reduce((s,r)=>s+railX(r),0)/[id].flat().length
const rail=(id,to,d,y=front[0])=>({from:[middle(id),y,front[1]],out:Z,to,in:d})
const key=(id,from,out)=>({from,out,to:[keyX(id)+1.6,beam.low,119.5],in:neg(Z)})
export const mouths={
  ...Object.fromEntries(Object.entries(lugs).map(([id,x])=>[id,rail(id==='land'?'card':id==='read'?['I','J']:id,[x-back-2,221.7,lugZ(id)],X,id==='land'||id==='read'?low:undefined)])),
  ...Object.fromEntries(Object.entries(combs).map(([id,z])=>['clear'+id,rail('clear'+id,[-8.5,-41,z],neg(Y))])),
  ...Object.fromEntries(Object.entries(ports).map(([id,x])=>[id,rail(id,[x,287,190],neg(Z))])),
  mill:rail('mill',[170,325.5,116.5],neg(X)),entry:rail('entry',[140,62.5,162],neg(Z)),
  run:key('run',[516,157,2],neg(Z)),home:key('mill',[106,184.2,55],neg(X)),more:key('more',[411,346.4,-116],neg(X)),
  deck:{from:[boltX('number'),451.75,-1],out:neg(Z),to:[keyX('number'),beam.low,91],in:Z},
  end:{from:[344.2,121,147.8],out:Z,to:[boltX('number'),462,7.5],in:neg(Y)},
  long:{from:[233.6,146,144],out:Z,to:[boltX('long'),451.75,15],in:Z},
  divide:{from:[235.4,152,144],out:Z,to:[boltX('divide'),451.75,15],in:Z},
  sweep:{from:[307.9,124.7,147.8],out:Z,to:[boltX('sweep'),451.75,15],in:Z},
  print:{from:[313.8,135.05,147.6],out:Z,to:[boltX('print'),451.75,15],in:Z},
  hold:{from:[483,beam.pivot,99.5],out:neg(Z),to:[489,396,34],in:X},
  reverse:{from:[491,beam.pivot,121.4],out:Z,to:[493,457.8,57],in:X}
}
// The rocker's sector and the disc on the barrel have one nose. Off it, a
// spring draws the feeler in, and the feeler draws its wire.
const nose=(R,h,flat,arc)=>R+Math.max(0,Math.min(h,h+flat-Math.abs(arc)))
export const sectorR=a=>nose(9.8,2.2,.35,12*a)
export const homeR=a=>nose(14,2.2,.35,14*a)
const tip=.15 // half the width of a feeler's point
const feel=(r,a,R)=>Math.max(r(a-tip/R),r(a),r(a+tip/R))

// `moving` tells where the parts of other mechanisms have gone.
export function buildOrders(K,m,moving){
  const {brass,steel,rim,copper,iron,amber}=m,{piece,block,rod,collar,swing,spring,line}=K
  const fix=(...a)=>block('fixed',...a)
  const ferrule=(id,at,axis)=>collar('fixed','Order ferrule '+id,brass,...at,1,.4,2,axis)
  // A length of bare wire between a moving end and a mouth.
  function wire(id,axis,at,mouth,r=.25){
    const o=rod('line.'+id,'Order wire '+id,rim,...at,r,1,axis)
    return p=>{o.position.setComponent(axis,(p+mouth)/2);o.scale.y=Math.max(.01,Math.abs(mouth-p))}
  }
  const shift=(o,dx=0,dy=0,dz=0)=>{const h=o.userData.home??=o.position.clone();o.position.set(h.x+dx,h.y+dy,h.z+dz)}
  const pushed=[],plates=[] // [rail, u => …], u is the travel of the rail

  // The mouths before the rails.
  fix('Order comb',iron,441,437.5,111,82,1.6,1.6)
  for(const x of [401,481])fix('Order comb arm '+x,iron,x,437.5,104.8,1.2,1.4,12)
  const by=id=>id==='land'?'card':id==='read'?'I J':id
  const sent=Object.keys(mouths).filter(id=>mouths[id].out===Z&&mouths[id].from[2]===front[1])
  for(const id of sent){
    const [x,y,z]=mouths[id].from
    ferrule('rail '+id,[x,y,z-1],2)
    pushed.push([by(id),wire(id+'.near',2,[x,y,0],z-2),u=>(id==='read'?105.4:104)+u])
  }
  const cap=block('rail.card','Rail cap card',copper,railX('card'),434.55,103.4,1.2,3.9,1.2)
  fix('Land strap',iron,railX('card')-1.2,434.55,111,.8,3.2,1.6)
  pushed.push(['card',u=>shift(cap,0,0,u)])
  // Either port of an operand also holds the Store to its wheels.
  const read=block('line.read','Read yoke',copper,middle(['I','J']),434.35,104.75,5.4,2.5,1.3)
  fix('Read strap',iron,middle(['I','J']),435.4,111,1.4,2.9,1.6)
  pushed.push(['I J',u=>shift(read,0,0,u)])

  // A shelf before the gate bars of the card drive.
  fix('Order shelf',iron,354,221.7,94.9,308,3,1.6)
  for(const x of [252.9,293.9,364.1,394.1])fix('Shelf arm '+x,iron,x,219.6,89.95,1.2,1.2,8.5)
  // The lug of the landing bar passes between the shelf and this bracket.
  fix('Printer shelf arm',iron,523.5,226.5,89,1.6,1.6,11);fix('Printer shelf drop',iron,523.5,224.15,94.9,1.6,6.3,1.2)
  for(const [id,x] of Object.entries(lugs)){
    const z=lugZ(id)
    ferrule('gate '+id,[x-back-1,221.7,z],0);fix('Shelf bracket '+id,iron,x-back-1,221.7,z<95?93.6:97.4,1.6,1.4,z<95?1.4:3.5)
    pushed.push([by(id),wire(id+'.far',0,[0,221.7,z],x-back),u=>x-4.1+u])
  }
  // The mouths above the spacers of the reset cams. One line works both
  // spacers of the long register.
  fix('Comb order bar',iron,-10.4,-42,338.5,2,1.8,41);fix('Comb order arm',iron,-13.9,-42,318.7,6.6,1.8,1.2);fix('Comb order post',iron,-16.8,-45.9,318.7,1.4,9.6,1.2)
  for(const [id,z] of Object.entries(combs)){
    ferrule('clear'+id,[-8.5,-42,z],1)
    // The last 1.6 mm of the rail's stroke is taken by the spring in its cap.
    const down=u=>Math.max(0,u-1.6)
    if(id==='P'){
      const bridge=[block('line.clearP.far','Comb bridge',copper,-8.5,-46.4,333.5,1.4,.8,6.4),...[331,336].map(q=>rod('line.clearP.far','Comb leg '+q,steel,-8.5,-48.2,q,.3,2.8,1))]
      pushed.push(['clearP',u=>{for(const o of bridge)shift(o,0,-down(u))}],['clearP',wire('clearP.far',1,[-8.5,0,z],-43),u=>-46-down(u)])
    }else pushed.push(['clear'+id,wire('clear'+id+'.far',1,[-8.5,0,z],-43),u=>-49.6-down(u)])
  }
  // Three ports in the back of the reduction case of the Mill clutches.
  for(const [id,x] of Object.entries(ports)){
    ferrule('port '+id,[x,287,189],2);fix('Port strap '+id,iron,x-1.35,287,185,.9,1.4,10)
    const pin=rod('line.'+id+'.far','Port pin '+id,rim,x,287,184.2,.6,.8,2)
    pushed.push([id,u=>shift(pin,0,0,-u)],[id,wire(id+'.far',2,[x,287,0],188),u=>184.6-u])
  }
  // Two plates hold up the pilots of the arithmetic barrel. A wide place in
  // the slot lets the sleeve of a pilot through when its rail is pushed. While
  // the sleeve is down it stops the lips, so the plate waits for the pilot.
  const stopped=1+Math.sqrt(.6**2-.25**2)
  for(const [id,at,axis,s] of [['mill',[159,325.5,116.5],0,-1],['entry',[140,62.5,147],2,-1]]){
    const B='line.'+id+'.far',size=(along,across)=>axis?[across,.8,along]:[along,.8,across],put=(name,mat,a,c,along,across)=>
      block(B,name+' '+id,mat,...(axis?[at[0]+c,at[1],at[2]+a]:[at[0]+a,at[1],at[2]+c]),...size(along,across))
    const plate=[-1,1].flatMap(k=>[put('Pilot lip '+k,copper,0,k*.7,2,.9),put('Pilot side '+k,copper,2,k*1.5,7.6,.7)])
    plate.push(put('Pilot yoke',copper,6.2,0,.8,3.7))
    const coil=spring(B+'.spring','Plate spring '+id,...at,axis,.75)
    const to=mouths[id].to,mid=to[axis]-1
    ferrule('pilot '+id,to.map((v,k)=>k===axis?mid:v),axis)
    plates.push((fall,u)=>{
      const p=fall[id]>0?Math.max(u(id),stopped):u(id)
      for(const o of plate)shift(o,axis?0:-p,0,axis?-p:0)
      coil(at[axis]+6.6-p,mid-1)
    })
    pushed.push([id,wire(id+'.far',axis,at.map((v,k)=>k===axis?0:to[k]),mid-1),u=>at[axis]+6.6-u])
  }

  // The frame of the four keys stands before their rails.
  const cheeks=[478.4,497.2],xs=Object.keys(keys).map(keyX)
  for(const x of cheeks)fix('Key cheek '+x,iron,x,425.5,108.4,1,24,23)
  fix('Slide sill',iron,487.8,416.2,99.5,19,1.4,1.6);fix('Hold ferrule bar',iron,487.8,423,100.5,19,1.5,1.6)
  const bars=[['hold',['run','mill'],483],['reverse',['more','number'],491]]
  const pierced=[...bars.flatMap(([id,,x])=>id==='hold'?[-2.2,2.2].map(d=>round(x+d,beam.pivot,.42)):[-2.2,0,2.2].map(d=>round(x+d,beam.pivot,.42))),
    ...['run','mill','more'].map(id=>round(keyX(id)+1.6,beam.low,.4))]
  piece('fixed','Key plate',extrude([[478,414],[478,428],[497.6,428],[497.6,414]],1.4,pierced),iron,0,0,118.7)
  const hung=bars.map(([id,own,mid])=>{
    const B='key.'+id,rest=beam.z+2*beam.r+beam.gap
    const parts=[block(B,'Key bar '+id,brass,mid,beam.pivot,rest+.7,7,1.6,1.4),...[-2.2,2.2].map(d=>rod(B,'Key bar guide '+id+' '+d,steel,mid+d,beam.pivot,rest+8.4,.4,14,2))]
    const coils=[-2.2,2.2].map(d=>spring(B+'.spring.'+(d>0?1:0),'Key bar spring '+id+' '+d,mid+d,beam.pivot,0,2,.7))
    const pull=id==='hold'?wire('hold.near',2,[mid,beam.pivot,0],100.5):wire('reverse.near',2,[mid,beam.pivot,0],119.4)
    ferrule(id+' near',[mid,beam.pivot,id==='hold'?100.5:120.4],2)
    const beams=own.map(j=>{
      const x=keyX(j),k='key.'+j,g=swing(k,x,0,0),len=beam.top-beam.low,up=beam.top-beam.pivot
      g.block('Key beam '+j,amber,0,up-len/2,0,1.2,len-1,.8)
      for(const [n,y] of [['top',up],['low',up-len],['pivot',0]])g.rod('Key roller '+n+' '+j,steel,0,y,0,beam.r,1.4,0)
      const slide=[rod(k,'Key slide '+j,steel,x,beam.low,99.5,.5,9,2)]
      collar('fixed','Slide bush '+j,brass,x,beam.low,99.5,1,.52,2,2)
      let give
      if(j==='number'){const w=wire('deck.key',2,[x,beam.low,0],93);ferrule('key deck',[x,beam.low,92],2);give=b=>w(95+b)
        fix('Number ferrule arm',iron,x,416.2,95.3,1.4,1.4,8)}
      else{
        slide.push(block(k,'Key lug '+j,steel,x+.95,beam.low,102.4,2.3,1,1))
        ferrule('key '+j,[x+1.6,beam.low,118.5],2)
        const w=wire(j+'.key',2,[x+1.6,beam.low,0],117.5),c=spring(k+'.spring','Key spring '+j,x+1.6,beam.low,0,2,.7)
        give=b=>{w(102.9+b);c(102.9+b,117.4)}
      }
      return {j,g:g.g,slide,give}
    })
    return (a,b)=>{ // travel of the rails and of the conditions
      let push=0
      for(const {j,g,slide,give} of beams){
        const u=a(keys[j]),w=b(j),zt=beam.z+beam.r+u,zb=beam.z+beam.r+w,z=beam.share*zt+(1-beam.share)*zb
        g.position.set(keyX(j),beam.pivot,z);g.rotation.x=Math.asin((zt-zb)/(beam.top-beam.low))
        for(const o of slide)shift(o,0,0,w)
        give(w);push=Math.max(push,barTravel(u,w))
      }
      for(const o of parts)shift(o,0,0,push)
      for(const c of coils)c(rest+1.4+push,118)
      pull(id==='hold'?rest+push:rest+1.4+push)
      return push
    }
  })
  // The hold bar draws the pin of the finger bail out of its lever, so the
  // fingers stay in their notch and the drum stands.
  for(const s of [-1,1])fix('Hold lip '+s,iron,490,396+s*2.4,34,2,.8,2.4)
  fix('Hold post',iron,490,396,32.4,2,5.6,.8);fix('Hold arm',iron,495.4,396,31.4,12.8,1.6,1.2)
  const pin=[rod('bail','Bail pin',steel,498.85,396,34,.55,11.9,0),rod('line.hold.far','Hold button',rim,492.6,396,34,.8,.6,0)]
  const holdWire=wire('hold.far',0,[0,396,34],491)
  // The other bar slides the reversing dog against a spring.
  ferrule('reverse far',[494,457.8,57],0);fix('Reverse far post',iron,494,459.2,57,1.4,1.2,1.4);fix('Reverse far arm',iron,500,460.3,57,13.4,1.2,1.4);fix('Reverse far foot',iron,506,459.5,57,1.4,.8,1.4)
  const dogWire=wire('reverse.far',0,[0,457.8,57],495)

  // What the feelers find.
  const D=[]
  {
    const sector=[[2.42,1.4],[2.42,-1.4]];for(let a=-.32;a<=.321;a+=.01)sector.push([sectorR(a)*Math.cos(a),sectorR(a)*Math.sin(a)])
    const S=piece('rocker','Run sector',extrude(sector,1.2).rotateY(pi/2),brass,516,157,36)
    const run=[rod('line.run.feel','Run feeler',steel,516,157,16.9,.3,12.6,2),rod('line.run.feel','Run point',rim,516,157,23.5,.15,.6,2),collar('line.run.feel','Run collar',brass,516,157,14.4,.9,.3,1,2)]
    collar('fixed','Run feeler bush',brass,516,157,19,1.2,.35,2.4,2);fix('Run bush arm',iron,516,159,19.4,1.6,2,1.6)
    ferrule('run',[516,157,3],2);fix('Run ferrule strap',iron,517.35,157,11.1,.9,1.4,18)
    const coil=spring('line.run.spring','Run spring',516,157,0,2,.7),pull=wire('run.feel',2,[516,157,0],4)
    D.push(()=>{
      const a=moving.rocker(),d=2.2-(feel(sectorR,a,11)-9.8)
      S.rotation.x=a
      for(const o of run)shift(o,0,0,d)
      coil(4,13.9+d);pull(10.6+d)
      return ['run',d]
    })
  }
  {
    // The nose points away from the uprights of the reader frame.
    const disc=[];for(let k=0;k<360;k++){const a=k*pi/180;disc.push([homeR(a-pi)*Math.cos(a),homeR(a-pi)*Math.sin(a)])}
    const H=piece('barrel','Home disc',extrude(disc,1.4,[round(0,0,1.5)]).rotateX(-pi/2),brass,138,184.2,55)
    const home=[rod('line.home.feel','Home feeler',steel,114.8,184.2,55,.3,13,0),rod('line.home.feel','Home point',rim,121.55,184.2,55,.15,.5,0),collar('line.home.feel','Home collar',brass,112.6,184.2,55,.9,.3,1,0)]
    collar('fixed','Home feeler bush',brass,117,184.2,55,1.2,.35,2.4,0);fix('Home bush foot',iron,117,182.6,55,2,1.2,1.6)
    ferrule('home',[107,184.2,55],0);fix('Home ferrule foot',iron,107,182.7,55,1.6,1.4,1.6)
    const coil=spring('line.home.spring','Home feeler spring',0,184.2,55,0,.7),pull=wire('home.feel',0,[0,184.2,55],108)
    D.push(()=>{
      const a=moving.barrel(),d=2.2-(feel(homeR,a,15)-14)
      H.rotation.y=a
      for(const o of home)shift(o,d)
      coil(108,112.1+d);pull(108.3+d)
      return ['mill',d]
    })
  }
  ferrule('more',[412,346.4,-116],0)
  const more=wire('more.feel',0,[0,346.4,-116],413)
  D.push(()=>{const d=moving.restore();more(418.5+d);return ['more',Math.min(beam.wire,d)]})
  // Two yokes behind the risers of the × and ÷ keys.
  fix('Key stand',iron,206,160.6,143,68,1.6,1.8);fix('Key stand foot',iron,174,160.7,134.5,3,1.4,18);fix('Key stand drop',iron,234.5,152.6,143,.7,15.6,1.6)
  for(const [id,y,x0,x1,x] of [['long',146,227.4,240,233.6],['divide',152,234.4,240,235.4]]){
    const o=block('line.'+id+'.feel','Key yoke '+id,copper,(x0+x1)/2,y,133.3,x1-x0,1.6,1.4),w=wire(id+'.feel',2,[x,y,0],142)
    ferrule(id,[x,y,143],2)
    D.push(t=>{const [,,a=0,b=0]=t.barrel.keys??[],p=id==='long'?Math.max(a,b):b;shift(o,0,0,-p);w(134-p);return null})
  }
  // The end pin of the number press trips the deck latch.
  const X0=boltX('number'),hook=[rod('hook.end','End hook',steel,344.2,121,120.85,.2,31.9,2),rod('hook.end','End bead',amber,344.2,121,136.3,.48,1,2)]
  const E='line.end.hook',cage=[collar(E,'End collar',brass,344.2,121,126.5,.7,.28,1,2),collar(E,'End cage',copper,344.2,121,132.5,.7,.54,11,2),rod(E,'End cap',brass,344.2,121,138.5,1.1,1,2)]
  for(const [z,r,mat] of [[130.8,.78,brass],[146.8,.4,iron]]){
    piece('fixed','End guide '+z,extrude([[342.4,119],[342.4,122.6],[346,122.6],[346,119]],1.4,[round(344.2,121,r)]),mat,0,0,z)
    fix('End arm '+z,iron,334.55,119.7,z,17.1,1.4,1.4)
  }
  const endWire=wire('end.feel',2,[344.2,121,0],146.1)
  const slider=[block('deck','Deck slider',steel,X0,451.75,10,1.6,1.6,8),block('deck','Deck tooth',rim,X0,453.1,8.6,1.4,1.3,1.4),rod('deck','Deck rod',steel,X0,451.75,20.35,.3,12.7,2)]
  fix('Deck bed',iron,518.3,450.35,9.9,4.6,1.2,19.8);fix('Deck post',iron,520,456,7.5,1,11.6,2);fix('Deck arm',iron,518.8,461,7.5,2.4,1.4,1.6)
  ferrule('deck',[X0,451.75,0],2);ferrule('end',[X0,461,7.5],1)
  const click=block('deckClick','Deck click',amber,X0,453.6,7.5,1.2,2,1.2),clickWire=wire('end.click',1,[X0,0,7.5],460),clickCoil=spring('deckClick.spring','Deck click spring',X0,0,7.5,1,.7)
  const deckCoil=spring('deck.spring','Deck spring',X0,451.75,0,2,.75),deckWire=wire('deck.feel',2,[X0,451.75,0],1)
  D.push(t=>{
    const d=t.number?.tips?.[182]??0,p=Math.max(0,Math.min(gear.wire,d-gear.slack)),on=t.supervisor.feel.number,up=Math.max(p,on?0:1.35)
    for(const o of hook)shift(o,0,0,-d)
    for(const o of cage)shift(o,0,0,-p)
    endWire(139-p) // the spring of the click draws it back
    for(const o of slider)shift(o,0,0,-2.5*on)
    shift(click,0,up);clickWire(454.6+up);clickCoil(454.6+up,460)
    deckCoil(1,6-2.5*on);deckWire(6-2.5*on)
    return ['number',2.5*on]
  })
  // Two hooks of the variable card draw a second wire each.
  const yoke=block('line.sweep.hook','Sweep yoke',copper,308.9,124.7,138.5,2.8,1,1),sweepWire=wire('sweep.feel',2,[307.9,124.7,0],146)
  ferrule('sweep',[307.9,124.7,146.8],2)
  D.push(()=>{const p=moving.hook('sweep');shift(yoke,0,0,p);sweepWire(139+p);return null})

  // Four wires to the bolts of the drum's fingers.
  fix('Bolt ferrule bar',iron,511.1,453.2,17.4,11,1.4,4.8)
  const bolts=['print','long','divide','sweep'].map(id=>{ferrule('bolt '+id,[boltX(id),451.75,16],2);const w=wire(id+'.bolt',2,[boltX(id),451.75,0],17),c=spring('latch.'+id+'.spring','Bolt spring '+id,boltX(id),451.75,0,2,.6)
    return f=>{const z=26.7-2.5*f.feel[id];w(z);c(17,z)}})

  for(const [id,points] of Object.entries(routes))line('fixed','Order line '+id,points,.45,3,['run','more','home','deck'].includes(id)?copper:['hold','reverse','end'].includes(id)?brass:steel)
  return (t,travel)=>{
    const f=t.supervisor,felt=Object.fromEntries(D.map(fn=>fn(t)).filter(Boolean))
    for(const [id,go,at] of pushed)go((at??(u=>u))(Math.max(...id.split(' ').map(travel))))
    for(const set of bolts)set(f)
    const fall=pilotFall(t)
    for(const set of plates)set(fall,travel)
    const [held,back]=hung.map(set=>set(travel,j=>felt[j]))
    // The bail carries its pin up and down.
    const side=Math.min(1.3,back)-.65
    for(const o of pin)shift(o,-held,t.bail)
    holdWire(492.3-held);dogWire(500.8+side)
    return {held:held>.7,side}
  }
}
