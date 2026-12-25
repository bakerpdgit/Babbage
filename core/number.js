// [CONCEIVED] One stop per decimal field. A square pin head can catch
// its slide only at full penetration. The plate stays down during loading.
// A slide which meets no head comes to rest on its own shoulder, at nine on a
// figure and at minus on the sign. So neither of these needs a hole or a pin.
import {columns} from './program.js'
import {MechanicalFault} from './fault.js'
import {pressDrive,railDrive,delivered,travel} from './card-drive.js'
import {paper,pressStop,readerFrame,cardStops} from './variable.js'
import {readStops} from './kinematics.js'

export const lanes=Array.from({length:19},(_,i)=>(i-9)*2.4)
export const numberGrid=lanes.flatMap((x,lane)=>
  (lane===2?[0,5]:[0,1,2,3,4,5,6,7,8,9]).map(row=>({x,y:5-2*row,lane,row,spare:row===(lane===2?5:9)||lane===0&&10*row>Math.max(...columns)})))
  // The last card of a deck has one more hole, at the foot of the sign column.
  .concat({x:lanes[2],y:-13,row:9,end:true})

function jam(phi,id,why){
  throw new MechanicalFault(phi,'number.'+id,'Number press',why,'interlock')
}
export function punchNumber(id,value){
  if(!columns.includes(id)||! /^-?\d{1,3}(?:\.\d{1,13})?$/.test(value))throw Error('Invalid number card')
  const [a,b='']=value.replace('-','').split('.')
  const fields=[...String(id).padStart(2,'0'),value.startsWith('-')?5:0,...a.padStart(3,'0'),...b.padEnd(13,'0')].map(Number)
  return numberGrid.map(({lane,row,spare})=>!spare&&fields[lane]===row)
}
export const seeds=bootstrap=>bootstrap?[[1,'1'],[2,'2'],[3,'1']]:
  [[1,'1'],[2,'2'],[3,'4'],[21,'0.1666666666667'],[22,'-0.0333333333333'],[23,'0.0238095238095']]
export const numberDeck=bootstrap=>seeds(bootstrap).map(([id,value])=>punchNumber(id,value))
// The end hole is punched when a deck is laced together.
export const closeDeck=deck=>deck.map((holes,i)=>[...holes.slice(0,182),i===deck.length-1])
// The end pin pulls a wire which trips a latch for the rest of the run.
export const last=p=>numberFrame(p,true,0).tips[182]===paper.drop
export function prepareNumber(holes,number,remove=[]){
  if(holes.length!==numberGrid.length||holes.some(b=>typeof b!=='boolean'))jam(0,'sheet','Incomplete number card')
  return {bank:'number',holes,number,prior:number-1,step:1,length:63,remove,offset:0}
}

// Row 16 is the sign. Two teeth of 2 mm on the slide become one pitch at
// the stop, which stands in the path of the Store rack while the bank is in.
export const signLane=2
export const laneOf=row=>row===16?signLane:18-row
export function stopTeeth(p,row,phi){
  const {remove}=p,lost=k=>remove.includes('number.'+k)
  if(['bank',...['stop.','pinion.','line.'].map(k=>k+row)].some(lost)||
    delivered('nmStops','load',phi,remove)!==1)return null
  const seat=p.seats[laneOf(row)]
  return seat===null?null:(seat-1)/2
}
// Drop at which the shoulder of a slide lies on the guide. The rail goes half a
// millimetre further. Without the rail every slide falls there at once. The
// rack behind a slide which is gone runs on to the end.
export const shoulder=lane=>lane===signLane?11:19

// Loading stops at every wheel detent and at every step of the press.
export const loadStops=()=>[...new Set([...readStops,...cardStops])].sort((a,b)=>a-b)

// The sensing dwell lasts across the shaft boundary. The first turn sets
// the slides. On the second the rail lifts them before the pins leave.
export const pressPhase=(load,phi)=>load?Math.max(270,phi):Math.min(270,phi)
export function numberFrame(p,load,phi){
  const phase=pressPhase(load,phi)
  const stroke=load?'load':'number'
  const f=readerFrame(p,phase,numberGrid,pressDrive(p,phi,stroke))
  const lost=k=>p.remove.length>0&&p.remove.includes('number.'+k),dropped=lost('rail')
  const rail=dropped?travel.rail:travel.rail*railDrive(p,phi,stroke)
  const slides=lanes.map((_,i)=>lost('slide.'+i)?null:Math.min(rail,shoulder(i)))
  const contacts=lanes.map(()=>0)
  for(const [i,{lane,y,end}] of numberGrid.entries()){
    if(end)continue
    // Z of the underside of a 38 mm stem's head relative to the
    // spindle. The rear edge of the slide is at Z = 52.62.
    if(paper.park-f.tips[i]+38>=52.62)continue
    // A slide which is down already stops the head at its rear edge.
    if(dropped){f.tips[i]=paper.park+38-52.62;continue}
    if(slides[lane]!==null)slides[lane]=Math.min(slides[lane],6.7-(y+.7))
    contacts[lane]++
  }
  const label=load?(phi<60?'Seat Store clutch':phi<180?'Set wheels':phi<210?'Release clutch':
    phi<255?'Raise stops':phi<285?'Release catch':phi<330?'Withdraw pins':'Pins clear'):
    phi<255?f.label:phi<330?'Lower stops':'Stops seated'
  return {...f,phase,rail,slides,contacts,label}
}
function seated(f,phi,whole){
  if(!f.locked||f.drive!==paper.drop||whole&&f.rail!==travel.rail)jam(phi,'press','Unseated number press')
  const fields=f.slides.map((drop,i)=>{
    if(whole&&f.contacts[i]>1)jam(phi,'field.'+i,'More than one punch in field '+(i+1))
    const value=drop===null?9:(drop-1)/2
    if(!Number.isInteger(value)||value<0||value>9)jam(phi,'field.'+i,'Number stop between detents')
    return value
  })
  const id=10*fields[0]+fields[1]
  if(fields[2]!==0&&fields[2]!==5&&f.slides[2]!==null)jam(phi,'sign','Invalid sign stop')
  const counts=fields.slice(3).reverse()
  return {axis:'V'+id,counts,sign:fields[2]===5&&counts.some(Boolean)?-1:1}
}
export function readNumber(p,phi=360){
  if(!p.seats||p.released)jam(phi,'press','No held number')
  return seated(numberFrame(p,true,0),phi,!p.remove.length)
}
export function numberStop(s,phi){
  const p=s.numberPress,load=s.kind==='load'
  const f=numberFrame(p,load,phi)
  // The catch holds the press from 255 degrees in one turn to 285 in the next.
  if(!load&&phi<=270||load&&phi>270)pressStop(p,f.phase,numberGrid,f)
  if(!load&&phi===330){
    seated(f,phi,!p.remove.length)
    p.seats=f.slides
  }
  if(!load&&phi<330)return
  if(!load||phi<=210){
    const result=seated(f,phi,!p.remove.length)
    if(p.seats?.length!==lanes.length||p.seats.some((x,i)=>x!==f.slides[i]))
      jam(phi,'press','Number stop moved under load')
    if(load){
      if(s.axis!==result.axis||s.sign!==result.sign||result.counts.some((d,i)=>s.counts[i]!==d))
        jam(phi,'press','Store column or figure changed under load')
    }
  }
  if(load&&phi===255&&f.slides.some(Boolean))jam(phi,'press','Pin head trapped under slide')
  if(load&&phi===360){
    if(!p.withdrawn||!f.locked||f.tips.some(Boolean))jam(phi,'pins','Number card still engaged')
    p.released=true
  }
}
