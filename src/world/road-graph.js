// 0.1 m grid: OSM ways sharing a node carry identical coordinates, so exact
// key matching is enough to find intersections.
const KEY_SCALE = 10;

const keyOf = (x, z) => `${Math.round(x * KEY_SCALE)}:${Math.round(z * KEY_SCALE)}`;

export function headingOf(dx, dz) {
  // Matches the game convention forward = (sin(rotY), 0, -cos(rotY)).
  return Math.atan2(dx, -dz);
}

// Builds a node/edge graph from road segments. Segments are split at every
// point shared with another segment, so intersections become real graph nodes.
export function buildRoadGraph(segments) {
  const segmentUses = new Map();
  const pointKeys = [];
  segments.forEach((segment, index) => {
    const keys = segment.points.map(([x, z]) => keyOf(x, z));
    pointKeys.push(keys);
    for (const key of keys) {
      let set = segmentUses.get(key);
      if (!set) { set = new Set(); segmentUses.set(key, set); }
      set.add(index);
    }
  });

  const nodes = [];
  const nodeByKey = new Map();
  const nodeOf = (key, x, z) => {
    let node = nodeByKey.get(key);
    if (!node) {
      node = { id: nodes.length, x, z, edges: [] };
      nodes.push(node);
      nodeByKey.set(key, node);
    }
    return node;
  };

  const edges = [];
  segments.forEach((segment, index) => {
    const keys = pointKeys[index];
    const isJunction = (i) => i === 0 || i === keys.length - 1 || segmentUses.get(keys[i]).size > 1;
    let start = 0;
    for (let i = 1; i < keys.length; i++) {
      if (!isJunction(i)) continue;
      const startKey = keys[start];
      const endKey = keys[i];
      const points = segment.points.slice(start, i + 1);
      start = i;
      if (points.length < 2) continue;
      let length = 0;
      for (let j = 1; j < points.length; j++) {
        length += Math.hypot(points[j][0] - points[j - 1][0], points[j][1] - points[j - 1][1]);
      }
      if (length < 1) continue;
      const a = nodeOf(startKey, points[0][0], points[0][1]);
      const b = nodeOf(endKey, points[points.length - 1][0], points[points.length - 1][1]);
      const edge = {
        id: edges.length, a: a.id, b: b.id, points, length,
        highway: segment.highway, width: segment.width,
        speedLimit: segment.speedLimit, oneway: segment.oneway, segment: index,
      };
      edges.push(edge);
      a.edges.push(edge.id);
      b.edges.push(edge.id);
    }
  });

  return { nodes, edges, segments };
}

// Position and heading at arc length s (clamped) along an edge polyline.
export function pointAt(edge, s) {
  const points = edge.points;
  const target = Math.min(Math.max(s, 0), edge.length);
  let travelled = 0;
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1];
    const [bx, bz] = points[i];
    const len = Math.hypot(bx - ax, bz - az);
    if (travelled + len >= target || i === points.length - 1) {
      const t = len > 0 ? (target - travelled) / len : 0;
      const dx = bx - ax, dz = bz - az;
      return {
        x: ax + dx * t,
        z: az + dz * t,
        heading: headingOf(dx, dz),
      };
    }
    travelled += len;
  }
  const [x, z] = points[points.length - 1];
  return { x, z, heading: 0 };
}

function distanceToSegment(px, pz, ax, az, bx, bz) {
  const dx = bx - ax, dz = bz - az;
  const lengthSq = dx * dx + dz * dz;
  if (lengthSq === 0) return Math.hypot(px - ax, pz - az);
  let t = ((px - ax) * dx + (pz - az) * dz) / lengthSq;
  t = Math.min(1, Math.max(0, t));
  return Math.hypot(px - (ax + dx * t), pz - (az + dz * t));
}

// Nearest road edge to a world point, with arc length along that edge.
export function nearestEdge(graph, x, z) {
  let best = null;
  let bestDistance = Infinity;
  let bestS = 0;
  for (const edge of graph.edges) {
    let travelled = 0;
    for (let i = 1; i < edge.points.length; i++) {
      const [ax, az] = edge.points[i - 1];
      const [bx, bz] = edge.points[i];
      const distance = distanceToSegment(x, z, ax, az, bx, bz);
      if (distance < bestDistance) {
        const len = Math.hypot(bx - ax, bz - az);
        const dx = bx - ax, dz = bz - az;
        const t = len > 0 ? ((x - ax) * dx + (z - az) * dz) / (len * len) : 0;
        bestDistance = distance;
        best = edge;
        bestS = travelled + Math.min(len, Math.max(0, t * len));
      }
      travelled += Math.hypot(bx - ax, bz - az);
    }
  }
  return best ? { edge: best, s: bestS, distance: bestDistance } : null;
}

// Deterministic random pick helper shared by traffic and spawning.
export function pickRandom(rng, list) {
  return list[Math.floor(rng() * list.length) % list.length];
}

// Keeps the player vehicle inside the nearest mapped carriageway and on the
// left side of traffic. It returns a soft correction target; callers blend it
// to avoid snapping the bus when changing lanes or passing junctions.
export function roadLanePosition(graph, x, z, vehicleHeading, vehicleWidth = 2.7) {
  const found = nearestEdge(graph, x, z);
  if (!found) return null;
  const center = pointAt(found.edge, found.s);
  let heading = center.heading;
  const headingDot = Math.sin(vehicleHeading) * Math.sin(heading)
    + (-Math.cos(vehicleHeading)) * (-Math.cos(heading));
  if (headingDot < 0) heading += Math.PI;
  const leftX = -Math.cos(heading);
  const leftZ = -Math.sin(heading);
  const lateral = (x - center.x) * leftX + (z - center.z) * leftZ;
  const maxLateral = Math.max(0, found.edge.width / 2 - vehicleWidth / 2 - 0.2);
  const laneOffset = Math.min(maxLateral, found.edge.width * 0.18);
  const laneHalfWidth = Math.min(1.4, Math.max(0.35, found.edge.width * 0.12));
  const clampedLateral = Math.min(maxLateral, Math.max(0, lateral));
  const targetLateral = Math.min(laneOffset + laneHalfWidth, Math.max(laneOffset - laneHalfWidth, clampedLateral));
  return {
    x: center.x + leftX * targetLateral,
    z: center.z + leftZ * targetLateral,
    distance: found.distance,
    roadWidth: found.edge.width,
    offRoad: found.distance > found.edge.width / 2 + 7,
  };
}
