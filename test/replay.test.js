import assert from 'node:assert/strict';
import test from 'node:test';
import { Machine } from '../core/machine.js';
import { seekRead } from './seek.js';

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
