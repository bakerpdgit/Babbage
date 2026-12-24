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
// Every column is loaded by a number card, read and written.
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
export const decks={
  index:()=>({cards:indexDeck(),numberCards:numbers([[1,'1'],[3,'2'],[5,'7']])}),
  turns:()=>({cards:turnsDeck(),numberCards:numbers([[1,'1'],[2,'2']])}),
  print:()=>({cards:printDeck(),numberCards:numbers([[1,'6.2'],[2,'2.5'],[3,'4.0123456789876']])}),
  work:()=>({cards:workDeck(),numberCards:numbers([[1,'6.2'],[2,'2.5'],[3,'4']])}),
  loops:(V1='2',V3='1')=>({cards:trialDeck(),numberCards:numbers([[1,V1],[2,'1'],[3,V3]])}),
  columns:()=>({cards:columnDeck(),numberCards:numbers(columns.map((id,i)=>[id,String(i+1)]))})
}
export const work=({remove=[]}={})=>new Machine({...decks.work(),remove})
export const trial=({V3=1,remove=[]}={})=>new Machine({...decks.loops('2',String(V3)),remove})
