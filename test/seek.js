import assert from 'node:assert/strict';

// Turn the engine to the start of a named Store read.
export function seekRead(machine, from, to) {
  while (!machine.done && !(machine.stroke.kind === 'read' && machine.stroke.from === from && machine.stroke.axis === to)) {
    machine.step('cycle');
  }
  assert.equal(machine.done, false, `missing read ${from} → ${to}`);
}
