import assert from 'node:assert/strict';
import test from 'node:test';
import { reference } from '../core/reference.js';

test('single pass with the corrected A0 ratio', () => {
  assert.deepEqual(reference({ corrected: true }), ['1/6', '-1/30', '1/42', '-1/30']);
});

test('single pass with the reversed A0 ratio', () => {
  assert.deepEqual(reference(), ['1/6', '-1/30', '1/42', '139/630']);
});

test('bootstrap with the corrected A0 ratio', () => {
  assert.deepEqual(reference({ bootstrap: true, corrected: true }), ['1/6', '-1/30', '1/42', '-1/30']);
});

test('bootstrap with the reversed A0 ratio', () => {
  assert.deepEqual(reference({ bootstrap: true }), ['3/2', '-13/6', '211/30', '-25621/630']);
});

test('literal sign records the sum and feeds it back when bootstrapping', () => {
  assert.deepEqual(reference({ negate: false }), ['1/6', '-1/30', '1/42', '-139/630']);
  assert.deepEqual(reference({ corrected: true, negate: false }), ['1/6', '-1/30', '1/42', '1/30']);
  assert.deepEqual(reference({ bootstrap: true, corrected: true, negate: false }), [
    '-1/6', '-19/30', '-169/42', '-4273/90',
  ]);
});
