// Traffic signal state machine: two axes (0 = east-west, 1 = north-south)
// alternate green/amber/red on a fixed cycle with per-junction offsets.
export function createSignals(graph, { minDegree = 3, max = 40, green = 12, amber = 3 } = {}) {
  const junctions = graph.nodes
    .filter((node) => node.edges.length >= minDegree)
    .sort((a, b) => b.edges.length - a.edges.length)
    .slice(0, max);

  const byNode = new Map();
  const signals = junctions.map((node, index) => {
    const axisOf = new Map();
    for (const edgeId of node.edges) {
      const edge = graph.edges[edgeId];
      if (!edge) continue;
      const points = edge.points;
      const dx = points[points.length - 1][0] - points[0][0];
      const dz = points[points.length - 1][1] - points[0][1];
      axisOf.set(edgeId, Math.abs(dx) >= Math.abs(dz) ? 0 : 1);
    }
    const signal = {
      id: index,
      nodeId: node.id,
      x: node.x,
      z: node.z,
      axisOf,
      green,
      amber,
      offset: (index * 7) % (2 * (green + amber)),
    };
    byNode.set(node.id, signal);
    return signal;
  });

  return { signals, byNode };
}

export function signalState(signal, time, axis) {
  const cycle = 2 * (signal.green + signal.amber);
  const half = signal.green + signal.amber;
  const local = (((time + signal.offset) % cycle) + cycle) % cycle;
  const firstHalf = local < half;
  const inGreen = local % half < signal.green;
  const activeHere = (axis === 0) === firstHalf;
  if (activeHere) return inGreen ? 'green' : 'amber';
  return 'red';
}
