import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRoadGraph } from '../src/world/road-graph.js';
import { createSignals } from '../src/traffic/signals.js';
import { createTraffic, stepTraffic, VEHICLE_TYPES } from '../src/traffic/ai-vehicles.js';

const CROSSING = [
  { points: [[-50, 0], [0, 0], [50, 0]], highway: 'primary', width: 14, speedLimit: 60, name: 'EW', oneway: false },
  { points: [[0, -50], [0, 0], [0, 50]], highway: 'secondary', width: 11, speedLimit: 50, name: 'NS', oneway: false },
];

test('traffic spawns on the road graph and moves over time', () => {
  const graph = buildRoadGraph(CROSSING);
  const grid = createSignals(graph, { minDegree: 3 });
  const traffic = createTraffic(graph, { counts: { car: 4, bus: 1, auto: 2 }, seed: 7 });
  assert.equal(traffic.vehicles.length, 7);
  let moved = 0;
  let time = 0;
  for (let i = 0; i < 60; i++) {
    const before = traffic.vehicles.map((v) => v.s);
    stepTraffic(traffic, graph, grid, time, 0.1, null);
    moved += traffic.vehicles.filter((v, idx) => v.s !== before[idx]).length;
    time += 0.1;
  }
  assert.ok(moved > 0, 'vehicles advance along edges');
});

test('vehicles queue behind the vehicle ahead in the same lane', () => {
  const graph = buildRoadGraph([{ points: [[-100, 0], [100, 0]], highway: 'primary', width: 14, speedLimit: 60, oneway: true }]);
  const edge = graph.edges[0];
  const spec = VEHICLE_TYPES.car;
  const traffic = { vehicles: [], rng: () => 0.5 };
  traffic.vehicles.push({ type: 'car', edgeId: edge.id, s: 10, dir: 1, speed: 15, x: 0, z: 0, heading: 0, length: spec.length, width: spec.width, maxSpeed: spec.maxSpeed, laneX: 0, laneZ: 0 });
  traffic.vehicles.push({ type: 'car', edgeId: edge.id, s: 16, dir: 1, speed: 15, x: 0, z: 0, heading: 0, length: spec.length, width: spec.width, maxSpeed: spec.maxSpeed, laneX: 0, laneZ: 0 });
  stepTraffic(traffic, graph, null, 0, 0.1, null);
  const follower = traffic.vehicles[0];
  const leader = traffic.vehicles[1];
  assert.ok(follower.speed < leader.speed, `follower ${follower.speed} should be slower than leader ${leader.speed}`);
});

test('vehicles stop at red signals before the junction', () => {
  const graph = buildRoadGraph([
    { points: [[-100, 0], [0, 0]], highway: 'primary', width: 14, speedLimit: 60, name: 'EW', oneway: false },
    { points: [[0, 0], [100, 0]], highway: 'primary', width: 14, speedLimit: 60, name: 'EW2', oneway: false },
    { points: [[0, 0], [0, 50]], highway: 'secondary', width: 11, speedLimit: 50, name: 'NS', oneway: false },
  ]);
  const grid = createSignals(graph, { minDegree: 3, green: 12, amber: 3 });
  const junction = graph.nodes.find((n) => n.edges.length >= 3);
  const incoming = graph.edges.find((e) => e.b === junction.id);
  const spec = VEHICLE_TYPES.car;
  const traffic = { vehicles: [], rng: () => 0.5 };
  traffic.vehicles.push({ type: 'car', edgeId: incoming.id, s: 60, dir: 1, speed: 14, x: 0, z: 0, heading: 0, length: spec.length, width: spec.width, maxSpeed: spec.maxSpeed, laneX: 0, laneZ: 0 });
  // t=20: axis-0 approach sees red (green 0-12, amber 12-15).
  let time = 20;
  for (let i = 0; i < 60; i++) {
    stepTraffic(traffic, graph, grid, time, 0.1, null);
    time += 0.1;
  }
  const vehicle = traffic.vehicles[0];
  assert.ok(vehicle.s < incoming.length - 2, `stopped before the stop line: s=${vehicle.s} of ${incoming.length}`);
  assert.equal(vehicle.edgeId, incoming.id, 'did not run the red light');
  assert.ok(vehicle.speed < 1, `held at the red light, speed=${vehicle.speed}`);
});

