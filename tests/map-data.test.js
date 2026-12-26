import test from 'node:test';
import assert from 'node:assert/strict';
import { compactOsmCollection } from '../src/world/map-data.js';

test('compact map keeps drivable roads and named world POIs only', () => {
  const result = compactOsmCollection({ type:'FeatureCollection', features:[
    { type:'Feature', id:'way/1', properties:{ highway:'primary', name:'AB Road', surface:'asphalt', maxspeed:'60' }, geometry:{ type:'LineString', coordinates:[[75.123456,22.123456],[75.2,22.2]] } },
    { type:'Feature', id:'node/2', properties:{ place:'town', name:'Sanwer', population:'25000' }, geometry:{ type:'Point', coordinates:[75.8,22.9] } },
    { type:'Feature', id:'way/3', properties:{ building:'yes', name:'Unneeded building' }, geometry:{ type:'Polygon', coordinates:[] } },
  ]});
  assert.equal(result.features.length,2);
  assert.deepEqual(result.features[0].properties,{highway:'primary',maxspeed:'60',name:'AB Road'});
  assert.deepEqual(result.features[0].geometry.coordinates[0],[75.12346,22.12346]);
  assert.equal(result.features[1].properties.name,'Sanwer');
});

test('compact map drops unsupported highway classes and duplicate OSM IDs', () => {
  const road = { type:'Feature', id:'way/9', properties:{highway:'footway',name:'Path'}, geometry:{type:'LineString',coordinates:[[75,22],[75.1,22.1]]} };
  const poi = { type:'Feature', id:'node/10', properties:{amenity:'fuel',brand:'IndianOil',operator:'IndianOil',name:'Pump'}, geometry:{type:'Point',coordinates:[75,22]} };
  const result = compactOsmCollection({features:[road,poi,poi]});
  assert.equal(result.features.length,1);
  assert.equal(result.features[0].properties.brand,'IndianOil');
});
