// [HISTORICAL] Note G's operation numbers and column relationships.
// [CONCEIVED] Executable variable cards. Lowercase c is a clearing read.
// Original upper indices are value versions, never interpreted as control bits.
export const columns = [...Array.from({ length: 13 }, (_, i) => i + 1), 21, 22, 23, 24]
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
  ['*', 22, 11, 12, 'Advance from V22 to V23 on repeat'],
  ['+', '12c', '13c', 13, 'Accumulate the term'],
  ['-', '10c', 1, 10, 'Repeat from 13 until zero'],
  ['-', '24c', '13c', 24, 'Store the signed sum in V21–V24'],
  ['+', 1, '3c', 3, 'Advance n and clear working axes']
]
const operand = code => ({ id: parseInt(code,10), restore: !String(code).endsWith('c') })
export function noteG({corrected=false, negate=true}={}) {
  const cards = rows.map(([op,a,b,dest,description], i) => ({
    number:i+1, op, a:operand(a), b:operand(b), dest:[].concat(dest), description
  }))
  if (corrected) swap(cards[3])
  if (!negate) { cards[23].op='+'; swap(cards[23]) }
  return cards
}
export function swap(card) { [card.a,card.b]=[card.b,card.a] }

export function validate(cards) {
  if (cards.length!==25) throw Error('Expected 25 operation cards')
  cards.forEach(({number,op,a,b,dest},i)=>{
    if (number!==i+1 || !['+','-','*','/'].includes(op) ||
        ![a,b].every(x=>columns.includes(x.id) && typeof x.restore==='boolean') ||
        !dest.length || new Set(dest).size!==dest.length || !dest.every(x=>columns.includes(x)))
      throw Error('Invalid routing on card '+(i+1))
  })
}

// [CONCEIVED] Offset variable-card chains, retaining the printed n=4 addresses in the editor.
export function resolveCard(template, n, repeat) {
  const c=structuredClone(template)
  const resolve = id => {
    if(c.number===21 && id===22) return 22+repeat
    if(c.number===24 && id===24) return 20+n
    return id
  }
  c.a.id=resolve(c.a.id)
  c.b.id=resolve(c.b.id)
  c.dest=c.dest.map(resolve)
  if (![c.a.id,c.b.id,...c.dest].every(id=>columns.includes(id)))
    throw Error('Variable prism advanced beyond the Store')
  return c
}

export const symbol = op => ({'*':'×','/':'÷','-':'−','+':'+'})[op]
export const expression = c => 'V'+c.a.id+' '+symbol(c.op)+' V'+c.b.id+' → '+c.dest.map(id=>'V'+id).join(', ')
