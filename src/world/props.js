import { mulberry32 } from '../util/random.js';
import { headingOf } from './road-graph.js';

// Deterministic roadside prop placement along real OSM geometry. Emits plain
// {x, z, ...} records; main.js turns them into InstancedMeshes. No copyrighted
// assets are used: everything is procedural geometry.
const BUILDING_COLORS = [0xd9b382, 0xc9d3c0, 0xd6cfc4, 0xbfc8d6, 0xd8c4a8, 0xcabfae];
const MAJOR = new Set(['primary', 'secondary', 'trunk']);

function push(list, x, z, extra) {
  list.push({ x, z, ...extra });
}

// Spatially index road bounding boxes once. Props are at most ~30 m from
// their source carriageway, so a 40 m padded cell lookup finds every nearby
// crossing road without scanning the entire regional dataset for each prop.
export function buildRoadSpatialIndex(segments, cellSize = 64, padding = 40) {
  const cells = new Map();
  segments.forEach((segment, index) => {
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (const [x, z] of segment.points) {
      minX = Math.min(minX, x); maxX = Math.max(maxX, x);
      minZ = Math.min(minZ, z); maxZ = Math.max(maxZ, z);
    }
    if (!Number.isFinite(minX)) return;
    const minCellX = Math.floor((minX - padding) / cellSize);
    const maxCellX = Math.floor((maxX + padding) / cellSize);
    const minCellZ = Math.floor((minZ - padding) / cellSize);
    const maxCellZ = Math.floor((maxZ + padding) / cellSize);
    for (let gx = minCellX; gx <= maxCellX; gx++) {
      for (let gz = minCellZ; gz <= maxCellZ; gz++) {
        const key = `${gx}:${gz}`;
        let list = cells.get(key);
        if (!list) { list = []; cells.set(key, list); }
        list.push(index);
      }
    }
  });
  return { cells, cellSize };
}

// Signed clearance to the nearest carriageway: negative means on a road.
export function roadwayClearance(segments, x, z, spatialIndex = buildRoadSpatialIndex(segments)) {
  const gx = Math.floor(x / spatialIndex.cellSize);
  const gz = Math.floor(z / spatialIndex.cellSize);
  const candidates = spatialIndex.cells.get(`${gx}:${gz}`) || [];
  let best = Infinity;
  for (const index of candidates) {
    const segment = segments[index];
    const points = segment.points;
    for (let i = 1; i < points.length; i++) {
      const [ax, az] = points[i - 1];
      const [bx, bz] = points[i];
      const dx = bx - ax, dz = bz - az;
      const lengthSq = dx * dx + dz * dz;
      if (lengthSq === 0) continue;
      let t = ((x - ax) * dx + (z - az) * dz) / lengthSq;
      t = Math.max(0, Math.min(1, t));
      best = Math.min(best, Math.hypot(x - (ax + dx * t), z - (az + dz * t)) - segment.width / 2);
    }
  }
  return best;
}

function walkAlong(segment, spacing, jitter, rng, callback) {
  const points = segment.points;
  let travelled = 0;
  let nextAt = spacing * (0.5 + rng() * 0.6);
  let side = 1;
  for (let i = 1; i < points.length; i++) {
    const [ax, az] = points[i - 1];
    const [bx, bz] = points[i];
    const dx = bx - ax, dz = bz - az;
    const len = Math.hypot(dx, dz);
    if (len === 0) continue;
    const ux = dx / len, uz = dz / len;
    while (nextAt <= travelled + len) {
      const t = nextAt - travelled;
      const x = ax + ux * t;
      const z = az + uz * t;
      // Left-hand traffic country: props offset with signed side.
      const ox = uz * side, oz = -ux * side;
      callback(x, z, side, ux, uz, ox, oz, nextAt);
      side = -side;
      nextAt += spacing * (1 + jitter * (rng() - 0.5) * 2);
    }
    travelled += len;
  }
}

