import test from 'node:test';
import assert from 'node:assert/strict';
import { findNearestNode, findShortestRoute, getSettlementMissions } from '../src/world/missions.js';

const graph = {
  nodes: [
    { id: 0, x: 0, z: 0, edges: [0] },
    { id: 1, x: 2000, z: 0, edges: [0, 1] },
    { id: 2, x: 4000, z: 0, edges: [1] },
  ],
  edges: [
    { id: 0, a: 0, b: 1, length: 2000, oneway: false },
    { id: 1, a: 1, b: 2, length: 2000, oneway: false },
  ],
};

test('finds the nearest graph node', () => {
  assert.equal(findNearestNode(graph, 1900, 2).id, 1);
});

test('finds a shortest path and distance across road edges', () => {
  const route = findShortestRoute(graph, 0, 2);
  assert.deepEqual(route.edgeIds, [0, 1]);
  assert.deepEqual(route.nodeIds, [0, 1, 2]);
  assert.equal(route.distance, 4000);
});

test('creates destination missions from real named settlement records', () => {
  const places = [
    { id: 'origin', name: 'Indore', category: 'settlement', placeType: 'city', x: 0, z: 0 },
    { id: 'dest', name: 'Dewas', category: 'settlement', placeType: 'town', x: 4000, z: 0 },
  ];
  const missions = getSettlementMissions(graph, places, places[0], { maxDistance: 5000 });
  assert.equal(missions.length, 1);
  assert.equal(missions[0].destination.name, 'Dewas');
  assert.equal(missions[0].distance, 4000);
});

test('does not create a route through a one-way edge backwards', () => {
  const oneWay = {
    nodes: [{ id: 0, x: 0, z: 0, edges: [0] }, { id: 1, x: 10, z: 0, edges: [0] }],
    edges: [{ id: 0, a: 0, b: 1, length: 10, oneway: true }],
  };
  assert.equal(findShortestRoute(oneWay, 1, 0), null);
});
