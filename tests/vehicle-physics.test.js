import test from 'node:test';
import assert from 'node:assert/strict';
import { stepVehicle } from '../src/physics/vehicle.js';

test('vehicle accelerates forward when throttle is applied', () => {
  const next = stepVehicle({ speed: 0, steering: 0 }, { throttle: 1, brake: 0, steer: 0 }, 1);
  assert.ok(next.speed > 0);
});

test('vehicle braking never produces negative speed', () => {
  const next = stepVehicle({ speed: 2, steering: 0 }, { throttle: 0, brake: 1, steer: 0 }, 2);
  assert.equal(next.speed, 0);
});

test('steering input is clamped to the supported range', () => {
  const next = stepVehicle({ speed: 10, steering: 0 }, { throttle: 0, brake: 0, steer: 8 }, 1);
  assert.ok(next.steering <= 1);
  assert.ok(next.steering >= -1);
});
