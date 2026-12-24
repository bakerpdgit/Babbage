// Programmes as text: the numbers to load, then one line for each card. The
// same text is shown in the editor, kept in the browser and saved as a file.
// `rehearse` works a programme out on paper. It never drives the engine. It
// only warns about a deck on which the engine would stop, or never stop.
import {address,addresses,columns,controls,mostCards,mostDestinations,validate} from '../core/program.js'
import {punchNumber} from '../core/number.js'

// What a control hole is called in the text, and in full.
export const holes={
  landB:['repeat from here','Land here when going back'],
  landF:['skips land here','Land here when skipping ahead'],
  print:['print','Print the result'],
  exit:['skip if zero','Skip ahead when the result is zero'],
  back:['repeat unless zero','Go back when the result is not zero'],
  sweep:['clear working columns','Clear V6, V7 and V11, and return V22+k to V22'],
  limit:['stop unless V3 is 1-4','Stop when V3 is not 1, 2, 3 or 4'],
  stop:['stop','Stop here']
}
const signs={'+':'+','-':'−','*':'×','/':'÷'}
const operand=({id,restore})=>address(id)+(restore?'':'c')
export const cardLine=card=>operand(card.a)+' '+signs[card.op]+' '+operand(card.b)+' → '+card.dest.map(address).join(', ')+
  (card.control.length?' ; '+Object.keys(holes).filter(k=>card.control.includes(k)).map(k=>holes[k][0]).join(', '):'')
export function write({name,note='',numbers,cards}){
  const wide=Math.max(...cards.map(c=>cardLine(c).length)),room=3+Math.max(...numbers.map(([id,v])=>('V'+id+' = '+v).length))
  return ['Name: '+name,...(note?['Note: '+note]:[]),'','Numbers',...numbers.map(([id,v,remark])=>('V'+id+' = '+v).padEnd(remark?room:0)+(remark?'# '+remark:'')),'','Cards',
    ...cards.map(c=>cardLine(c).padEnd(c.description?wide+2:0)+(c.description?'# '+c.description:'')),''].join('\n')
}

const token=t=>{
  const s=t.toLowerCase().replace(/\s/g,'')
  return addresses.find(id=>address(id).toLowerCase()===s)
}
class Slip extends Error{constructor(line,text){super((line?'Line '+line+': ':'')+text);this.line=line}}
// Read a programme. Every complaint names its line.
export function read(text){
  const out={name:'',note:'',numbers:[],cards:[]},at=[]
  let part=''
  text.replace(/^\uFEFF/,'').split(/\r?\n/).forEach((raw,i)=>{
    const line=i+1,hash=raw.indexOf('#'),body=(hash<0?raw:raw.slice(0,hash)).trim(),remark=hash<0?'':raw.slice(hash+1).trim()
    const slip=t=>{throw new Slip(line,t)}
    if(!body)return
    let m
    if(m=body.match(/^(name|note)\s*:\s*(.*)$/i)){const k=m[1].toLowerCase();out[k]=raw.trim().replace(/^\w+\s*:\s*/,'');return}
    if(m=body.match(/^(numbers|cards)\s*:?$/i)){part=m[1].toLowerCase();return}
    if(!part)slip('Expected “Numbers” or “Cards” first')
    if(part==='numbers'){
      if(!(m=body.match(/^V?(\d+)\s*=\s*([-−]?[\d.]+)$/i)))slip('Write a number as V2 = 10')
      const id=Number(m[1]),value=m[2].replace('−','-')
      if(!columns.includes(id))slip('There is no Store column V'+m[1])
      if(out.numbers.some(([k])=>k===id))slip('V'+id+' already has a number')
      try{punchNumber(id,value)}catch{slip('Use up to 3 figures before the point and 13 after it')}
      out.numbers.push(remark?[id,value,remark]:[id,value]);return
    }
    const [work,extra='']=body.replace(/^\d+[.)]\s*/,'').split(';')
    if(!(m=work.trim().match(/^(V.+?)\s*([-−+*/×÷]|\sx\s)\s*(V.+?)\s*(?:->|→|=>)\s*(.+)$/i)))slip('Write a card as V2 + V3 → V4')
    // The plus of V20+n is not an operation.
    let [left,op,right,to]=m.slice(1)
    const moved=work.trim().match(/^(V2[02]\s*\+\s*[nk]\s*c?)\s*([-−+*/×÷]|\sx\s)\s*(V.+?)\s*(?:->|→|=>)\s*(.+)$/i)
    if(moved)[left,op,right,to]=moved.slice(1)
    op={'−':'-','×':'*','x':'*','÷':'/'}[op.trim().toLowerCase()]??op
    const side=t=>{
      const clear=/c$/i.test(t.trim()),id=token(t.trim().replace(/c$/i,''))
      if(id===undefined)slip('“'+t.trim()+'” is not a Store column')
      return {id,restore:!clear}
    }
    const a=side(left),b=side(right),dest=to.split(',').map(t=>token(t)??slip('“'+t.trim()+'” is not a Store column'))
    if(new Set(dest).size!==dest.length)slip('Name each destination once')
    if(dest.length>mostDestinations)slip('A card has room for '+mostDestinations+' destinations')
    // An operand which also receives the result has to be read to zero.
    for(const v of [a,b])if(v.restore&&dest.includes(v.id)&&![a,b].some(w=>w.id===v.id&&!w.restore))
      slip(address(v.id)+' receives the result, so its wheels must be cleared first. Write '+address(v.id)+'c')
    const control=extra.split(',').map(t=>t.trim().toLowerCase().replace(/[–−]/g,'-')).filter(Boolean).map(t=>
      Object.keys(holes).find(k=>holes[k][0].toLowerCase()===t||k.toLowerCase()===t)??slip('Unknown order “'+t+'”. Use '+Object.values(holes).map(([w])=>w).join(', ')))
    out.cards.push({number:out.cards.length+1,op,a,b,dest,control:controls.filter(k=>control.includes(k)),description:remark})
    at.push(line)
  })
  if(!out.numbers.length)throw new Slip(0,'Give at least one number, such as V1 = 1')
  if(out.cards.length<2)throw new Slip(0,'A programme needs at least 2 cards')
  if(out.cards.length>mostCards)throw new Slip(0,'A programme can have at most '+mostCards+' cards')
  try{validate(out.cards)}catch(e){throw new Slip(0,/forward/.test(e.message)?'“skip if zero” needs a card marked “skips land here”':
    /backward/.test(e.message)?'“repeat unless zero” needs a card marked “repeat from here”':e.message)}
  out.name||='Untitled'
  return out
}

