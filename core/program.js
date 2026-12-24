// [HISTORICAL] Note G's operation numbers and column relationships.
// [CONCEIVED] Executable variable cards. Lowercase c is a clearing read.
// Original upper indices are value versions, never interpreted as control bits.
export const columns = [...Array.from({ length: 13 }, (_, i) => i + 1), 21, 22, 23, 24]
// Codes 25 and 26 have no column of their own. The Store selector adds the
// figure on V3 to the first, and moves the second on after each use.
export const moving={25:'V20+n',26:'V22+k'}
export const addresses=[...columns,25,26]
// Holes in the last two words of a variable card, in this order. They tell
// the backing gear what to do when the operation is over.
//   exit   after a zero result, run on to the next forward landing
//   back   otherwise, run back to the last backward landing
//   landF, landB   the landings, for either direction
//   sweep  clear V6, V7 and V11 and rewind V22+k
//   limit  stop unless V3 shows 1 to 4
//   stop   stop here
//   print  print the result before it goes to the Store
export const controls=['exit','back','landF','landB','sweep','limit','stop','print']
export const controlWord=18
export const mostCards=63
export const mostDestinations=12 // the reading carriage stops short of them
const holes={7:['exit'],12:['exit'],13:['landB'],23:['exit','back'],24:['landF','print'],25:['sweep','limit']}
const rows = [
  ['*', 2, 3, [4,5,6], 'Copy 2n to three axes'],
  ['-', '4c', 1, 4, '2n − 1'],
  ['+', '5c', 1, 5, '2n + 1'],
  ['/', '5c', '4c', 11, 'Intended ratio (2n − 1) / (2n + 1)'],
  ['/', '11c', 2, 11, 'Halve the ratio'],
  ['-', '13c', '11c', 13, 'Start the sum with A₀'],
  ['-', 3, 1, 10, 'n − 1 · if zero go to 24'],
  ['+', 2, '7c', 7, 'Start the denominator at 2'],
  ['/', 6, 7, 11, 'A₁ = 2n / 2'],
  ['*', 21, 11, 12, 'B₁ × A₁'],
  ['+', '12c', '13c', 13, 'Accumulate the first term'],
  ['-', '10c', 1, 10, 'If zero go to 24'],
  ['-', '6c', 1, 6, 'Decrease numerator'],
  ['+', 1, '7c', 7, 'Increase denominator'],
  ['/', 6, 7, 8, 'First factor'],
  ['*', '8c', '11c', 11, 'Apply first factor'],
  ['-', '6c', 1, 6, 'Decrease numerator'],
  ['+', 1, '7c', 7, 'Increase denominator'],
  ['/', 6, 7, 9, 'Second factor'],
  ['*', '9c', '11c', 11, 'Apply second factor'],
  ['*', 26, 11, 12, 'Advance from V22 to V23 on repeat'],
  ['+', '12c', '13c', 13, 'Accumulate the term'],
  ['-', '10c', 1, 10, 'Repeat from 13 until zero'],
  ['-', '25c', '13c', 25, 'Store the signed sum in V21–V24'],
  ['+', 1, '3c', 3, 'Advance n and clear working axes']
]
const operand = code => ({ id: parseInt(code,10), restore: !String(code).endsWith('c') })
export function noteG({corrected=false, negate=true}={}) {
  const cards = rows.map(([op,a,b,dest,description], i) => ({
    number:i+1, op, a:operand(a), b:operand(b), dest:[].concat(dest), control:holes[i+1]??[], description
  }))
  if (corrected) swap(cards[3])
  if (!negate) { cards[23].op='+'; swap(cards[23]) }
  return cards
}
export function swap(card) { [card.a,card.b]=[card.b,card.a] }

export function validate(cards) {
  // A chain needs two cards to turn on, and the camshaft carries its weight.
  if (!(cards.length>=2&&cards.length<=mostCards)) throw Error('A programme needs 2 to '+mostCards+' cards')
  cards.forEach(({number,op,a,b,dest,control=[]},i)=>{
    if (number!==i+1 || !['+','-','*','/'].includes(op) ||
        ![a,b].every(x=>addresses.includes(x.id) && typeof x.restore==='boolean') ||
        !dest.length || new Set(dest).size!==dest.length || !dest.every(x=>addresses.includes(x)) ||
        dest.length>mostDestinations || !control.every(k=>controls.includes(k)))
      throw Error('Invalid routing on card '+(i+1))
  })
  const has=k=>cards.some(c=>c.control?.includes(k))
  if (has('exit')&&!has('landF')) throw Error('Exit needs a card with a forward landing')
  if (has('back')&&!has('landB')) throw Error('Back needs a card with a backward landing')
}

export const symbol = op => ({'*':'×','/':'÷','-':'−','+':'+'})[op]
export const address = id => moving[id]??'V'+id
export const expression = c => address(c.a.id)+' '+symbol(c.op)+' '+address(c.b.id)+' → '+c.dest.map(address).join(', ')
