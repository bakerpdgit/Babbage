import assert from 'node:assert/strict';
import test from 'node:test';
import { Bench, MechanicalFault } from '../core/bench.js';
import { Machine, readout } from '../core/machine.js';

const carryMachine = (config = {}) => new Machine({ mode: 'carry', ...config });
const wheelText = (number) => String(number).padStart(6, '0');
const register = (machine, axis) => readout(machine.axes[axis], 0);

function assertResult(machine, expected, source = 0) {
  assert.equal(machine.done, true);
  assert.equal(machine.fault, null);
  assert.equal(register(machine, 'A'), wheelText(expected));
  assert.equal(register(machine, 'I'), wheelText(source));
  assert.equal(machine.trace.length, 1);
  assert.equal(machine.trace[0].result, wheelText(expected));
}

test('every single-digit pair adds and subtracts with a spare digit for borrow', () => {
  for (let left = 0; left <= 9; left += 1) {
    for (let right = 0; right <= 9; right += 1) {
      const addition = carryMachine({ left: String(left), right: String(right), op: '+' }).run();
      assertResult(addition, left + right);

      const minuend = 10 + left;
      const subtraction = carryMachine({ left: String(minuend), right: String(right), op: '-' }).run();
      assertResult(subtraction, minuend - right);
    }
  }
});

test('deterministic six-digit inputs match independent integer arithmetic and restore the source', () => {
  let seed = 0xd8ef5a11;
  const sample = () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed % 1_000_000;
  };

  for (let trial = 0; trial < 64; trial += 1) {
    const left = sample();
    const right = sample();
    const addend = right % (1_000_000 - left);
    const addition = carryMachine({ left: wheelText(left), right: wheelText(addend), op: '+', restore: true }).run();
    assertResult(addition, left + addend, addend);

    const minuend = Math.max(left, right);
    const subtrahend = Math.min(left, right);
    const subtraction = carryMachine({
      left: wheelText(minuend), right: wheelText(subtrahend), op: '-', restore: true,
    }).run();
    assertResult(subtraction, minuend - subtrahend, subtrahend);
  }
});

test('clearing and restoring reads exhaust the source during transfer and leave different final source states', () => {
  const left = 555555;
  const right = 123123;

  for (const op of ['+', '-']) {
    const expected = op === '+' ? left + right : left - right;
    for (const restore of [false, true]) {
      const machine = carryMachine({ left: String(left), right: String(right), op, restore });
      assert.equal(register(machine, 'I'), wheelText(right));
      machine.advance(180);
      assert.equal(register(machine, 'I'), '000000');
      assert.equal(register(machine, 'A'), wheelText(expected));
      assertResult(machine.run(), expected, restore ? right : 0);
    }
  }
});

test('tooth advance reaches one detent at a time and a zero cam stops its slide', () => {
  const machine = carryMachine({ left: '0', right: '12' }).advance(60);
  const firstPitch = machine.nextStop;
  machine.advance(firstPitch - machine.position - 0.25);
  assert.equal(register(machine, 'A'), '000000');
  assert.equal(register(machine, 'I'), '000012');
  assert.ok(machine.view.rack[0] > 0);
  assert.ok(Math.abs(machine.view.gap) < 1e-8);

  machine.step('tooth');
  assert.equal(machine.position, firstPitch);
  assert.equal(register(machine, 'A'), '000011');
  assert.equal(register(machine, 'I'), '000001');
  assert.equal(machine.view.rows[1].stopped, true);
  const parkedRack = machine.view.rack[1];
  const secondPitch = machine.nextStop;

  machine.step('tooth');
  assert.equal(machine.position, secondPitch);
  assert.equal(register(machine, 'A'), '000012');
  assert.equal(register(machine, 'I'), '000000');
  assert.equal(machine.view.rows[0].stopped, true);
  assert.ok(machine.view.rack[0] > parkedRack);
  assert.ok(Math.abs(machine.view.rack[1] - parkedRack) < 1e-8);
  assert.ok(Math.abs(machine.view.gap) < 1e-8);
});

test('arbitrary-phase snapshots and backward seeks preserve the drive state', () => {
  const phases = [0, 12.75, 60.25, 74.5, 83.25, 188.5, 247.125, 291.625, 311.25, 327.25, 346.375, 359.75, 360];
  const configurations = [
    { left: '099999', right: '1', op: '+', restore: false },
    { left: '199999', right: '198981', op: '-', restore: true },
  ];

  for (const config of configurations) {
    const direct = carryMachine(config);
    const rewound = carryMachine(config).run();
    for (const phase of phases) {
      direct.advance(phase - direct.position);
      const resumed = carryMachine().restore(direct.snapshot());
      rewound.seek(phase);
      for (const machine of [resumed, rewound]) {
        assert.equal(machine.position, phase);
        assert.deepEqual(machine.axes, direct.axes);
        assert.deepEqual(machine.stroke, direct.stroke);
        assert.deepEqual(machine.view, direct.view);
        assert.deepEqual(machine.trace, direct.trace);
      }
      rewound.run();
    }
  }
});

function assertInterrupted(machine) {
  assert.throws(() => machine.run(), MechanicalFault);
  assert.equal(machine.done, false);
  assert.ok(machine.fault);
  assert.deepEqual(machine.trace, []);
}

test('removing a clutch, wire, bridge, sector, or latch interrupts the engaged drive path', () => {
  for (const id of ['outputClutch.0', 'wire.0', 'bridge.1', 'sector.1', 'latch.1']) {
    const machine = carryMachine({ left: '099999', right: '1', remove: [id] });
    assertInterrupted(machine);
    assert.notEqual(register(machine, 'A'), '100000', id);
    if (id === 'outputClutch.0') {
      assert.equal(register(machine, 'A'), '099999');
      assert.equal(register(machine, 'I'), '000001');
    }
  }
});

test('reverse drive depends on the idler and forward drive works without it', () => {
  const subtraction = carryMachine({ left: '100000', right: '1', op: '-', remove: ['idler.0'] });
  assertInterrupted(subtraction);
  assert.equal(register(subtraction, 'A'), '100000');
  assert.equal(register(subtraction, 'I'), '000001');

  const addition = carryMachine({ left: '100000', right: '1', op: '+' });
  assert.equal(addition.bench.parts.has('idler.0'), false);
  assertResult(addition.run(), 100001);
});

test('a blocked units slide stops before the first digit transfer', () => {
  const machine = carryMachine({ left: '099999', right: '1', jam: { cage: 0, mm: 3 } });
  assertInterrupted(machine);
  assert.equal(machine.failure.kind, 'collision');
  assert.equal(register(machine, 'A'), '099999');
  assert.equal(register(machine, 'I'), '000001');
});

test('removing pinion preload leaves backlash in the drive path', () => {
  const config = { left: '0', right: '9', op: '+' };
  const loaded = new Bench(config);
  assert.ok(Math.abs(loaded.solve(90).gap) < 1e-8);

  const loose = new Bench({ ...config, preload: 0 });
  assert.throws(() => loose.solve(90), (error) => error instanceof MechanicalFault && error.gap > 0);
});
