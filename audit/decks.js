// Small programmes which bring every mechanism of the cards into play. They
// are kept apart from the drawing, so the removal trials can load them fast.
import {Machine} from '../core/machine.js'
import {columns,validate} from '../core/program.js'
import {punchNumber} from '../core/number.js'

// A minus sign clears the column as it is read.
const from=x=>({id:Math.abs(x),restore:x>0})
const deck=rows=>{
  const cards=rows.map(([op,a,b,dest,control=[]],i)=>({number:i+1,op,a:from(a),b:from(b),dest:[].concat(dest),control,description:''}))
  validate(cards)
  return cards
}
const numbers=list=>list.map(([id,v])=>punchNumber(id,v))

// Six cards which use every rail: all four operations, a result rounded up,
// a negative one, both long registers and all three swept columns. Three of
// the results are printed, each on a line of its own.
export const workDeck=()=>deck([
  ['*',1,2,4],
  ['/',-4,2,5],
  ['-',2,1,8,['print']],
  ['/',3,1,7,['print']],
  ['+',-5,-8,[6,11],['sweep','print']],
  ['+',1,2,[6,7,11],['stop']]
])
// A deck which uses every hole, so each stroke of the backing gear can be
// swept: it counts V1 down to nothing, and jumps ahead and back on the way.
export const trialDeck=()=>deck([
  ['+',-4,2,4,['landB']],
  ['-',-1,2,1,['exit']],                // on to card 4 when V1 is spent
  ['+',-4,2,[4,26],['back']],           // V4 is never zero: always back
  ['-',22,-22,5,['landF','sweep','limit']],
  ['+',-5,2,26,['stop']]                // the sweep has put V22+k back to V22
])
// Every column is loaded by a number card, read and written. Each number has
// a minus sign and a figure from 1 to 8 in each of its 16 places, so a rack
// which stays at home or runs on to nine is noticed anywhere.
const full=n=>{
  const at=i=>1+(3*n+5*i)%8,places=(from,to)=>Array.from({length:to-from},(_,i)=>at(from+i)).join('')
  return '-'+(1+n%2)+places(1,3)+'.'+places(3,16)
}
export const columnDeck=()=>deck([
  ['+',-1,-2,1],['+',-3,-4,3],['+',-5,-6,5],['+',-7,-8,7],['+',-9,-10,9],['+',-11,-12,11],['+',-13,-21,13],
  ['+',-22,-23,[22,23]],['+',-24,1,[24,2,4,6,8,10,12,21],['stop']]
])
// Three quick cards with a line of print each, one of them negative.
export const printDeck=()=>deck([
  ['+',1,2,4,['print']],['-',2,1,5,['print']],['+',2,3,6,['print','stop']]
])
// V3 counts down between two cards which write to the advancing column. Note G
// counts it up only, and then the bar of the index never needs its spring.
export const indexDeck=()=>deck([
  ['+',5,1,25],['-',-3,1,3],['+',5,1,25,['stop']]
])
// The ratchet of the advancing column has three places, and Note G uses two.
export const turnsDeck=()=>deck([
  ['+',1,2,26],['+',1,2,26],['+',1,2,26,['stop']]
])
// The only figure of this divisor stands in the lowest row, the last place
// where the search for its first digit can stop.
export const leastDeck=()=>deck([
  ['/',-1,2,4],['-',4,2,5,['stop']]
])
// The three lists of twelve columns punch every hole of the twelve fields for
// a result. Each pair of copies is then subtracted, and leaves nothing.
export const holesDeck=()=>deck([
  [1,2,[22,24,1,12,9,10,21,2,7,8,13,23]],[3,4,[11,13,24,9,23,4,8,22,1,10,21,2]],[5,6,[4,2,7,22,12,21,10,9,24,23,6,11]]
].flatMap(([a,b,to],n)=>[['-',-a,-b,to],...Array.from({length:6},(_,i)=>['-',-to[2*i],-to[2*i+1],to[2*i],n===2&&i===5?['stop']:[]])]))
// Two products a hair above the half that is rounded up, with one a hair below
// it in between. A carry goes out of every place of P and on through every
// place, and one unit lost or left over anywhere changes the last figure of
// a result. Then a sum which carries through the whole accumulator.
export const carryDeck=()=>deck([
  ['*',1,2,4],['*',3,5,6],['*',7,8,9],['+',10,11,12],['+',13,13,21,['stop']]
])
// The first quotient has a figure in every place, the guard place included.
// The guard figure of the second is a four, so one unit left over from the
// first rounds the result up.
export const quotientDeck=()=>deck([
  ['/',1,2,4],['/',3,5,6,['stop']]
])
// Sixteen negative results with one figure each, in another place every time.
// Only the finger which finds that figure can ask for the minus sign.
const places=columns.filter(id=>id!==24)
export const minusDeck=()=>deck(places.map((id,i)=>['+',-id,24,id,i===15?['stop']:[]]))
// Products just past 1,000, 10,000 and 100,000, which do not fit. The carry
// into the place too many passes through a nine in the first three, and
// starts in the place below in the others. The sum does the same for A.
const overDeck=op=>deck([[op,1,2,4],[op,1,2,4,['stop']]])
const over=([a,b,op='*',ends='limit.width'])=>({cards:overDeck(op),numberCards:numbers([[1,a],[2,b]]),ends})
export const overs=[['9.12','110'],['26','402'],['524','191'],
  ['500','2'],['500','20'],['500','200'],['500','500','+','limit.A']].map(row=>()=>over(row))
