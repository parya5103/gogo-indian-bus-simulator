import test from 'node:test';
import assert from 'node:assert/strict';
import { buildRoadGraph } from '../src/world/road-graph.js';
import { createSignals, signalState } from '../src/traffic/signals.js';

const CROSSING = [
  { points: [[-50, 0], [0, 0], [50, 0]], highway: 'primary', width: 14, speedLimit: 60, name: 'EW', oneway: false },
  { points: [[0, -50], [0, 0], [0, 50]], highway: 'secondary', width: 11, speedLimit: 50, name: 'NS', oneway: false },
];

function setup() {
  const graph = buildRoadGraph(CROSSING);
  const grid = createSignals(graph, { minDegree: 3 });
  const signal = grid.signals[0];
  const junction = graph.nodes.find((n) => n.edges.length >= 3);
  const axis = signal.axisOf.get(junction.edges[0]);
  return { graph, grid, signal, axis };
}

test('signals are created at junctions', () => {
  const { grid, signal } = setup();
  assert.equal(grid.signals.length, 1);
  assert.equal(grid.byNode.get(signal.nodeId), signal);
});

test('signal cycles green, amber then red', () => {
  const { signal, axis } = setup();
  assert.equal(signalState(signal, 0, axis), 'green');
  assert.equal(signalState(signal, 13, axis), 'amber');
  assert.equal(signalState(signal, 16, axis), 'red');
});

test('opposite axes never show green at the same time', () => {
  const { signal, axis } = setup();
  for (let t = 0; t < 60; t += 0.5) {
    const a = signalState(signal, t, axis);
    const b = signalState(signal, t, 1 - axis);
    assert.ok(!(a === 'green' && b === 'green'), `both green at t=${t}`);
    assert.ok(!(a === 'amber' && b === 'amber'), `both amber at t=${t}`);
  }
});
