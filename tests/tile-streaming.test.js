import test from 'node:test';
import assert from 'node:assert/strict';
import { selectTilesToLoad } from '../src/world/tile-streaming.js';

const tiles = [
  { id: 't302_1011', bounds: { south: 22.65, west: 75.75, north: 22.725, east: 75.825 }, neighbors: ['t302_1012', 't303_1011', 't303_1012'] },
  { id: 't302_1012', bounds: { south: 22.65, west: 75.825, north: 22.725, east: 75.9 }, neighbors: ['t302_1011', 't303_1012'] },
  { id: 't303_1011', bounds: { south: 22.725, west: 75.75, north: 22.8, east: 75.825 }, neighbors: ['t302_1011', 't303_1012'] },
  { id: 't303_1012', bounds: { south: 22.725, west: 75.825, north: 22.8, east: 75.9 }, neighbors: ['t302_1011', 't302_1012', 't303_1011'] },
  { id: 't304_1012', bounds: { south: 22.8, west: 75.825, north: 22.875, east: 75.9 }, neighbors: [] },
];

test('loads the tile containing the bus before any prefetch tiles', () => {
  const selected = selectTilesToLoad(tiles, 22.69, 75.79);
  assert.deepEqual(selected.map((tile) => tile.id), ['t302_1011']);
});

test('prefetches adjacent tiles only when the bus approaches a tile boundary', () => {
  const selected = selectTilesToLoad(tiles, 22.69, 75.82, [], 0.01);
  assert.deepEqual(selected.map((tile) => tile.id), ['t302_1011', 't302_1012']);
});

test('prefetches diagonal neighbors near a corner without loading distant tiles', () => {
  const selected = selectTilesToLoad(tiles, 22.724, 75.824, [], 0.005);
  assert.deepEqual(selected.map((tile) => tile.id), ['t302_1011', 't302_1012', 't303_1011', 't303_1012']);
});

test('does not request tiles already loaded and preserves current tile priority', () => {
  const selected = selectTilesToLoad(tiles, 22.69, 75.82, ['t302_1011'], 0.01);
  assert.deepEqual(selected.map((tile) => tile.id), ['t302_1012']);
});

test('returns no tiles for invalid coordinates or locations outside indexed coverage', () => {
  assert.deepEqual(selectTilesToLoad(tiles, 91, 75.8), []);
  assert.deepEqual(selectTilesToLoad(tiles, 20, 70), []);
  assert.deepEqual(selectTilesToLoad(tiles, Number.NaN, 75.8), []);
});

test('ignores malformed entries and does not duplicate tile IDs', () => {
  const selected = selectTilesToLoad([...tiles, null, tiles[1]], 22.69, 75.82, [], 0.01);
  assert.equal(new Set(selected.map((tile) => tile.id)).size, selected.length);
});