export const decks={
  minus:()=>({cards:minusDeck(),numberCards:numbers(places.map((id,i)=>[id,'-'+(i<3?10**i:'0.'+'1'.padStart(i-2,'0'))]))}),
  least:()=>({cards:leastDeck(),numberCards:numbers([[1,'0.0000000000003'],[2,'0.0000000000002']])}),
  index:()=>({cards:indexDeck(),numberCards:numbers([[1,'1'],[3,'2'],[5,'7']])}),
  turns:()=>({cards:turnsDeck(),numberCards:numbers([[1,'1'],[2,'2']])}),
  // Every place of the first two numbers is a nought or a nine. The others
  // bring the hundreds which no other deck has.
  holes:()=>({cards:holesDeck(),numberCards:numbers([[1,'909.0909090909090'],[2,'90.9090909090909'],[3,'375.25'],[4,'-401.5'],[5,'865.0000000000001'],[6,'712.5']])}),
  print:()=>({cards:printDeck(),numberCards:numbers([[1,'6.2'],[2,'2.5'],[3,'4.0123456789876']])}),
  work:()=>({cards:workDeck(),numberCards:numbers([[1,'6.2'],[2,'2.5'],[3,'4']])}),
  loops:(V1='2',V3='1')=>({cards:trialDeck(),numberCards:numbers([[1,V1],[2,'1'],[3,V3]])}),
  carries:()=>({cards:carryDeck(),numberCards:numbers([[1,'838.8415969487569'],[2,'1.1570133204529'],[3,'982.1071111133333'],[5,'0.1320000200003'],
    [7,'678.1350635399541'],[8,'0.5455102308061'],[10,'66.6666666666666'],[11,'33.3333333333334'],[13,'66.6666666666666']])}),
  quotients:()=>({cards:quotientDeck(),numberCards:numbers([[1,'500'],[2,'4.5'],[3,'1'],[5,'7']])}),
  columns:()=>({cards:columnDeck(),numberCards:numbers(columns.map((id,i)=>[id,full(i+1)]))})
}
export const work=({remove=[]}={})=>new Machine({...decks.work(),remove})
export const least=({remove=[]}={})=>new Machine({...decks.least(),remove})
export const trial=({V3=1,remove=[]}={})=>new Machine({...decks.loops('2',String(V3)),remove})
