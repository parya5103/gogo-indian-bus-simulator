function distance(a, b) {
  return Math.hypot(a.x - b.x, a.z - b.z);
}

export function findNearestNode(graph, x, z) {
  if (!graph?.nodes?.length) return null;
  let nearest = null;
  let best = Infinity;
  for (const node of graph.nodes) {
    const d = Math.hypot(node.x - x, node.z - z);
    if (d < best) { best = d; nearest = node; }
  }
  return nearest ? { ...nearest, distance: best } : null;
}

class MinHeap {
  constructor() { this.items = []; }
  push(item) {
    const a = this.items;
    a.push(item);
    let i = a.length - 1;
    while (i > 0) {
      const p = (i - 1) >> 1;
      if (a[p].cost <= item.cost) break;
      a[i] = a[p]; i = p;
    }
    a[i] = item;
  }
  pop() {
    const a = this.items;
    if (!a.length) return null;
    const first = a[0];
    const last = a.pop();
    if (a.length) {
      let i = 0;
      while (true) {
        let child = i * 2 + 1;
        if (child >= a.length) break;
        if (child + 1 < a.length && a[child + 1].cost < a[child].cost) child++;
        if (a[child].cost >= last.cost) break;
        a[i] = a[child]; i = child;
      }
      a[i] = last;
    }
    return first;
  }
  get size() { return this.items.length; }
}

function shortestTree(graph, startNodeId) {
  const costs = new Map([[startNodeId, 0]]);
  const previous = new Map();
  const heap = new MinHeap();
  heap.push({ id: startNodeId, cost: 0 });
  while (heap.size) {
    const current = heap.pop();
    if (current.cost !== costs.get(current.id)) continue;
    const node = graph.nodes[current.id];
    if (!node) continue;
    for (const edgeId of node.edges) {
      const edge = graph.edges[edgeId];
      if (!edge) continue;
      let next;
      if (edge.a === current.id) next = edge.b;
      else if (edge.b === current.id && !edge.oneway) next = edge.a;
      else continue;
      const cost = current.cost + edge.length;
      if (cost < (costs.get(next) ?? Infinity)) {
        costs.set(next, cost);
        previous.set(next, { nodeId: current.id, edgeId });
        heap.push({ id: next, cost });
      }
    }
  }
  return { costs, previous };
}

function routeFromTree(tree, startId, endId) {
  if (!tree.costs.has(endId)) return null;
  const nodeIds = [endId];
  const edgeIds = [];
  let cursor = endId;
  while (cursor !== startId) {
    const step = tree.previous.get(cursor);
    if (!step) return null;
    edgeIds.push(step.edgeId);
    cursor = step.nodeId;
    nodeIds.push(cursor);
  }
  nodeIds.reverse();
  edgeIds.reverse();
  return { nodeIds, edgeIds, distance: tree.costs.get(endId) };
}

export function findShortestRoute(graph, startNodeId, endNodeId) {
  if (!graph?.nodes?.[startNodeId] || !graph?.nodes?.[endNodeId]) return null;
  if (startNodeId === endNodeId) return { nodeIds: [startNodeId], edgeIds: [], distance: 0 };
  return routeFromTree(shortestTree(graph, startNodeId), startNodeId, endNodeId);
}

// Missions are generated only from named, mapped settlements. Distances follow
// the OSM road graph, not straight-line guesses.
export function getSettlementMissions(graph, settlements, origin, { maxDistance = 120000, limit = 6 } = {}) {
  if (!graph?.nodes?.length || !Array.isArray(settlements) || !origin) return [];
  const start = findNearestNode(graph, origin.x, origin.z);
  if (!start) return [];
  const tree = shortestTree(graph, start.id);
  const missions = [];
  for (const destination of settlements) {
    if (!destination?.name || destination.id === origin.id || destination.category !== 'settlement' || destination.placeType === 'suburb') continue;
    const target = findNearestNode(graph, destination.x, destination.z);
    if (!target || target.id === start.id) continue;
    const route = routeFromTree(tree, start.id, target.id);
    if (!route || route.distance < 1500 || route.distance > maxDistance) continue;
    missions.push({
      id: `route:${origin.id}:${destination.id}`,
      title: `${origin.name} → ${destination.name}`,
      origin,
      destination,
      distance: route.distance,
      edgeIds: route.edgeIds,
      nodeIds: route.nodeIds,
    });
  }
  return missions.sort((a, b) => a.distance - b.distance).slice(0, limit);
}

export function nearestSettlement(settlements, x, z) {
  let best = null;
  let bestDistance = Infinity;
  for (const place of settlements || []) {
    if (place.category !== 'settlement' || place.placeType === 'suburb') continue;
    const d = distance(place, { x, z });
    if (d < bestDistance) { best = place; bestDistance = d; }
  }
  return best ? { place: best, distance: bestDistance } : null;
}
