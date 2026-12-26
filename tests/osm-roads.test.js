import test from 'node:test';
import assert from 'node:assert/strict';
import { getRoadLines, projectOsmCoordinate } from '../src/world/osm-roads.js';

test('Indore origin projects to local world origin', () => {
  assert.deepEqual(projectOsmCoordinate([75.8577, 22.7196]), [0, 0]);
});

test('OSM LineString and MultiLineString features become road lines', () => {
  const roads = getRoadLines({ type: 'FeatureCollection', features: [
    { type: 'Feature', properties: { highway: 'primary' }, geometry: { type: 'LineString', coordinates: [[75.8577,22.7196],[75.86,22.72]] } },
    { type: 'Feature', properties: {}, geometry: { type: 'MultiLineString', coordinates: [[[75.86,22.72],[75.861,22.721]]] } }
  ]});
  assert.equal(roads.length, 2);
  assert.equal(roads[0].length, 2);
});

test('invalid GeoJSON safely returns no roads', () => {
  assert.deepEqual(getRoadLines(null), []);
});
