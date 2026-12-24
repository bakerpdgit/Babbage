import assert from 'node:assert/strict';
import test from 'node:test';
import { Machine, readout } from '../core/machine.js';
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
