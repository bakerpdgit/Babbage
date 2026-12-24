// [CONCEIVED] The command rails lie across the 29 address bars of the
// arithmetic barrel. The bar of the command in force goes down its last 2 mm
// as the register moves back, and its lugs press the rails which that
// command needs. Coordinates in mm, installed machine.
import {lugs,commandRails} from '../core/command.js'
import {extrude,round,rect,across} from './address.js'
import {buildMillLines} from './mill-lines.js'

export const slot=k=>129.6+.99*k        // of a rail on the tray, in Z
export const column=k=>134.5-2*(k%6)    // of the pad at its end, in X
const top=55.6,back=5
const barX=id=>140+id

export function buildCommands(K,m){
  const {brass,steel,rim,copper,iron,amber}=m,{piece,block,rod,spring}=K
  // Two combs and a bed ride on the tray of the register.
  const tray=[]
  const T=(...a)=>{const o=block('tray',...a);tray.push([o,o.position.z]);return o}
  const slots=commandRails.map((_,k)=>rect(-slot(k)-.36,51.4,-slot(k)+.36,55.75))
  for(const [x,arm] of [[137.4,138.25],[169.9,169.15]]){
    const o=piece('tray','Command comb '+x,across([[-151.9,49.6],[-151.9,56.6],[-128.7,56.6],[-128.7,49.6]],1,slots),iron,x,0,0);tray.push([o,0])
    T('Command arm '+x,iron,arm,50.6,127.35,.5,1.8,3.7)
  }
  T('Command bed',iron,153.6,49.9,140.3,32,1,23)
  const rails=commandRails.map((id,k)=>{
    const z=slot(k),x=column(k),B='command.rail.'+id
    const o=[block(B,'Command rail '+id,id==='signs'?copper:steel,(x+170.2)/2-.4,top-.8,z,170.2-x+.8,1.6,.6),
      block(B,'Command stem '+id,brass,x,top-2.8,z,.8,2.4,.6),
      block(B,'Command pad '+id,brass,x,top-4.2,z+2.5,.8,.8,5.3)]
    const push=spring('command.spring.'+id,'Command spring '+id,153.6+(k%2?1.5:-1.5),0,z,1,.3),coil=K.parts.get('Command spring '+id)
    const pin=rod('command.pin.'+id,'Command pin '+id,rim,x,46.5,z+back,.22,9,1)
    return {id,z,o:o.map(q=>[q,q.position.y,q.position.z]),push,coil,pin}
  })
  // The pins stand in a fixed block. Below it each one enters a line to the Mill.
  const holes=commandRails.map((_,k)=>round(column(k),-(slot(k)+back),.26))
  for(const y of [46,43.5])piece('fixed','Command block '+y,extrude([[122.8,-157.6],[122.8,-133.4],[136.2,-133.4],[136.2,-157.6]],1,holes).rotateX(-Math.PI/2),iron,0,y,0)
  for(const z of [134.2,156.9])block('fixed','Command post '+z,iron,123.4,23.3,z,1.2,46.6,1.4)
  const lines=buildMillLines(K,m,commandRails.map((_,k)=>({x:column(k),z:slot(k)+back})))
  const teeth=lugs.flatMap((list,id)=>list.map(r=>({id,o:block('address.'+id,'Command lug '+id+' '+r,amber,barX(id),0,0,.5,2,.5),z:slot(commandRails.indexOf(r))})))
  return t=>{
    const r=t.barrel?.register,command=r?.drops[0]??-1,deep=r?.depth??0,z=r?.back??0
    for(const [o,home] of tray)o.position.z=home+z
    for(const {id,o,z:home} of teeth)o.position.set(barX(id),60-.3-1-(id===command?deep:0),home+z)
    lines(rails.map(({id,z:home,o,push,coil,pin})=>{
      const down=command>=0&&lugs[command].includes(id)?Math.max(0,deep-2-.1):0
      for(const [q,y,at] of o)q.position.set(q.position.x,y-down,at+z)
      push(50.4,top-1.6-down);coil.position.z=home+z
      pin.position.y=46.5-down
      return down
    }))
  }
}