test('vehicles turn into a connected edge at a junction on green', () => {
  const graph = buildRoadGraph([
    { points: [[-100, 0], [0, 0]], highway: 'primary', width: 14, speedLimit: 60, name: 'A', oneway: false },
    { points: [[0, 0], [100, 0]], highway: 'primary', width: 14, speedLimit: 60, name: 'B', oneway: false },
    { points: [[0, 0], [0, 50]], highway: 'secondary', width: 11, speedLimit: 50, name: 'C', oneway: false },
  ]);
  const grid = createSignals(graph, { minDegree: 3 });
  const junction = graph.nodes.find((n) => n.edges.length >= 3);
  const incoming = graph.edges.find((e) => e.b === junction.id);
  const spec = VEHICLE_TYPES.car;
  const traffic = { vehicles: [], rng: () => 0.9 };
  traffic.vehicles.push({ type: 'car', edgeId: incoming.id, s: 20, dir: 1, speed: 14, x: 0, z: 0, heading: 0, length: spec.length, width: spec.width, maxSpeed: spec.maxSpeed, laneX: 0, laneZ: 0 });
  let time = 0; // green for the approach axis
  for (let i = 0; i < 80; i++) {
    stepTraffic(traffic, graph, grid, time, 0.1, null);
    time += 0.1;
  }
  assert.notEqual(traffic.vehicles[0].edgeId, incoming.id, 'crossed into a new edge');
  const current = graph.edges[traffic.vehicles[0].edgeId];
  assert.ok(current, 'new edge is a real graph edge');
});

test('collisions with the player are reported and stop the AI vehicle', () => {
  const graph = buildRoadGraph([{ points: [[-100, 0], [100, 0]], highway: 'primary', width: 14, speedLimit: 60, oneway: true }]);
  const edge = graph.edges[0];
  const spec = VEHICLE_TYPES.car;
  const traffic = { vehicles: [], rng: () => 0.5 };
  traffic.vehicles.push({ type: 'car', edgeId: edge.id, s: 10, dir: 1, speed: 10, x: 0, z: 0, heading: 0, length: spec.length, width: spec.width, maxSpeed: spec.maxSpeed, laneX: 0, laneZ: 0 });
  stepTraffic(traffic, graph, null, 0, 0.1, null);
  const player = { x: traffic.vehicles[0].x, z: traffic.vehicles[0].z };
  const collisions = stepTraffic(traffic, graph, null, 0.1, 0.1, player);
  assert.equal(collisions.length, 1);
  assert.equal(traffic.vehicles[0].speed, 0);
});

test('oneway edges are never entered against the flow', () => {
  const graph = buildRoadGraph([
    { points: [[-100, 0], [0, 0]], highway: 'primary', width: 14, speedLimit: 60, name: 'A', oneway: false },
    { points: [[0, 0], [100, 0]], highway: 'primary', width: 14, speedLimit: 60, name: 'B', oneway: true },
    { points: [[0, 0], [0, 50]], highway: 'secondary', width: 11, speedLimit: 50, name: 'C', oneway: false },
  ]);
  const grid = createSignals(graph, { minDegree: 3 });
  const junction = graph.nodes.find((n) => n.edges.length >= 3);
  const incoming = graph.edges.find((e) => e.b === junction.id);
  const oneway = graph.edges.find((e) => e.oneway);
  const spec = VEHICLE_TYPES.car;
  const traffic = { vehicles: [], rng: () => 0.99 };
  traffic.vehicles.push({ type: 'car', edgeId: incoming.id, s: 10, dir: 1, speed: 14, x: 0, z: 0, heading: 0, length: spec.length, width: spec.width, maxSpeed: spec.maxSpeed, laneX: 0, laneZ: 0 });
  let time = 0;
  for (let i = 0; i < 120; i++) {
    stepTraffic(traffic, graph, grid, time, 0.1, null);
    time += 0.1;
    const vehicle = traffic.vehicles[0];
    const current = graph.edges[vehicle.edgeId];
    if (current.oneway) assert.equal(vehicle.dir, 1, 'oneway edge travelled forward only');
  }
  assert.ok(oneway, 'fixture has an oneway edge');
});
