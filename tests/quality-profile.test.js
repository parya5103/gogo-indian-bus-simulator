import test from 'node:test';
import assert from 'node:assert/strict';
import { getQualityProfile } from '../src/rendering/quality-profile.js';

test('selects a conservative profile for low-memory phones', () => {
  const profile = getQualityProfile({ deviceMemory: 2, hardwareConcurrency: 4, viewportWidth: 390 });
  assert.equal(profile.tier, 'low');
  assert.equal(profile.antialias, false);
  assert.equal(profile.shadows, false);
  assert.equal(profile.pixelRatio, 1);
  assert.deepEqual(profile.traffic, { car: 6, bus: 1, auto: 3 });
});

test('selects a balanced profile when device capabilities are unknown', () => {
  const profile = getQualityProfile({ viewportWidth: 390 });
  assert.equal(profile.tier, 'medium');
  assert.equal(profile.pixelRatio, 1.25);
  assert.equal(profile.shadows, true);
});

test('selects high quality only when memory, CPU and viewport justify it', () => {
  const profile = getQualityProfile({ deviceMemory: 8, hardwareConcurrency: 8, viewportWidth: 1200 });
  assert.equal(profile.tier, 'high');
  assert.equal(profile.pixelRatio, 1.6);
  assert.equal(profile.shadowMapSize, 1024);
  assert.deepEqual(profile.traffic, { car: 16, bus: 4, auto: 8 });
});

test('does not promote a high-memory phone with a small viewport to desktop quality', () => {
  const profile = getQualityProfile({ deviceMemory: 8, hardwareConcurrency: 8, viewportWidth: 430 });
  assert.equal(profile.tier, 'medium');
});