export function placeProps(segments, {
  seed = 42,
  treeSpacing = 18,
  lightSpacing = 34,
  shopSpacing = 55,
  buildingSpacing = 26,
  busStopSpacing = 380,
  signSpacing = 120,
  dividerSpacing = 4.5,
} = {}) {
  const rng = mulberry32(seed);
  const props = {
    trees: [], streetlights: [], shops: [], busStops: [], signs: [], buildings: [], dividers: [],
  };
  // Props near a junction must not land on the crossing road.
  const roadIndex = buildRoadSpatialIndex(segments);
  const offRoad = (x, z, margin = 0.8) => roadwayClearance(segments, x, z, roadIndex) >= margin;

  for (const segment of segments) {
    const half = segment.width / 2;
    const major = MAJOR.has(segment.highway);

    // Trees on every class, kept off the carriageway.
    walkAlong(segment, treeSpacing, 0.6, rng, (x, z, side, ux, uz, ox, oz) => {
      const offset = half + 1.2 + rng() * 2.5;
      const px = x + ox * offset, pz = z + oz * offset;
      if (offRoad(px, pz)) push(props.trees, px, pz, { scale: 0.7 + rng() * 0.8 });
    });

    // Streetlights on wider roads only.
    if (segment.width >= 9) {
      walkAlong(segment, lightSpacing, 0.3, rng, (x, z, side, ux, uz, ox, oz) => {
        const offset = half + 0.8;
        const px = x + ox * offset, pz = z + oz * offset;
        if (offRoad(px, pz, 0.4)) push(props.streetlights, px, pz, {
          rotation: headingOf(ux, uz),
        });
      });
    }

    // Roadside shops: small frontages hugging residential and tertiary streets.
    if (segment.highway === 'residential' || segment.highway === 'tertiary' || segment.highway === 'service') {
      walkAlong(segment, shopSpacing, 0.5, rng, (x, z, side, ux, uz, ox, oz) => {
        const offset = half + 3 + rng() * 2;
        const px = x + ox * offset, pz = z + oz * offset;
        if (offRoad(px, pz, 1.2)) push(props.shops, px, pz, {
          rotation: headingOf(ux, uz) + (side === 1 ? 0 : Math.PI),
          colorIndex: Math.floor(rng() * 6),
        });
      });
    }

    // Buildings lining all built-up roads.
    if (segment.highway !== 'service') {
      walkAlong(segment, buildingSpacing, 0.8, rng, (x, z, side, ux, uz, ox, oz) => {
        const depth = 7 + rng() * 9;
        const offset = half + 5 + depth / 2 + rng() * 3;
        const px = x + ox * offset, pz = z + oz * offset;
        if (offRoad(px, pz, 2.5)) push(props.buildings, px, pz, {
          width: 8 + rng() * 10,
          depth,
          rotation: headingOf(ux, uz) + Math.PI / 2,
          colorIndex: Math.floor(rng() * BUILDING_COLORS.length),
          floors: 1 + Math.floor(rng() * 4),
        });
      });
    }

    // Bus stops along major roads.
    if (major) {
      walkAlong(segment, busStopSpacing, 0.15, rng, (x, z, side, ux, uz, ox, oz) => {
        const offset = half + 2.2;
        const px = x + ox * offset, pz = z + oz * offset;
        if (offRoad(px, pz, 1.5)) push(props.busStops, px, pz, {
          rotation: headingOf(ux, uz),
        });
      });
    }

    // Speed limit signs facing oncoming traffic.
    walkAlong(segment, signSpacing, 0.4, rng, (x, z, side, ux, uz, ox, oz) => {
      const offset = half + 1;
      const px = x + ox * offset, pz = z + oz * offset;
      if (offRoad(px, pz, 0.3)) push(props.signs, px, pz, {
        rotation: headingOf(ux, uz),
        type: 'speed',
        value: segment.speedLimit,
      });
    });

    // Median blocks on divided roads (primary and wider).
    if (segment.width >= 14) {
      walkAlong(segment, dividerSpacing, 0, rng, (x, z, side, ux, uz) => {
        push(props.dividers, x, z, { rotation: headingOf(ux, uz) });
      });
    }
  }

  props.buildingColors = BUILDING_COLORS;
  return props;
}
