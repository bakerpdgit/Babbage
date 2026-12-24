// The punched cards of a programme, drawn from the holes which the feelers
// of the engine meet. A faint ring marks a place left whole.
import {grid,pilots,paper,punchVariable} from '../core/variable.js'
import {operationGrid,punchOperation} from '../core/operation.js'
import {numberGrid,punchNumber} from '../core/number.js'
import {cardLine} from './programmes.js'

const safe=t=>t.replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'})[c])
const ring=({x,y},r)=>`M${(x-r).toFixed(2)} ${(-y).toFixed(2)}a${r} ${r} 0 1 0 ${2*r} 0a${r} ${r} 0 1 0 ${-2*r} 0`
function card(points,holes,title,legend,kind){
  const cut=points.filter((_,i)=>holes[i]),whole=points.filter((_,i)=>!holes[i]&&!points[i].end&&!points[i].spare)
  return `<figure class="punched punched-${kind}"><svg viewBox="-27 -16 54 32" role="img" aria-label="${safe(title+'. '+legend+'. '+cut.length+' holes')}">
    <path class="stock" d="M-23.5-15.5H25a1.5 1.5 0 0 1 1.5 1.5V14a1.5 1.5 0 0 1-1.5 1.5H-25A1.5 1.5 0 0 1-26.5 14V-12.5z"/>
    <path class="blank" d="${whole.map(p=>ring(p,.3)).join('')}"/>
    <path class="hole" d="${pilots.map(p=>ring(p,paper.eye)).join('')}${cut.map(p=>ring(p,paper.radius)).join('')}"/>
    <text x="0" y="-10.4">${safe(title)}</text></svg><figcaption>${safe(legend)}</figcaption></figure>`
}
const words={'+':'Add','-':'Subtract','*':'Multiply','/':'Divide'}
export const cardPair=c=>card(operationGrid,punchOperation(c),'OPERATION '+c.number,words[c.op],'operation')+
  card(grid,punchVariable(c),'VARIABLES '+c.number,cardLine(c),'variable')
export const numberCard=([id,value],i,all)=>card(numberGrid,[...punchNumber(id,value).slice(0,182),i===all.length-1],
  'NUMBER '+(i+1),'V'+id+' = '+value+(i===all.length-1?' · last card':''),'number')
