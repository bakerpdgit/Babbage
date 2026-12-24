import assert from 'node:assert/strict';
import test from 'node:test';
import { Machine, readout } from '../core/machine.js';
import { punchNumber } from '../core/number.js';
import { examples } from '../ui/programmes.js';
import { seekRead } from './seek.js';

const zero = '0.0000000000000';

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

test('a machine can go on from the card boundaries of another', () => {
  // The page finds the length of a programme on a second machine, in a worker.
  const { cards, numbers } = examples.find((p) => p.name === 'Count down from 10');
  const config = { cards, numberCards: numbers.map(([id, value]) => punchNumber(id, value)), cardLimit: 1000 };
  const ahead = new Machine(config).run();
  const shown = new Machine(config);
  shown.checkpoints = new Map([...structuredClone(ahead.checkpoints)]);
  shown.seek(ahead.position);
  assert.ok(shown.done);
  for (const key of ['axes', 'trace', 'printer', 'position', 'store', 'counts']) assert.deepEqual(shown[key], ahead[key], key);
  shown.seek(ahead.position / 2);
  const alone = new Machine(config).advance(ahead.position / 2);
  assert.deepEqual(shown.axes, alone.axes);
  assert.equal(shown.printer.lines.length, alone.printer.lines.length);
});
