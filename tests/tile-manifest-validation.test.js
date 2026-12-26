import test from 'node:test';
import assert from 'node:assert/strict';
import { validateTileManifest } from '../src/world/tile-manifest-validation.js';

const tile = {
  id: 't224_757',
  file: '/data/tiles/t224_757.geojson',
  bounds: { south: 22.4, west: 75.7, north: 22.55, east: 75.85 },
  neighbors: ['t224_758'],
  featureCount: 2,
  bytes: 128,
  sha256: 'a'.repeat(64),
};

function manifest(overrides = {}) {
  return {
    schemaVersion: 1,
    tileSizeDegrees: 0.15,
    haloDegrees: 0.005,
    source: 'OpenStreetMap',
    license: 'ODbL-1.0',
    attribution: '© OpenStreetMap contributors',
    featureCount: 2,
    tiles: [tile, { ...tile, id: 't224_758', file: '/data/tiles/t224_758.geojson', bounds: { south: 22.4, west: 75.85, north: 22.55, east: 76 }, neighbors: ['t224_757'] }],
    ...overrides,
  };
}

test('accepts a complete tile manifest with reciprocal neighbors', () => {
  assert.deepEqual(validateTileManifest(manifest()), []);
});

test('rejects duplicate tile IDs and unsafe tile paths', () => {
  const input = manifest({ tiles: [tile, { ...tile, file: '/data/tiles/../private.geojson' }] });
  const errors = validateTileManifest(input);
  assert.ok(errors.some((error) => error.includes('duplicate tile ID')));
  assert.ok(errors.some((error) => error.includes('unsafe file path')));
});

test('rejects missing neighbor references and malformed hashes', () => {
  const input = manifest({ tiles: [{ ...tile, neighbors: ['t999_999'], sha256: 'bad' }] });
  const errors = validateTileManifest(input);
  assert.ok(errors.some((error) => error.includes('unknown neighbor')));
  assert.ok(errors.some((error) => error.includes('SHA-256')));
});

test('rejects negative feature counts and invalid geographic bounds', () => {
  const input = manifest({
    tiles: [{ ...tile, featureCount: -1, bounds: { south: 30, west: 75, north: 20, east: 76 } }],
  });
  const errors = validateTileManifest(input);
  assert.ok(errors.some((error) => error.includes('featureCount must be a non-negative integer')));
  assert.ok(errors.some((error) => error.includes('invalid geographic bounds')));
});
