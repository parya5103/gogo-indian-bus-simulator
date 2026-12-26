import test from 'node:test';
import assert from 'node:assert/strict';
import { validateWorldManifest, validateFeatureCollection } from '../src/world/world-data-validation.js';

const validManifest = () => ({
  regions: [{
    region: 'indore',
    file: '/data/indore-playable.geojson',
    bounds: { south: 22.4, west: 75.4, north: 23.35, east: 76.25 },
    featureCount: 2,
    bytes: 2048,
  }],
  featureCount: 2,
  source: 'OpenStreetMap contributors',
  license: 'ODbL-1.0',
  attribution: '© OpenStreetMap contributors',
});

test('accepts a well-formed regional manifest', () => {
  assert.deepEqual(validateWorldManifest(validManifest()), []);
});

test('rejects duplicate regions, unsafe paths, invalid bounds and incorrect totals', () => {
  const manifest = validManifest();
  manifest.regions.push({
    ...manifest.regions[0],
    file: '/../private.geojson',
    bounds: { south: 23, west: 76, north: 22, east: 75 },
  });
  manifest.featureCount = 99;
  const errors = validateWorldManifest(manifest);
  assert.ok(errors.some((error) => error.includes('duplicate region')));
  assert.ok(errors.some((error) => error.includes('unsafe data file')));
  assert.ok(errors.some((error) => error.includes('invalid bounds')));
  assert.ok(errors.some((error) => error.includes('featureCount total')));
});

test('requires OSM attribution and ODbL metadata', () => {
  const manifest = validManifest();
  delete manifest.attribution;
  manifest.license = 'unknown';
  const errors = validateWorldManifest(manifest);
  assert.ok(errors.some((error) => error.includes('attribution')));
  assert.ok(errors.some((error) => error.includes('ODbL')));
});

test('accepts valid GeoJSON features with unique OSM identities and geographic coordinates', () => {
  const collection = {
    type: 'FeatureCollection',
    features: [
      { type: 'Feature', id: 'way/1', properties: { highway: 'primary' }, geometry: { type: 'LineString', coordinates: [[75.5, 22.5], [75.6, 22.6]] } },
      { type: 'Feature', id: 'node/2', properties: { place: 'town' }, geometry: { type: 'Point', coordinates: [75.7, 22.7] } },
    ],
  };
  assert.deepEqual(validateFeatureCollection(collection, 'indore'), []);
});

test('rejects duplicate IDs, missing properties, unsupported geometry and invalid coordinates', () => {
  const feature = { type: 'Feature', id: 'way/1', properties: {}, geometry: { type: 'LineString', coordinates: [[75, 22], [75.1, 22.1]] } };
  const collection = {
    type: 'FeatureCollection',
    features: [
      feature,
      { ...feature },
      { type: 'Feature', id: 'node/3', geometry: { type: 'Point', coordinates: [181, 22] } },
      { type: 'Feature', id: 'node/4', properties: {}, geometry: { type: 'GeometryCollection', geometries: [] } },
    ],
  };
  const errors = validateFeatureCollection(collection, 'indore');
  assert.ok(errors.some((error) => error.includes('duplicate feature identity')));
  assert.ok(errors.some((error) => error.includes('properties')));
  assert.ok(errors.some((error) => error.includes('longitude')));
  assert.ok(errors.some((error) => error.includes('unsupported geometry')));
});
