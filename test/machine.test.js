import assert from 'node:assert/strict';
import test from 'node:test';
import { display10, Machine, readout } from '../core/machine.js';
import { noteG } from '../core/program.js';
import { reference } from '../core/reference.js';

const resultAxes = ['V21', 'V22', 'V23', 'V24'];
const zero = '0.0000000000000';

function decimal(rational) {
  const [numerator, denominator = '1'] = rational.split('/');
  return Number(numerator) / Number(denominator);
}

for (const bootstrap of [false, true]) {
  for (const corrected of [false, true]) {
    const mode = bootstrap ? 'bootstrap' : 'single pass';
    const ratio = corrected ? 'corrected' : 'reversed';

    test(`${mode} with the ${ratio} ratio agrees with the exact reference`, () => {
      const config = { bootstrap, corrected };
      const machine = new Machine(config).run();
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
    });
  }
}

function seekRead(machine, from, to) {
  while (!machine.done && !(machine.stroke.kind === 'read' && machine.stroke.from === from && machine.stroke.axis === to)) {
    machine.step('cycle');
  }
  assert.equal(machine.done, false, `missing read ${from} → ${to}`);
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

test('snapshot restoration and backward seeking replay a partial return stroke', () => {
  const machine = new Machine({ corrected: true, bootstrap: true });
  seekRead(machine, 'V2', 'I');
  machine.advance(286.25);
  assert.equal(machine.phi, 286.25);
  assert.equal(readout(machine.axes.V2), '2.0000000000000');

  const checkpoint = machine.snapshot();
  const resumed = new Machine().restore(checkpoint);
  assert.deepEqual(resumed.axes, machine.axes);
  assert.deepEqual(resumed.stroke, machine.stroke);
  assert.ok(Math.abs(resumed.phi - machine.phi) < 1e-9);

  machine.step('card').seek(checkpoint.position);
  assert.equal(machine.position, checkpoint.position);
  assert.deepEqual(machine.axes, resumed.axes);
  assert.deepEqual(machine.view, resumed.view);

  machine.run();
  resumed.run();
  assert.deepEqual(resumed.trace, machine.trace);
  assert.deepEqual(resumed.axes, machine.axes);
  assert.equal(resumed.position, machine.position);
});

test('bootstrap exits on cards 7, 12, and 23 and advances variable Store addresses', () => {
  const machine = new Machine({ bootstrap: true }).run();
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
  assert.equal(new Machine().run().trace.length, 36);
});

test('replaying a late pitch detent restores the digits transferred at that detent', () => {
  const machine = new Machine({ bootstrap: true, corrected: true });
  while (!machine.done && !machine.trace.some(({ n, number }) => n === 4 && number === 23)) {
    machine.step('card');
  }
  seekRead(machine, 'A', 'V9');
  machine.advance(100);
  const replay = new Machine().restore(machine.snapshot());

  assert.deepEqual(replay.stroke.transferred, machine.stroke.transferred);
  assert.deepEqual(replay.axes, machine.axes);
  assert.equal(replay.phi, machine.phi);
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

test('rendered sleeves coincide with their detents throughout the bootstrap programme', () => {
  const machine = new Machine({ bootstrap: true });
  let inspected = 0;
  while (!machine.done) {
    const stroke = machine.stroke;
    for (const angle of [180, 255, 315]) {
      machine.advance(angle - machine.phi);
      const { dest, source } = machine.view;
      const digit = n => ((n % 10) + 10) % 10;
      assert.deepEqual(dest.map(digit), machine.axes[stroke.axis].digits);
      if (stroke.from) assert.deepEqual(source.map(digit), machine.axes[stroke.from].digits);
      inspected++;
    }
    machine.step('cycle');
  }
  assert.equal(inspected, machine.cycle * 3);
});

test('card checkpoints preserve branch state and traces during random access', () => {
  const machine = new Machine({ bootstrap: true }).run();
  const expected = machine.snapshot();
  const history = structuredClone(machine.trace);
  for (const index of [72, 15, 53, 6, 75]) {
    const row = history[index];
    machine.seek(row.cycle * 360);
    assert.deepEqual(machine.trace.at(-1), row);
  }
  assert.deepEqual(machine.run().snapshot(), expected);
  assert.deepEqual(machine.trace, history);
});