const one=10n**13n,most=1000n*one,abs=x=>x<0n?-x:x
const scaled=v=>{const [a,b='']=v.replace('-','').split('.'),x=BigInt(a)*one+BigInt(b.padEnd(13,'0'));return v.startsWith('-')?-x:x}
// The printed line has a sign, three places, the point and thirteen more.
export const line=x=>(x<0n?'-':' ')+String(abs(x)/one).padStart(3,'0')+'.'+String(abs(x)%one).padStart(13,'0')
// The figures as a person would write them, without the zeros at either end.
export const plain=x=>(x<0n?'−':'')+String(abs(x)/one)+('.'+String(abs(x)%one).padStart(13,'0')).replace(/\.?0+$/,'')
// Obey one card after another on paper. Each step tells what the Store held
// before and after it, what passed through the Mill and which card is next.
export function* walk({numbers,cards}){
  const V=Object.fromEntries(columns.map(id=>[id,0n]))
  let k=0,at=0
  for(const [id,v] of numbers)V[id]=scaled(v)
  const place=id=>{
    if(id===25){const n=Number(abs(V[3])/one%10n);if(n<1||n>4)throw Error('V20+n has no column when V3 shows '+n);return 20+n}
    if(id===26){if(k>2)throw Error('V22+k has moved past V24');return 22+k++}
    return id
  }
  while(true){
    const card=cards[at],before={...V},to=[]
    try{
      const take=v=>{const id=place(v.id),x=V[id];if(!v.restore)V[id]=0n;return {id,x,kept:v.restore}}
      const left=take(card.a),right=take(card.b),a=left.x,b=right.x,round=(n,d)=>{const q=10n*abs(n)/abs(d);const r=(q+5n)/10n;return (n<0n)!==(d<0n)?-r:r}
      if(card.op==='/'&&b===0n)throw Error('Division by zero')
      const x=card.op==='+'?a+b:card.op==='-'?a-b:card.op==='*'?round(a*b,one):round(a*one,b)
      if(abs(x)>=most)throw Error('The result needs more than 3 figures before the point')
      for(const d of card.dest){const id=place(d);if(V[id]!==0n)throw Error('V'+id+' still holds a number, so it cannot receive the result. Clear it first');V[id]=x;to.push(id)}
      const on=h=>card.control.includes(h),n=Number(abs(V[3])/one%10n),last=on('stop')||on('limit')&&(n<1||n>4)
      if(!last&&on('sweep')){V[6]=V[7]=V[11]=0n;k=0}
      const run=on('exit')&&x===0n?1:on('back')&&x!==0n?-1:0,from=at
      if(!last)do at=(at+(run||1)+cards.length)%cards.length;while(run&&!cards[at].control.includes(run>0?'landF':'landB'))
      yield {at:from,card,left,right,x,to,before,after:{...V},printed:on('print')?line(x):null,run,next:last?null:at}
      if(last)return
    }catch(e){e.card=card.number;throw e}
  }
}
export function rehearse(programme,most_cards=1000){
  const lines=[],results=[]
  let problem=''
  try{
    for(const {card,x,printed,next} of walk(programme)){
      results.push({number:card.number,x})
      if(printed!==null)lines.push(printed)
      if(next!==null&&results.length>=most_cards)throw Object.assign(Error('The programme is still running after '+most_cards+' cards'),{card:programme.cards[next].number})
    }
  }catch(e){problem='Card '+(e.card??1)+': '+e.message}
  return {lines,results,problem}
}

