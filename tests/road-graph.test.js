import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRoadGraph, pointAt, nearestEdge } from '../src/world/road-graph.js';

const CROSSING = [
  { points: [[-50, 0], [0, 0], [50, 0]], highway: 'primary', width: 14, speedLimit: 60, name: 'EW', oneway: false },
  { points: [[0, -50], [0, 0], [0, 50]], highway: 'secondary', width: 11, speedLimit: 50, name: 'NS', oneway: false },
];

test('crossing roads share one junction node with all incident edges', () => {
  const graph = buildRoadGraph(CROSSING);
  const junction = graph.nodes.find((node) => node.edges.length >= 3);
  assert.ok(junction, 'junction node exists');
  assert.equal(junction.x, 0);
  assert.equal(junction.z, 0);
  assert.equal(junction.edges.length, 4);
  assert.equal(graph.nodes.length, 5);
  assert.equal(graph.edges.length, 4);
});

test('segments are split into edges between junctions', () => {
  const graph = buildRoadGraph(CROSSING);
  for (const edge of graph.edges) {
    assert.equal(edge.length, 50);
    assert.ok(edge.points.length >= 2);
  }
});

test('pointAt returns positions along the edge polyline', () => {
  const graph = buildRoadGraph(CROSSING);
  const edge = graph.edges[0];
  const middle = pointAt(edge, edge.length / 2);
  assert.equal(Math.round(middle.x), -25);
  assert.equal(Math.round(middle.z), 0);
  const clamped = pointAt(edge, 9999);
  assert.equal(clamped.x, 0);
});

test('nearestEdge finds the closest road and arc length', () => {
  const graph = buildRoadGraph(CROSSING);
  const found = nearestEdge(graph, 2, 1);
  assert.ok(found);
  assert.equal(found.edge.highway, 'primary');
  assert.ok(found.distance < 5);
});

test('oneway flag is preserved on edges', () => {
  const graph = buildRoadGraph([{ points: [[0, 0], [10, 0]], highway: 'primary', width: 14, speedLimit: 60, oneway: true }]);
  assert.equal(graph.edges[0].oneway, true);
});

test('road lane target keeps a bus on the left side of the mapped road', async () => {
  const { roadLanePosition } = await import('../src/world/road-graph.js');
  const graph = buildRoadGraph([{ points: [[0, 0], [100, 0]], highway: 'primary', width: 10, speedLimit: 60, oneway: false }]);
  const target = roadLanePosition(graph, 50, 0, Math.PI / 2, 2.7);
  assert.ok(target);
  assert.ok(target.z < 0, 'left-hand traffic lane is on the left of eastbound travel');
  assert.ok(Math.abs(target.x - 50) < 1);
  assert.equal(target.offRoad, false);
});

test('spatial nearest-edge index finds the correct road in a large region', () => {
  const graph = buildRoadGraph([
    { points: [[-10000, 0], [10000, 0]], highway: 'primary', width: 14, speedLimit: 60, oneway: false },
    { points: [[10000, 10000], [11000, 10000]], highway: 'secondary', width: 11, speedLimit: 50, oneway: false },
  ]);
  const found = nearestEdge(graph, 10500, 10002);
  assert.equal(found.edge.highway, 'secondary');
  assert.ok(found.distance < 3);
});
