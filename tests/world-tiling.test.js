import test from 'node:test';
import assert from 'node:assert/strict';
import { buildTileGrid, getGeometryBounds, indexFeaturesIntoTiles } from '../src/world/world-tiling.js';

test('builds a stable globally aligned tile grid with neighbor references', () => {
  const tiles = buildTileGrid({ south: 22.4, west: 75.4, north: 22.7, east: 75.7 }, 0.1);
  assert.equal(tiles.length, 16);
  assert.equal(new Set(tiles.map((tile) => tile.id)).size, tiles.length);
  const center = tiles.find((tile) => tile.latIndex === 224 && tile.lonIndex === 754);
  assert.ok(center);
  assert.ok(center.neighbors.includes('t224_755'));
  assert.deepEqual(center.bounds, { south: 22.4, west: 75.4, north: 22.5, east: 75.5 });
});

test('calculates bounds for nested GeoJSON line and polygon coordinates', () => {
  assert.deepEqual(
    getGeometryBounds({ type: 'MultiLineString', coordinates: [[[75.1, 22.2], [75.8, 22.9]], [[75.3, 22.4], [75.5, 22.6]]] }),
    { south: 22.2, west: 75.1, north: 22.9, east: 75.8 },
  );
});

test('keeps a complete road feature in every intersecting tile instead of clipping it at tile edges', () => {
  const tiles = buildTileGrid({ south: 22.4, west: 75.4, north: 22.6, east: 75.7 }, 0.1);
  const road = {
    type: 'Feature',
    id: 'way/123',
    properties: { highway: 'primary', name: 'AB Road' },
    geometry: { type: 'LineString', coordinates: [[75.45, 22.45], [75.65, 22.55]] },
  };
  const indexed = indexFeaturesIntoTiles([road], tiles);
  const roadTiles = indexed.filter((entry) => entry.features.some((feature) => feature.id === 'way/123'));
  assert.equal(roadTiles.length, 4);
  for (const entry of roadTiles) {
    const copied = entry.features.find((feature) => feature.id === 'way/123');
    assert.deepEqual(copied.geometry.coordinates, road.geometry.coordinates);
  }
});

test('deduplicates stable OSM IDs per tile and leaves unrelated tiles empty', () => {
  const tiles = buildTileGrid({ south: 22.4, west: 75.4, north: 22.6, east: 75.6 }, 0.1);
  const point = { type: 'Feature', id: 'node/7', properties: { place: 'village' }, geometry: { type: 'Point', coordinates: [75.42, 22.42] } };
  const indexed = indexFeaturesIntoTiles([point, { ...point }], tiles);
  assert.equal(indexed.reduce((sum, entry) => sum + entry.features.length, 0), 1);
  assert.equal(indexed.filter((entry) => entry.features.length > 0).length, 1);
});
