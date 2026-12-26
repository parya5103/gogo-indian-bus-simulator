import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeFeatureCollections, selectRegionsToLoad, worldToGeoCoordinate } from '../src/world/regional-map-loader.js';

const regions = [
  { region:'indore', bounds:{south:22.4,west:75.4,north:23.35,east:76.25} },
  { region:'mp-west-southwest', bounds:{south:21.35,west:74.2,north:22.5,east:75.35} },
  { region:'mp-west-northeast', bounds:{south:22.4,west:75.25,north:23.55,east:76.4} },
];

test('world positions convert back to OSM latitude and longitude', () => {
  const coordinate = worldToGeoCoordinate(0, 0);
  assert.ok(Math.abs(coordinate.lat - 22.7196) < 1e-8);
  assert.ok(Math.abs(coordinate.lon - 75.8577) < 1e-8);
});

test('only unloaded regions near the bus are selected, nearest first', () => {
  const selected = selectRegionsToLoad(regions, 22.45, 75.3, ['indore']);
  assert.deepEqual(selected.map((item) => item.region), ['mp-west-southwest','mp-west-northeast']);
});

test('regional feature collections merge without duplicate OSM IDs', () => {
  const feature = { id:'way/1', properties:{name:'AB Road'}, geometry:{type:'LineString',coordinates:[[75,22],[75.1,22.1]]} };
  const merged = mergeFeatureCollections([{features:[feature]},{features:[feature,{id:'node/2',properties:{name:'Town'},geometry:{type:'Point',coordinates:[75,22]}}]}]);
  assert.equal(merged.features.length,2);
});

test('does not preload overlapping adjacent chunks while the bus remains inside a loaded region', () => {
  assert.deepEqual(selectRegionsToLoad(regions, 22.72, 75.86, ['indore']), []);
});
