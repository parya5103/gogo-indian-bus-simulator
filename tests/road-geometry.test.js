import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRoadGraph } from '../src/world/road-graph.js';
import { buildRoadRibbons, buildIntersectionPatches, buildCenterDashes } from '../src/world/road-geometry.js';

const SEGMENTS = [
  { points: [[-50, 0], [0, 0], [50, 0]], highway: 'primary', width: 14, speedLimit: 60, name: 'EW', oneway: false },
  { points: [[0, -50], [0, 0], [0, 50]], highway: 'secondary', width: 11, speedLimit: 50, name: 'NS', oneway: false },
];

test('road ribbons are grouped per highway class with triangle lists', () => {
  const ribbons = buildRoadRibbons(SEGMENTS);
  assert.deepEqual(ribbons.map((r) => r.highway).sort(), ['primary', 'secondary']);
  for (const ribbon of ribbons) {
    assert.ok(ribbon.positions.length > 0);
    assert.equal(ribbon.positions.length % 9, 0, 'whole triangles only');
  }
});

test('intersection patches are only generated at junction nodes', () => {
  const graph = buildRoadGraph(SEGMENTS);
  const patches = buildIntersectionPatches(graph);
  // One junction, 10-gon fan => 10 triangles => 30 vertices.
  assert.equal(patches.length / 9, 10);
  const empty = buildIntersectionPatches(buildRoadGraph([{ points: [[0, 0], [10, 0]], highway: 'primary', width: 14, speedLimit: 60, oneway: false }]));
  assert.equal(empty.length, 0);
});

test('center dashes are drawn only on divided wide roads', () => {
  const dashes = buildCenterDashes(SEGMENTS);
  assert.ok(dashes.length > 0);
  assert.equal(dashes.length % 9, 0);
  const narrow = buildCenterDashes([{ points: [[0, 0], [20, 0]], highway: 'residential', width: 7, speedLimit: 30, oneway: false }]);
  assert.equal(narrow.length, 0);
});
