import test from 'node:test';
import assert from 'node:assert/strict';
import { MP_WEST_CHUNKS, MP_WEST_MERGE_REGIONS } from '../src/world/regions.js';

test('MP west chunks cover the four target city coordinates', () => {
  const targets = {
    Indore: [22.7196, 75.8577],
    Ujjain: [23.1765, 75.7885],
    Khargone: [21.82, 75.61],
    Barwani: [22.03, 74.9],
  };
  for (const [name, [lat, lon]] of Object.entries(targets)) {
    assert.ok(MP_WEST_CHUNKS.some((b) => lat >= b.south && lat <= b.north && lon >= b.west && lon <= b.east), name);
  }
});

test('all Overpass chunks stay within downloader limits and overlap', () => {
  for (const b of MP_WEST_CHUNKS) {
    assert.ok(b.north - b.south <= 1.2);
    assert.ok(b.east - b.west <= 1.2);
  }
  assert.ok(MP_WEST_CHUNKS[0].north > MP_WEST_CHUNKS[2].south);
  assert.ok(MP_WEST_CHUNKS[0].east > MP_WEST_CHUNKS[1].west);
});

test('merge plan includes the original Indore data and all new chunks', () => {
  assert.equal(MP_WEST_MERGE_REGIONS[0], 'indore');
  assert.equal(MP_WEST_MERGE_REGIONS.length, 5);
});
