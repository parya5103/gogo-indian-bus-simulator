import test from 'node:test';
import assert from 'node:assert/strict';
import { placeProps } from '../src/world/props.js';

const SEGMENTS = [
  { points: [[-50, 0], [0, 0], [50, 0]], highway: 'primary', width: 14, speedLimit: 60, name: 'EW', oneway: false },
  { points: [[0, -50], [0, 0], [0, 50]], highway: 'secondary', width: 11, speedLimit: 50, name: 'NS', oneway: false },
  { points: [[30, 30], [40, 40]], highway: 'residential', width: 7, speedLimit: 30, name: '', oneway: false },
];

function clearance(segments, x, z) {
  let best = Infinity;
  for (const segment of segments) {
    for (let i = 1; i < segment.points.length; i++) {
      const [ax, az] = segment.points[i - 1];
      const [bx, bz] = segment.points[i];
      const dx = bx - ax, dz = bz - az;
      const lengthSq = dx * dx + dz * dz;
      let t = ((x - ax) * dx + (z - az) * dz) / lengthSq;
      t = Math.max(0, Math.min(1, t));
      best = Math.min(best, Math.hypot(x - (ax + dx * t), z - (az + dz * t)) - segment.width / 2);
    }
  }
  return best;
}

test('placement is deterministic for the same seed', () => {
  const a = placeProps(SEGMENTS, { seed: 42 });
  const b = placeProps(SEGMENTS, { seed: 42 });
  assert.deepEqual(a.trees, b.trees);
  assert.deepEqual(a.buildings, b.buildings);
});

test('props generate for every category', () => {
  const props = placeProps(SEGMENTS, { seed: 42, shopSpacing: 6, busStopSpacing: 30 });
  assert.ok(props.trees.length > 0);
  assert.ok(props.streetlights.length > 0);
  assert.ok(props.shops.length > 0, 'residential street gets shops');
  assert.ok(props.buildings.length > 0);
  assert.ok(props.busStops.length > 0);
  assert.ok(props.signs.length > 0);
  assert.ok(props.dividers.length > 0, 'divided primary road gets median blocks');
});

test('trees never sit on any carriageway, including near junctions', () => {
  const props = placeProps(SEGMENTS, { seed: 42 });
  for (const tree of props.trees) {
    assert.ok(clearance(SEGMENTS, tree.x, tree.z) >= 0.8, `tree at ${tree.x},${tree.z} is on the road`);
  }
});

test('bus stops appear on major roads and away from the carriageway', () => {
  const props = placeProps(SEGMENTS, { busStopSpacing: 40, seed: 5 });
  assert.ok(props.busStops.length > 0);
  for (const stop of props.busStops) {
    assert.ok(clearance(SEGMENTS, stop.x, stop.z) >= 1.4);
  }
});

test('speed limit signs carry the road speed limit', () => {
  const props = placeProps(SEGMENTS, { seed: 42 });
  for (const sign of props.signs) {
    assert.equal(sign.type, 'speed');
    assert.ok([60, 50, 30].includes(sign.value));
  }
});
