import test from 'node:test';
import assert from 'node:assert/strict';
import { getWorldPOIs } from '../src/world/world-pois.js';

const geojson = {
  type: 'FeatureCollection',
  features: [
    { type: 'Feature', id: 'node/1', properties: { name: 'Indore', place: 'city' }, geometry: { type: 'Point', coordinates: [75.8577, 22.7196] } },
    { type: 'Feature', id: 'node/2', properties: { name: 'Rau Fuel Point', amenity: 'fuel', brand: 'Example Oil' }, geometry: { type: 'Point', coordinates: [75.86, 22.72] } },
    { type: 'Feature', id: 'way/3', properties: { name: 'Madhav Dhaba', amenity: 'restaurant' }, geometry: { type: 'Polygon', coordinates: [[[75.85,22.71],[75.851,22.71],[75.851,22.711],[75.85,22.711],[75.85,22.71]]] } },
    { type: 'Feature', id: 'node/4', properties: { highway: 'bus_stop', name: 'Rajwada Bus Stop' }, geometry: { type: 'Point', coordinates: [75.86, 22.72] } },
    { type: 'Feature', id: 'node/5', properties: { amenity: 'school', name: 'School' }, geometry: { type: 'Point', coordinates: [75.86, 22.72] } },
  ],
};

test('extracts named settlements, fuel stations, bus stops and food stops', () => {
  const pois = getWorldPOIs(geojson);
  assert.deepEqual(pois.map((p) => p.category), ['settlement', 'fuel', 'food', 'bus_stop']);
  assert.equal(pois[0].name, 'Indore');
  assert.equal(pois[1].brand, 'Example Oil');
  assert.equal(pois[2].name, 'Madhav Dhaba');
  assert.ok(Number.isFinite(pois[2].x) && Number.isFinite(pois[2].z));
});

test('does not invent names or return unnamed settlements', () => {
  const data = { type: 'FeatureCollection', features: [
    { type: 'Feature', properties: { place: 'village' }, geometry: { type: 'Point', coordinates: [75.8, 22.7] } },
  ] };
  assert.deepEqual(getWorldPOIs(data), []);
});

test('invalid and unsupported geometry is safely ignored', () => {
  assert.deepEqual(getWorldPOIs(null), []);
  assert.deepEqual(getWorldPOIs({ type: 'FeatureCollection', features: [
    { type: 'Feature', properties: { name: 'Village', place: 'village' }, geometry: { type: 'MultiPoint', coordinates: [] } },
  ] }), []);
});

test('includes names for major mapped roads', () => {
  const data = { type: 'FeatureCollection', features: [
    { type: 'Feature', id: 'way/99', properties: { name: 'AB Road', highway: 'primary' }, geometry: { type: 'LineString', coordinates: [[75.8, 22.7], [75.81, 22.71]] } },
  ] };
  const roads = getWorldPOIs(data);
  assert.equal(roads.length, 1);
  assert.equal(roads[0].category, 'road');
  assert.equal(roads[0].name, 'AB Road');
  assert.ok(Math.abs(roads[0].lon - 75.805) < 0.0001, 'line label uses the midpoint, not the first vertex');
});


test('keeps real mapped fuel brands when a station has no separate name', () => {
  const data = { type: 'FeatureCollection', features: [
    { type: 'Feature', id: 'node/fuel-brand', properties: { amenity: 'fuel', brand: 'Indian Oil', operator: 'Indian Oil Corporation' }, geometry: { type: 'Point', coordinates: [75.86, 22.72] } },
  ] };
  const pois = getWorldPOIs(data);
  assert.equal(pois.length, 1);
  assert.equal(pois[0].name, 'Indian Oil');
  assert.equal(pois[0].brand, 'Indian Oil Corporation');
});

test('uses mapped road reference when a named highway has no name tag', () => {
  const data = { type: 'FeatureCollection', features: [
    { type: 'Feature', id: 'way/nh52', properties: { highway: 'primary', ref: 'NH 52' }, geometry: { type: 'LineString', coordinates: [[75.8, 22.7], [75.81, 22.71]] } },
  ] };
  const roads = getWorldPOIs(data);
  assert.equal(roads.length, 1);
  assert.equal(roads[0].name, 'NH 52');
});
