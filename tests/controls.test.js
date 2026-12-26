import test from 'node:test';
import assert from 'node:assert/strict';
import { steerFromDrag, gearDisplay } from '../src/physics/controls.js';

test('steering wheel drag maps to the -1..1 range and clamps', () => {
  assert.equal(steerFromDrag(0), 0);
  assert.equal(steerFromDrag(36), 0.5);
  assert.equal(steerFromDrag(-72), -1);
  assert.equal(steerFromDrag(-200), -1);
  assert.equal(steerFromDrag(200), 1);
});

test('garbage input is treated as centred steering', () => {
  assert.equal(steerFromDrag(undefined), 0);
  assert.equal(steerFromDrag('abc'), 0);
});

test('gear display shows R and N directly and D as an automatic number', () => {
  assert.equal(gearDisplay('R', -2), 'R');
  assert.equal(gearDisplay('N', 0), 'N');
  assert.equal(gearDisplay('D', 0), '1');
  assert.equal(gearDisplay('D', 5), '2');
  assert.equal(gearDisplay('D', 8), '3');
});
