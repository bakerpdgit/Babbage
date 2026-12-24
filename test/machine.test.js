import assert from 'node:assert/strict';
import test from 'node:test';
import { display10, Machine, readout } from '../core/machine.js';
import { noteG } from '../core/program.js';
import { reference } from '../core/reference.js';
import { compare } from './golden.js';
import { seekRead } from './seek.js';

const resultAxes = ['V21', 'V22', 'V23', 'V24'];
const zero = '0.0000000000000';

function decimal(rational) {
  const [numerator, denominator = '1'] = rational.split('/');
  return Number(numerator) / Number(denominator);
}

// Several tests inspect the same finished programme. Run each one once.
const runs = new Map();
function finished(config) {
  const key = JSON.stringify(config);
  if (!runs.has(key)) runs.set(key, new Machine(config).run());
  return runs.get(key);
}

for (const bootstrap of [false, true]) {
  for (const corrected of [false, true]) {
    const mode = bootstrap ? 'bootstrap' : 'single pass';
    const ratio = corrected ? 'corrected' : 'reversed';

    test(`${mode} with the ${ratio} ratio agrees with the exact reference`, () => {
      const config = { bootstrap, corrected };
      const machine = finished(config);
      const exact = reference(config).map(decimal);
      const outputs = resultAxes.map((id) => display10(machine.axes[id]));

      assert.equal(machine.done, true);
      assert.equal(machine.fault, null);
      assert.deepEqual(outputs, exact.map((value) => value.toFixed(10)));
      resultAxes.forEach((id, index) => {
        const raw = readout(machine.axes[id]);
        assert.match(raw, /^-?\d+\.\d{13}$/);
        assert.ok(Math.abs(Number(raw) - exact[index]) < 3e-12, `${id}: ${raw}`);
      });

      const resultCards = machine.trace.filter(({ number }) => number === 24);
      const storedAxes = bootstrap ? resultAxes : ['V24'];
      assert.deepEqual(resultCards.map(({ result }) => result), storedAxes.map((id) => readout(machine.axes[id])));
      for (const id of ['I', 'J', 'A', 'P', 'Q', 'V6', 'V7', 'V11']) {
        assert.equal(readout(machine.axes[id]), zero, `cleared ${id}`);
      }
      compare([bootstrap && 'bootstrap', corrected && 'corrected'].filter(Boolean).join('-') || 'published', machine);
    });
  }
}

test('restoring reads return the source digits and clearing reads leave them at zero', () => {
  const machine = new Machine();
  seekRead(machine, 'V2', 'I');
  assert.equal(readout(machine.axes.V2), '2.0000000000000');
  assert.equal(readout(machine.axes.I), zero);
  machine.advance(180);
  assert.equal(readout(machine.axes.V2), zero);
  assert.equal(readout(machine.axes.I), '2.0000000000000');
  machine.advance(135);
  assert.equal(readout(machine.axes.V2), '2.0000000000000');

  seekRead(machine, 'V4', 'I');
  assert.equal(readout(machine.axes.V4), '8.0000000000000');
  machine.advance(180);
  assert.equal(readout(machine.axes.V4), zero);
  assert.equal(readout(machine.axes.I), '8.0000000000000');
  machine.advance(135);
  assert.equal(readout(machine.axes.V4), zero);
  machine.step('card');
  assert.equal(readout(machine.axes.V4), '7.0000000000000');
  assert.equal(readout(machine.axes.I), zero);
});

test('bootstrap exits on cards 7, 12, and 23 and advances variable Store addresses', () => {
  const machine = finished({ bootstrap: true, corrected: false });
  const expected = [
    { n: 1, count: 9, exit: 7, terms: [] },
    { n: 2, count: 14, exit: 12, terms: [] },
    { n: 3, count: 25, exit: 23, terms: ['V22'] },
    { n: 4, count: 36, exit: 23, terms: ['V22', 'V23'] },
  ];

  for (const { n, count, exit, terms } of expected) {
    const trace = machine.trace.filter((entry) => entry.n === n);
    const resultAxis = `V${20 + n}`;
    assert.equal(trace.length, count);
    assert.equal(trace.at(-3).number, exit);
    assert.equal(trace.at(-3).result, zero);
    assert.equal(trace.at(-2).number, 24);
    assert.equal(trace.at(-2).expression, `${resultAxis} − V13 → ${resultAxis}`);
    assert.equal(trace.at(-1).number, 25);
    assert.deepEqual(
      trace.filter(({ number }) => number === 21).map(({ expression }) => expression),
      terms.map((axis) => `${axis} × V11 → V12`),
    );
  }

  const firstExit = machine.trace.findIndex(({ n, number }) => n === 4 && number === 23);
  assert.equal(machine.trace[firstExit].result, '1.0000000000000');
  assert.equal(machine.trace[firstExit + 1].number, 13);
  assert.equal(finished({ bootstrap: false, corrected: false }).trace.length, 36);
});

test('literal sign stores and reuses the signed sum without negating it', () => {
  const config = { bootstrap: true, corrected: true, negate: false };
  const machine = new Machine(config).run();
  assert.deepEqual(
    resultAxes.map((id) => display10(machine.axes[id])),
    reference(config).map((value) => decimal(value).toFixed(10)),
  );
  const firstResult = machine.trace.find(({ number }) => number === 24);
  assert.equal(firstResult.expression, 'V13 + V21 → V21');
  assert.equal(firstResult.left, '-0.1666666666667');
  assert.equal(firstResult.right, zero);
  assert.equal(firstResult.result, firstResult.left);
  assert.equal(machine.trace.find(({ number }) => number === 10).left, firstResult.result);
});

test('invalid operation cards are rejected before execution', () => {
  const cards = noteG();
  cards[0].a.id = 999;
  assert.throws(() => new Machine({ cards }), /Invalid routing on card 1/);
  const deck = change => { const c = noteG(); change(c); return () => new Machine({ cards: c }); };
  assert.throws(deck(c => c[4].control.push('jump')), /Invalid routing on card 5/);
  assert.throws(deck(c => { c[23].control = []; }), /forward landing/);
  assert.throws(deck(c => { c[12].control = []; }), /backward landing/);
  assert.throws(deck(c => { c.length = 1; }), /2 to 63 cards/);
  // Six holes number a card, so 63 is the longest chain.
  assert.throws(deck(c => { while (c.length < 64) c.push({ ...c[0], number: c.length + 1 }); }), /2 to 63 cards/);
});

test('division by zero faults and stops the machine on the failing card', () => {
  const cards = noteG();
  cards[0] = { ...cards[0], op: '/', b: { id: 7, restore: true } };
  const machine = new Machine({ cards });

  assert.throws(() => machine.run(), /Division by zero/);
  assert.equal(machine.fault, 'Division by zero');
  assert.equal(machine.card.number, 1);
  assert.deepEqual(machine.trace, []);
  assert.throws(() => machine.step('cycle'), /Division by zero/);
});
