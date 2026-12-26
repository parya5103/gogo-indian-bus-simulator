// Pure geometry builders: they emit flat [x, y, z, ...] triangle lists that
// main.js uploads into THREE.BufferGeometry. Keeping this logic pure makes the
// road mesh math testable without WebGL.

const ROAD_Y = 0.02;
const DASH_Y = 0.05;

function pushTriangle(positions, a, b, c) {
  positions.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
}

// Per-point mitered left normal of a polyline.
function ribbonNormals(points) {
  const normals = [];
  for (let i = 0; i < points.length; i++) {
    let nx = 0, nz = 0;
    if (i > 0) {
      const dx = points[i][0] - points[i - 1][0];
      const dz = points[i][1] - points[i - 1][1];
      const len = Math.hypot(dx, dz);
      if (len > 0) { nx += dz / len; nz += -dx / len; }
    }
    if (i < points.length - 1) {
      const dx = points[i + 1][0] - points[i][0];
      const dz = points[i + 1][1] - points[i][1];
      const len = Math.hypot(dx, dz);
      if (len > 0) { nx += dz / len; nz += -dx / len; }
    }
    const len = Math.hypot(nx, nz);
    normals.push(len > 0 ? [nx / len, nz / len] : [0, 0]);
  }
  return normals;
}

function pushRibbon(positions, points, halfWidth, y) {
  const normals = ribbonNormals(points);
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1];
    const [bx, bz] = points[i];
    if (Math.hypot(bx - ax, bz - az) < 0.5) continue;
    const [anx, anz] = normals[i - 1];
    const [bnx, bnz] = normals[i];
    const aL = [ax + anx * halfWidth, y, az + anz * halfWidth];
    const aR = [ax - anx * halfWidth, y, az - anz * halfWidth];
    const bL = [bx + bnx * halfWidth, y, bz + bnz * halfWidth];
    const bR = [bx - bnx * halfWidth, y, bz - bnz * halfWidth];
    pushTriangle(positions, aL, bL, bR);
    pushTriangle(positions, aL, bR, aR);
  }
}

// One merged triangle list per highway class so main.js can tint classes differently.
export function buildRoadRibbons(segments) {
  const groups = new Map();
  for (const segment of segments) {
    let list = groups.get(segment.highway);
    if (!list) { list = []; groups.set(segment.highway, list); }
    pushRibbon(list, segment.points, segment.width / 2, ROAD_Y);
  }
  return [...groups].map(([highway, positions]) => ({ highway, positions }));
}

// Filled polygons under every junction (3+ connected edges) so turning
// traffic never drives over a gap between ribbons.
export function buildIntersectionPatches(graph) {
  const positions = [];
  const SEGMENT_SIDES = 10;
  for (const node of graph.nodes) {
    if (node.edges.length < 3) continue;
    let radius = 0;
    for (const edgeId of node.edges) {
      radius = Math.max(radius, graph.edges[edgeId]?.width ?? 7);
    }
    radius = Math.min(radius / 2 + 1.2, 12);
    for (let k = 0; k < SEGMENT_SIDES; k++) {
      const a0 = (k / SEGMENT_SIDES) * Math.PI * 2;
      const a1 = ((k + 1) / SEGMENT_SIDES) * Math.PI * 2;
      const p0 = [node.x + Math.cos(a0) * radius, 0.021, node.z + Math.sin(a0) * radius];
      const p1 = [node.x + Math.cos(a1) * radius, 0.021, node.z + Math.sin(a1) * radius];
      pushTriangle(positions, [node.x, 0.021, node.z], p0, p1);
    }
  }
  return positions;
}

// Dashed white centerline for divided major roads (width >= minWidth).
export function buildCenterDashes(segments, { minWidth = 11, dash = 3, gap = 4, width = 0.35 } = {}) {
  const positions = [];
  const half = width / 2;
  for (const segment of segments) {
    if (segment.width < minWidth) continue;
    const points = segment.points;
    let travelled = 0;
    let nextDash = 0;
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1];
      const [bx, bz] = points[i];
      const dx = bx - ax, dz = bz - az;
      const len = Math.hypot(dx, dz);
      if (len === 0) continue;
      const ux = dx / len, uz = dz / len;
      let segStart = 0;
      while (segStart < len) {
        if (travelled + segStart >= nextDash + dash) {
          nextDash += dash + gap;
          continue;
        }
        const from = Math.max(segStart, nextDash - travelled);
        const to = Math.min(len, nextDash + dash - travelled);
        if (to <= from) { segStart = len; break; }
        const cx1 = ax + ux * from, cz1 = az + uz * from;
        const cx2 = ax + ux * to, cz2 = az + uz * to;
        const nx = uz * half, nz = -ux * half;
        const q1 = [[cx1 + nx, DASH_Y, cz1 + nz], [cx1 - nx, DASH_Y, cz1 - nz]];
        const q2 = [[cx2 + nx, DASH_Y, cz2 + nz], [cx2 - nx, DASH_Y, cz2 - nz]];
        pushTriangle(positions, q1[0], q2[0], q2[1]);
        pushTriangle(positions, q1[0], q2[1], q1[1]);
        segStart = to;
        if (to >= nextDash + dash - travelled) nextDash += dash + gap;
      }
      travelled += len;
    }
  }
  return positions;
}
