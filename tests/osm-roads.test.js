import test from 'node:test';
import assert from 'node:assert/strict';
import { getRoadLines, getRoadSegments, projectOsmCoordinate, parseSpeedLimit } from '../src/world/osm-roads.js';

test('Indore origin projects to local world origin', () => {
  assert.deepEqual(projectOsmCoordinate([75.8577, 22.7196]), [0, 0]);
});

test('OSM LineString and MultiLineString features become road lines', () => {
  const roads = getRoadLines({ type: 'FeatureCollection', features: [
    { type: 'Feature', properties: { highway: 'primary' }, geometry: { type: 'LineString', coordinates: [[75.8577, 22.7196], [75.86, 22.72]] } },
    { type: 'Feature', properties: { highway: 'residential' }, geometry: { type: 'MultiLineString', coordinates: [[[75.86, 22.72], [75.861, 22.721]]] } },
  ] });
  assert.equal(roads.length, 2);
  assert.equal(roads[0].length, 2);
});

test('untagged and non-motorable features are skipped', () => {
  const segments = getRoadSegments({ type: 'FeatureCollection', features: [
    { type: 'Feature', properties: {}, geometry: { type: 'LineString', coordinates: [[75.85, 22.71], [75.851, 22.711]] } },
    { type: 'Feature', properties: { highway: 'footway' }, geometry: { type: 'LineString', coordinates: [[75.85, 22.7], [75.851, 22.701]] } },
    { type: 'Feature', properties: { highway: 'primary' }, geometry: { type: 'LineString', coordinates: [[75.85, 22.69], [75.851, 22.691]] } },
  ] });
  assert.equal(segments.length, 1);
  assert.equal(segments[0].highway, 'primary');
});

test('road classes map to different widths', () => {
  const segments = getRoadSegments({ type: 'FeatureCollection', features: [
    { type: 'Feature', properties: { highway: 'primary' }, geometry: { type: 'LineString', coordinates: [[75.8577, 22.7196], [75.86, 22.72]] } },
    { type: 'Feature', properties: { highway: 'residential' }, geometry: { type: 'LineString', coordinates: [[75.8577, 22.7196], [75.851, 22.711]] } },
  ] });
  const primary = segments.find((s) => s.highway === 'primary');
  const residential = segments.find((s) => s.highway === 'residential');
  assert.ok(primary.width > residential.width);
});

test('maxspeed tag overrides the class default speed limit', () => {
  const segments = getRoadSegments({ type: 'FeatureCollection', features: [
    { type: 'Feature', properties: { highway: 'primary', maxspeed: '80' }, geometry: { type: 'LineString', coordinates: [[75.8577, 22.7196], [75.86, 22.72]] } },
    { type: 'Feature', properties: { highway: 'primary' }, geometry: { type: 'LineString', coordinates: [[75.85, 22.7], [75.851, 22.701]] } },
  ] });
  assert.equal(segments[0].speedLimit, 80);
  assert.equal(segments[1].speedLimit, 60);
});

test('parseSpeedLimit falls back safely', () => {
  assert.equal(parseSpeedLimit('45', 30), 45);
  assert.equal(parseSpeedLimit(undefined, 30), 30);
  assert.equal(parseSpeedLimit('none', 30), 30);
  assert.equal(parseSpeedLimit(500, 30), 120);
});

test('invalid GeoJSON safely returns no roads', () => {
  assert.deepEqual(getRoadLines(null), []);
  assert.deepEqual(getRoadSegments({ features: 'nope' }), []);
});