const example=text=>({...read(text),text})
// Small programmes which print what they find.
export const examples=[
`Name: Count down from 10
Note: Subtracts 1 again and again, and stops at zero.

Numbers
V1 = 1
V2 = 10

Cards
V2c + V3 → V2 ; repeat from here, print   # V3 is empty, so this only prints V2
V2c − V1 → V2 ; repeat unless zero        # One less
V2 + V3 → V4  ; print, stop               # Zero at last
`,
`Name: Fibonacci numbers
Note: Each number is the sum of the two before it. Two columns take turns to hold the newest.

Numbers
V1 = 1
V4 = 1
V6 = 8

Cards
V4c + V5 → V4 ; repeat from here, print   # The older number becomes the newest
V4 + V5c → V5 ; print                     # And the other one in its turn
V6c − V1 → V6 ; repeat unless zero        # Eight rounds of two
V4 + V6 → V8  ; stop                      # The next one would need a fourth figure
`,
`Name: Squares by differences
Note: Squares without multiplying. Each square is the last one plus the next odd number.

Numbers
V1 = 1
V2 = 2
V4 = 1
V6 = 20

Cards
V5c + V4 → V5 ; repeat from here, print   # Add the odd number
V4c + V2 → V4                             # The next odd number
V6c − V1 → V6 ; repeat unless zero        # Twenty squares
V5 + V7 → V8  ; stop
`,
`Name: Primes from x² + x + 41
Note: The formula gives a prime for every x from 0 to 39. The engine only has to add differences.

Numbers
V1 = 1
V2 = 2
V5 = 41
V6 = 20

Cards
V5c + V4 → V5 ; repeat from here, print   # Add the first difference
V4c + V2 → V4                             # It grows by 2 each time
V6c − V1 → V6 ; repeat unless zero        # Twenty values
V5 + V7 → V8  ; stop
`,
`Name: Factorials
Note: 1 × 2 × 3 and so on, up to 6 × 5 × 4 × 3 × 2 × 1 = 720.

Numbers
V1 = 1
V4 = 1
V5 = 1
V6 = 6

Cards
V5c × V4 → V5 ; repeat from here, print   # Multiply by the next whole number
V4c + V1 → V4
V6c − V1 → V6 ; repeat unless zero
V5 + V7 → V8  ; stop
`,
`Name: Square root of 2
Note: Heron’s method. Take the mean of a guess and 2 divided by the guess, five times over.

Numbers
V1 = 1
V2 = 2
V4 = 1
V6 = 5

Cards
V2 ÷ V4 → V5  ; repeat from here          # 2 divided by the guess
V4c + V5c → V7
V7c ÷ V2 → V4 ; print                     # The mean is a better guess
V6c − V1 → V6 ; repeat unless zero
V4 × V4 → V8  ; print, stop               # Square it to check
`,
`Name: The number e
Note: Adds 1 + 1 + 1/2 + 1/6 + 1/24 and so on. Each term is the last one divided by the next whole number.

Numbers
V1 = 1
V4 = 1
V5 = 1
V6 = 1
V7 = 15

Cards
V5c ÷ V4 → V5  ; repeat from here         # The next term
V6c + V5 → V6  ; print                    # The sum so far
V4c + V1 → V4
V7c − V1 → V7  ; repeat unless zero       # Fifteen terms
V6 + V8 → V9   ; stop
`,
`Name: Money at 5 per cent
Note: What 100 grows to at 5 per cent a year, for ten years.

Numbers
V1 = 1
V4 = 100
V5 = 1.05
V6 = 10

Cards
V4c × V5 → V4 ; repeat from here, print   # One more year of interest
V6c − V1 → V6 ; repeat unless zero
V4 + V7 → V8  ; stop
`].map(example)
export const blank=`Name: My programme
Note: Say here what it works out.

Numbers
V1 = 1
V2 = 5

Cards
# A letter c after a column clears it as it is read.
V1 + V2 → V4  ; print    # The sum
V1 × V2 → V5  ; print, stop
`
