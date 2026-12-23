// [CONCEIVED] One stop per decimal field. A square pin head can catch
// its slide only at full penetration. The plate stays down during loading.
import {columns} from './program.js'
import {MechanicalFault} from './fault.js'
import {rise} from './control-train.js'
import {paper,pressStop,readerFrame} from './variable.js'

export const lanes=Array.from({length:19},(_,i)=>(i-9)*2.4)
export const numberGrid=lanes.flatMap((x,lane)=>
  (lane===2?[0,5]:[0,1,2,3,4,5,6,7,8,9]).map(row=>({x,y:5-2*row,lane,row})))

function jam(phi,id,why){
  throw new MechanicalFault(phi,'number.'+id,'Number press',why,'interlock')
}
function need(p,phi,id){
  if(p.remove.includes('number.'+id))jam(phi,id,'Number linkage disconnected')
}
export function punchNumber(id,value){
  if(!columns.includes(id)||! /^-?\d{1,3}(?:\.\d{1,13})?$/.test(value))throw Error('Invalid number card')
  const [a,b='']=value.replace('-','').split('.')
  const fields=[...String(id).padStart(2,'0'),value.startsWith('-')?5:0,...a.padStart(3,'0'),...b.padEnd(13,'0')].map(Number)
  return numberGrid.map(({lane,row})=>fields[lane]===row)
}
export function numberDeck(bootstrap){
  const seeds=bootstrap?[[1,'1'],[2,'2'],[3,'1']]:
    [[1,'1'],[2,'2'],[3,'4'],[21,'0.1666666666667'],[22,'-0.0333333333333'],[23,'0.0238095238095']]
  return seeds.map(([id,value])=>punchNumber(id,value))
}
export function prepareNumber(holes,number,remove=[]){
  if(holes.length!==numberGrid.length||holes.some(b=>typeof b!=='boolean'))jam(0,'sheet','Incomplete number card')
  return {bank:'number',holes,number,prior:number-1,remove,offset:0}
}

// Fold the sensing dwell across the shaft boundary. The first turn
// stops the slides. On the second the lifting rail leads extraction.
export function pressPhase(load,phi){
  if(!load)return Math.min(270,phi)
  return phi<=255?270:phi<=300?285+phi-255:330+(phi-300)/2
}
export function numberFrame(p,load,phi){
  const phase=pressPhase(load,phi)
  const f=readerFrame(p,phase,numberGrid)
  const rail=19*(load?1-rise(phi,210,255):rise(phi,255,330))
  const slides=lanes.map(()=>rail)
  const contacts=lanes.map(()=>0)
  for(const [i,{lane,y}] of numberGrid.entries()){
    // Z of the underside of a 38 mm stem's head relative to the
    // spindle. The rear edge of the slide is at Z = 52.62.
    if(paper.park-f.tips[i]+38>=52.62)continue
    slides[lane]=Math.min(slides[lane],6.7-(y+.7))
    contacts[lane]++
  }
  const label=load?(phi<60?'Seat Store clutch':phi<180?'Set wheels':phi<210?'Release clutch':
    phi<255?'Raise stops':phi<300?'Withdraw pins':'Pins clear'):
    phi<255?f.label:phi<330?'Lower stops':'Stops seated'
  return {...f,phase,rail,slides,contacts,label}
}
function seated(f,phi){
  if(!f.locked||f.drive!==paper.drop||f.rail!==19)jam(phi,'rail','Unseated number press')
  const fields=f.slides.map((drop,i)=>{
    if(f.contacts[i]!==1)jam(phi,'field.'+i,'Exactly one punch required in field '+(i+1))
    const value=(drop-1)/2
    if(!Number.isInteger(value)||value<0||value>9)jam(phi,'slide.'+i,'Number stop between detents')
    return value
  })
  const id=10*fields[0]+fields[1]
  if(!columns.includes(id))jam(phi,'address','No such Store column')
  if(fields[2]!==0&&fields[2]!==5)jam(phi,'sign','Invalid sign stop')
  const counts=fields.slice(3).reverse()
  return {axis:'V'+id,counts,sign:fields[2]&&counts.some(Boolean)?-1:1}
}
export function readNumber(p,phi=360){
  if(!p.seats||p.released)jam(phi,'rail','No held number')
  return seated(numberFrame(p,true,0),phi)
}
export function numberStop(s,phi){
  const p=s.numberPress,load=s.kind==='load'
  const f=numberFrame(p,load,phi)
  if(!load&&phi<=270||load&&phi>255)pressStop(p,f.phase,numberGrid)
  if(!load&&phi===255){
    need(p,phi,'rail')
    for(let i=0;i<lanes.length;i++)need(p,phi,'slide.'+i)
  }
  if(!load&&phi===330){
    seated(f,phi)
    p.seats=f.slides
  }
  if(!load&&phi<330)return
  if(!load||phi<=210){
    need(p,phi,'rail')
    const result=seated(f,phi)
    if(p.seats?.length!==lanes.length||p.seats.some((x,i)=>x!==f.slides[i]))
      jam(phi,'rail','Number stop moved under load')
    if(load){
      need(p,phi,'selector')
      need(p,phi,'sign')
      if(s.axis!==result.axis||s.sign!==result.sign)jam(phi,'selector','Store address or sign mismatch')
      for(const [i,d] of result.counts.entries()){
        need(p,phi,'rack.'+i)
        if(s.counts[i]!==d)jam(phi,'rack.'+i,'Digit rack missed its stop')
      }
    }
  }
  if(load&&phi===255){
    need(p,phi,'lift')
    if(f.slides.some(Boolean))jam(phi,'lift','Pin head trapped under slide')
  }
  if(load&&phi===360){
    if(!p.withdrawn||!f.locked||f.tips.some(Boolean))jam(phi,'withdrawal','Number card still engaged')
    p.released=true
  }
}
