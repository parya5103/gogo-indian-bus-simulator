import test from 'node:test';
import assert from 'node:assert/strict';
import { segmentsNearPoint } from '../src/world/road-chunks.js';

const segments = [
  { points: [[-100, 0], [100, 0]], highway: 'primary' },
  { points: [[5000, 5000], [5100, 5000]], highway: 'residential' },
  { points: [[0, 900], [0, 1100]], highway: 'secondary' },
];

test('selects roads whose geometry bounds intersect the active world radius', () => {
  assert.deepEqual(segmentsNearPoint(segments, 0, 0, 1000), [segments[0], segments[2]]);
});

test('keeps long road segments that cross into the active radius', () => {
  const longRoad = { points: [[-5000, 0], [5000, 0]], highway: 'trunk' };
  assert.deepEqual(segmentsNearPoint([longRoad], 0, 0, 50), [longRoad]);
});

test('returns an empty chunk for an empty or invalid input', () => {
  assert.deepEqual(segmentsNearPoint([], 0, 0, 100), []);
  assert.deepEqual(segmentsNearPoint(null, 0, 0, 100), []);
});
