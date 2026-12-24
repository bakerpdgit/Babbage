import assert from 'node:assert/strict';
import test from 'node:test';
import { Machine } from '../core/machine.js';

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
