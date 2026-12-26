import test from 'node:test';
import assert from 'node:assert/strict';
import { stepVehicle, applyDamage } from '../src/physics/vehicle.js';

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

test('reverse gear produces negative speed up to a safe limit', () => {
  const rolling = stepVehicle({ speed: 0, steering: 0, gear: 'R' }, { throttle: 1, brake: 0, steer: 0 }, 1);
  assert.ok(rolling.speed < 0);
  const floored = stepVehicle({ speed: -6.5, steering: 0, gear: 'R' }, { throttle: 1, brake: 0, steer: 0 }, 5);
  assert.ok(floored.speed >= -6.9 - 0.01);
});

test('neutral gear does not accelerate', () => {
  const next = stepVehicle({ speed: 0, steering: 0, gear: 'N' }, { throttle: 1, brake: 0, steer: 0 }, 2);
  assert.equal(next.speed, 0);
});

test('braking from reverse stops at zero without flipping to forward', () => {
  const next = stepVehicle({ speed: -3, steering: 0, gear: 'R' }, { throttle: 0, brake: 1, steer: 0 }, 2);
  assert.equal(next.speed, 0);
});

test('bus respects the current road speed limit', () => {
  let state = { speed: 0, steering: 0 };
  for (let i = 0; i < 60; i++) {
    state = stepVehicle(state, { throttle: 1, brake: 0, steer: 0, speedLimit: 30 }, 0.5);
  }
  assert.ok(state.speed <= 30 / 3.6 + 0.01);
});

test('fuel drains while driving and an empty tank means no power', () => {
  let state = { speed: 0, steering: 0, fuel: 50 };
  state = stepVehicle(state, { throttle: 1, brake: 0, steer: 0 }, 5);
  assert.ok(state.fuel < 50);
  const stalled = stepVehicle({ speed: 0, steering: 0, fuel: 0 }, { throttle: 1, brake: 0, steer: 0 }, 5);
  assert.equal(stalled.speed, 0);
});

test('collision damage reduces top speed', () => {
  const healthy = { speed: 0, steering: 0, fuel: 100, damage: 0 };
  const damaged = applyDamage(healthy, 50);
  assert.equal(damaged.damage, 50);
  let a = healthy;
  let b = damaged;
  for (let i = 0; i < 80; i++) {
    a = stepVehicle(a, { throttle: 1, brake: 0, steer: 0, speedLimit: 120 }, 0.5);
    b = stepVehicle(b, { throttle: 1, brake: 0, steer: 0, speedLimit: 120 }, 0.5);
  }
  assert.ok(b.speed < a.speed, `damaged ${b.speed} should be slower than healthy ${a.speed}`);
});

test('damage is clamped to 100', () => {
  const state = applyDamage({ damage: 95 }, 50);
  assert.equal(state.damage, 100);
});
