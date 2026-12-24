// [CONCEIVED] Register blades, their two rockers and the tongue which holds
// the disc yoke. Dimensions are installed millimetres.
import * as T from 'three'
import {selectorCuts} from '../core/actuator.js'
import {blade,seat,leverage,tongueLap,slot as jaw} from '../core/pitch-lock.js'

const X=157,rack=396,rows=[68.35,69.1]
// Ground blade section in XY, with the tip at the origin. The shank runs up
// from the upper blade and down from the lower. Both are ground on -X.
function bladeGeometry(length,sign){
  const {tip,hard,relief,taper,lead}=blade
  const s=new T.Shape([[-tip,0],[tip,0],[relief,lead],[relief,length],[-hard,length],[-hard,taper]].map(([x,y])=>new T.Vector2(x,sign*y)))
  return new T.ExtrudeGeometry(s,{depth:.6,bevelEnabled:false}).translate(0,0,-.3)
}

export function buildLocks({box,pin,piece,collar,conduit},{iron,steel,brass,copper,amber,rim},{spring,rod,slot}){
  const line=(name,points)=>conduit('power',name,points,.16,.8)
  const bush=(...args)=>collar('power',...args)
  // A 1:10 slotted lever over each lock crosshead. The follower lifts
  // the inner pin and the outer pin pushes the line.
  box('Lock bracket',iron,24.3,348,58.25,.3,3,9.5)
  const senders=selectorCuts.filter(c=>c.kind==='lock').map(({x,bank})=>{
    const turn=slot('Lock lever '+bank,x,349,54,-.3,10.5,true)
    const input=pin('Lock input '+bank,rim,x,0,55,.15,.8,0)
    const output=pin('Lock output '+bank,rim,x,0,64,.15,.8,0)
    pin('Lock pivot '+bank,steel,bank?25.075:23.525,349,54,.15,1.25,0)
    const side=x+(bank?.55:-.55)
    const post=box('Lock fork '+bank,brass,side,0,55,.3,1.9,.5)
    const foot=box('Lock tee '+bank,brass,x,0,55,.9,.3,.5)
    const cheek=box('Lock drop '+bank,brass,side,0,64,.3,1.9,.5)
    const cap=box('Lock cap '+bank,brass,x,0,64,.9,.3,.5)
    const core=pin('Lock core '+bank,steel,x,0,64,.14,1)
    const route=bank?{x:161,h:420}:{x:153,h:424}
    line('Lock line '+bank,[[x,354,64],[x,route.h,64],[route.x,route.h,64],[route.x,route.h,70.9],[route.x,405,70.9]])
    return d=>{
      const u=d.valve.power.locks[bank],v=leverage*u
      turn(-Math.atan(u))
      input.position.y=349+u
      post.position.y=348.35+u
      foot.position.y=347.25+u
      output.position.y=349+v
      cheek.position.y=349.65+v
      cap.position.y=350.75+v
      rod(core,350.9+v,354,1)
    }
  })

  // The gantry stands on the transom, ahead of the sliding scales.
  box('Lock gantry',iron,X,403.2,72,28.2,1,1.2)
  for(const x of [143.4,170.6]){
    box('Lock strut '+x,iron,x,400.85,67,1,3.7,2)
    box('Lock tie '+x,iron,x,403.2,68.7,1,1,5.4)
  }
  const turnZ=(name,x,z,a,b)=>{
    const lips=[-1,1].map(j=>box(name+' lip '+j,brass,x,rack,z,b-a,.3,.36))
    return (angle,y=rack)=>{
      const s=Math.sin(angle),c=Math.cos(angle),u=(a+b)/2
      lips.forEach((o,i)=>{
        const v=(2*i-1)*.3
        o.position.set(x+u*c-v*s,y+u*s+v*c,z)
        o.rotation.z=angle
      })
    }
  }
  const banks=[0,1].map(bank=>{
    const side=bank?1:-1,z=rows[bank],pivot=X+8*side,inner=X+4*side,outer=X+12*side
    box('Lock hanger '+bank,iron,pivot,398,72.3,.5,9.4,.5)
    pin('Rocker pivot '+bank,steel,pivot,rack,71.7,.15,.7,2)
    box('Stem tie '+bank,iron,pivot,393.7,71.74,8.6,.6,.62)
    for(const [n,x] of [['ram',inner],['stem',outer]]){
      bush('Lock bush '+n+' '+bank,brass,x,393.7,70.9,.5,.16,1,1)
      bush('Gantry bush '+n+' '+bank,brass,x,403.2,70.9,.5,.16,1,1)
    }
    const turn=turnZ('Lock rocker '+bank,pivot,71.5,-4.6,4.6)
    const ram=pin('Lock ram '+bank,steel,inner,0,70.9,.16,1)
    const stem=pin('Lock stem '+bank,steel,outer,0,70.9,.16,1)
    const pins=[inner,outer].map((x,i)=>pin('Rocker pin '+bank+'.'+i,rim,x,0,71.4,.15,.6,2))
    // The ram carries the upper driver. The stem lifts a long bail which
    // stays under the lower blade throughout the shoe's travel.
    const driver=box('Lock driver '+bank,copper,X,0,z,.8,1,.7)
    const arm=box('Lock arm '+bank,copper,X+2.35*side,0,(z-.35+70.74)/2,3.9,1,71.09-z)
    const bail=box('Lock bail '+bank,copper,X,0,z,64,bank?.6:1.95,.7)
    const crank=box('Lock crank '+bank,copper,outer,0,(z+.35+71.1)/2,.6,.6,70.75-z)
    const blades=[1,-1].map((sign,i)=>{
      const n=bank+' '+sign
      const o=piece('fork','Lock '+n,bladeGeometry(2.1,sign),rim,X,0,z)
      const leaf=box('Lock leaf '+n,copper,X,0,z,.02,.3,.5)
      const plate=box('Lock head '+n,brass,X,0,z,bank?.7:2,.2,.7)
      const ears=(bank?[0]:[-.8,.8]).map((dx,k)=>[dx,box('Lock ear '+n+' '+k,brass,X,0,(z+.35+70.3)/2,bank?.7:.4,.2,69.95-z)])
      const coil=spring('Lock spring '+n,X,0,z,1,.62)
      const foot=sign===1?null:box('Lock foot '+bank,brass,X,0,z,.7,.2,.6)
      return d=>{
        const t=d.locks.blades[bank][i],c=d.locks.strokes[bank]
        const x=i?X+d.pickup:X
        const tip=rack+sign*(1-t),head=rack+sign*(3.2-t)
        o.position.set(x,tip,z)
        // The leaf fills the relief as far as its free bow allows.
        const wide=Math.max(.005,Math.min(blade.bow,jaw/2-blade.relief+d.locks.errors[bank][i]))
        leaf.scale.x=wide
        leaf.position.set(x+blade.relief+wide/2,tip+sign*.41,z)
        plate.position.set(x,head,z)
        for(const [dx,ear] of ears){
          ear.position.x=x+dx
          ear.position.y=head
        }
        if(foot)foot.position.set(x,391+c,z)
        coil.o.position.x=x
        if(i)coil(391.1+c,head-.1)
        else coil(head+.1,400.9-c)
        o.material=t===seat?amber:rim
      }
    })
    return d=>{
      const c=d.locks.strokes[bank]
      turn(-side*Math.atan(-c/4))
      rod(ram,392.4-c,405,1)
      rod(stem,(bank?390.9:389.55)+c,404+c,1)
      pins[0].position.y=rack-c
      pins[1].position.y=rack+c
      driver.position.y=arm.position.y=401.4-c
      bail.position.y=(bank?390.6:389.925)+c
      crank.position.y=(bank?390.6:389.25)+c
      for(const set of blades)set(d)
    }
  })

  // Heads move the proof bars. One floating beam adds their travels and
  // draws the tongue clear only when both blades have seated.
  const bars=[1,-1].map((sign,i)=>{
    const bar=box('Proof bar '+sign,steel,X,0,70,i?62:2.6,.2,.6)
    const reach=X+3*i
    const arm=box('Proof arm '+sign,steel,reach,0,71.7,.5,.2,2.8)
    const post=box('Proof post '+sign,steel,reach,0,72.9,.4,3.1,.4)
    const stud=pin('Proof pin '+sign,rim,reach,0,73.4,.15,.6,2)
    return t=>{
      bar.position.y=arm.position.y=rack+sign*(3-t)
      post.position.y=rack+sign*(1.35-t)
      stud.position.y=rack-sign*t
    }
  })
  const beam=turnZ('Proof beam',X,73.5,-3.7,3.7)
  const output=pin('Proof output',rim,X-3,0,73.7,.15,.8,2)
  const clip=box('Proof clip',brass,X-3,0,74.3,.6,.6,.4)
  const draw=pin('Tongue draw',steel,X-3,0,74.3,.14,1)
  line('Tongue line',[[154,405,74.3],[154,407.5,74.3],[136.3,407.5,74.3],[136.3,407.5,91],[136.3,322,91]])
  box('Draw seat',iron,154,403.4,73.25,.8,.6,1.3)
  bush('Draw bush',brass,154,403.4,74.3,.4,.14,.6,1)
  const tongue=box('Lock tongue',copper,136.3,0,91,1,5,2)
  const core=pin('Tongue core',steel,136.3,0,91,.14,1)
  const back=spring('Tongue spring',136.3,0,91,1,.8)
  bush('Tongue bush',brass,136.3,321.5,91,.5,.14,1,1)
  box('Tongue foot',iron,118,306,89,2,1.5,8)
  box('Tongue rail',iron,128,306,94,22,1.5,2)
  box('Tongue keeper',iron,137.8,314.375,92,2,15.25,4)
  return d=>{
    for(const set of senders)set(d)
    for(const set of banks)set(d)
    const {blades,tongue:travel}=d.locks
    const [high,low]=[0,1].map(i=>Math.max(blades[0][i],blades[1][i]))
    bars[0](high)
    bars[1](low)
    beam(Math.atan((high+low)/3),rack-high)
    output.position.y=clip.position.y=rack-travel
    rod(draw,rack+.3-travel,405,1)
    const foot=312.5-tongueLap+travel
    tongue.position.y=foot+2.5
    tongue.material=travel>=tongueLap?amber:copper
    rod(core,foot+5,322,1)
    back(foot+5,321)
  }
}
