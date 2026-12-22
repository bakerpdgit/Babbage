// [CONCEIVED] Fixed guide tubes. Coordinates are ferrule centres in mm.
// The first eight outputs are independent of the existing read and pickup
// actuators. A free pusher can be left behind by a separately driven rail.
import {pitchZ,tracks} from './control-train.js'
export function circuits(){
  const lines=[]
  function link(id,path,tip,reverse=false){
    lines.push({id,path,tip,reverse})
  }
  function output(id,x,z,y,end,tail=[],tip){
    const i=tracks.indexOf(id),start=pitchZ(i),roof=372+2*i
    link(id,[[-16,-52,start],[x,-52,start],[x,roof,start],[x,roof,z],[x,y,z],...tail],tip??end)
  }
  for(const [id,x,z] of [['I',-366,75.7],['J',-310,75.7],['P',-198,75.7],['upper',-142,121.7],
    ['Q',-72.5,66.2],['V6',-142,-127.7],['V7',-94,-127.7],['V11',98,-127.7]]){
    const end=z+Math.sign(z)*(id==='P'?2:id==='Q'?2:4),y=id==='Q'?280:278
    const dx=['I','J'].includes(id)?1.2:0
    const col=id==='V11'?-42:x+dx
    const i=tracks.indexOf(id),start=pitchZ(i),roof=372+2*i
    link(id,[[-16,-52,start],[col,-52,start],[col,roof,start],[col,roof,end],
      ...(id==='V11'?[[x,roof,end]]:[]),[x+dx,y,end],...(dx?[[x,y,end]]:[]),[x,y,z+Math.sign(z)*1.2]],[x,y,z])
  }
  for(const [i,x,z] of [[0,-238,71],[1,-126,117]]){
    const bank=i?'P':'A',key='keeper'+bank
    const aux=i?'width':'quotient'
    output(key,x+13,z,276.5,[x+6.8,276.5,z],[[x+9,276.5,z]])
    output(aux,x-5,z,269,[x-1.5,272,z],[[x-1.5,269,z],[x-1.5,270.5,z]])
    const cap=pitchZ(tracks.indexOf(key))
    const level=408+i*2
    link('cap'+bank,[[-3.5,-44,cap],[-3.5,level,cap],[x,level,cap],[x,level,z],[x,291,z]],[x,286,z],true)
    const port=165+i*2
    link('bell'+bank,[[port,-20,262.5],[port,-27,262.5],[port+(i?4:-4),-27,262.5],[port+(i?4:-4),-27,295+i*4],
      [port+(i?4:-4),414+i*2,295+i*4],[x-8,414+i*2,295+i*4],[x-8,414+i*2,z-1.6],
      [x-8,276.5,z-1.6],[x-3,276.5,z-1.6]],[x+3.6,276.5,z-1.6],true)
    const start=pitchZ(tracks.indexOf(i?'early':'late'))
    link(i?'early':'late',[[-16,-52,start],[-25-i*4,-52,start],[-25-i*4,-12+i*6,start],
      [port,-12+i*6,start],...(i?[[port,-12,start]]:[]),[port,-12,271]],[port,-12,266])
  }
  const z=pitchZ(8)
  link('senseP',[[-3.5,-26,z],[-3.5,403,z],[-260,403,z],[-260,403,164.5],[-260,276,164.5],[-260,276,158]],
    [-260,276,150.7],true)
  const q=pitchZ(9)
  link('senseA',[[-3.5,-26,q],[-3.5,405,q],[-69,405,q],[-69,405,67.25],[-69,284,67.25],[-69,284,65.6],[-67,284,65.6]],
    [-65.1,284,65.6],true)
  return lines
}
