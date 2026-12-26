import { mulberry32 } from '../util/random.js';
import { pointAt } from '../world/road-graph.js';
import { signalState } from './signals.js';

// Indian road traffic: cars, autos (auto-rickshaws) and buses that follow the
// real OSM road graph, keep lane discipline (left-hand traffic), queue behind
// each other, stop at red signals and turn at junctions.
export const VEHICLE_TYPES = {
  car: { length: 4.2, width: 1.8, maxSpeed: 16.7 },
  auto: { length: 3.2, width: 1.6, maxSpeed: 12.5 },
  bus: { length: 10.5, width: 2.6, maxSpeed: 11.1 },
};

function pickEdge(rng, candidates) {
  return candidates[Math.floor(rng() * candidates.length) % candidates.length];
}

export function createTraffic(graph, { counts = { car: 18, bus: 5, auto: 7 }, seed = 7 } = {}) {
  const rng = mulberry32(seed);
  const spawnable = graph.edges.filter((edge) => edge.length >= 20);
  if (spawnable.length === 0) return { vehicles: [], rng };

  const vehicles = [];
  const typeNames = Object.entries(counts).flatMap(([type, n]) => Array(n).fill(type));
  const occupied = []; // [x, z] of placed vehicles for spawn spacing

  for (const type of typeNames) {
    for (let attempt = 0; attempt < 24; attempt++) {
      const edge = pickEdge(rng, spawnable);
      const dir = edge.oneway ? 1 : (rng() < 0.5 ? 1 : -1);
      const s = 2 + rng() * (edge.length - 4);
      const pos = pointAt(edge, s);
      const clear = occupied.every(([ox, oz]) => Math.hypot(ox - pos.x, oz - pos.z) > 12);
      const spec = VEHICLE_TYPES[type];
      if (!clear) continue;
      const vehicle = {
        type, edgeId: edge.id, s, dir, speed: 0,
        x: pos.x, z: pos.z, heading: pos.heading,
        length: spec.length, width: spec.width, maxSpeed: spec.maxSpeed,
      };
      applyLaneOffset(vehicle, edge);
      vehicles.push(vehicle);
      occupied.push([pos.x, pos.z]);
      break;
    }
  }
  return { vehicles, rng };
}

function applyLaneOffset(vehicle, edge) {
  // Keep to the left of the travel direction (Indian driving side).
  const lane = Math.max(1.5, edge.width * 0.25);
  const points = edge.points;
  const last = points[points.length - 1];
  const first = points[0];
  const dx = last[0] - first[0];
  const dz = last[1] - first[1];
  const len = Math.hypot(dx, dz) || 1;
  const ux = (dx / len) * vehicle.dir;
  const uz = (dz / len) * vehicle.dir;
  vehicle.laneX = -uz * lane;
  vehicle.laneZ = ux * lane;
}

function advance(traffic, graph, vehicle, distanceTravelled) {
  const edge = graph.edges[vehicle.edgeId];
  if (vehicle.dir > 0) {
    vehicle.s += distanceTravelled;
    if (vehicle.s <= edge.length) return;
    const leftover = vehicle.s - edge.length;
    enterEdge(traffic, graph, vehicle, graph.nodes[edge.b], edge, leftover);
  } else {
    vehicle.s -= distanceTravelled;
    if (vehicle.s >= 0) return;
    const leftover = -vehicle.s;
    enterEdge(traffic, graph, vehicle, graph.nodes[edge.a], edge, leftover);
  }
}

function enterEdge(traffic, graph, vehicle, node, fromEdge, leftover) {
  vehicle.holdingRed = false;
  const candidates = [];
  for (const edgeId of node.edges) {
    const edge = graph.edges[edgeId];
    if (edge.length < 8) continue;
    const entersFromA = edge.a === node.id;
    const dir = entersFromA ? 1 : -1;
    if (edge.oneway && dir === -1) continue;
    if (edgeId === fromEdge.id && node.edges.length > 1) continue; // no U-turn unless dead end
    candidates.push({ edge, dir });
  }
  if (candidates.length === 0) {
    // Dead end: turn around on the same edge.
    vehicle.dir = -vehicle.dir;
    vehicle.s = vehicle.dir > 0 ? 0 : graph.edges[vehicle.edgeId].length;
    applyLaneOffset(vehicle, graph.edges[vehicle.edgeId]);
    return;
  }
  const choice = pickEdge(traffic.rng, candidates);
  vehicle.edgeId = choice.edge.id;
  vehicle.dir = choice.dir;
  vehicle.s = choice.dir > 0 ? leftover : choice.edge.length - leftover;
  applyLaneOffset(vehicle, choice.edge);
}

// Advances all traffic. player is { x, z } or null. Returns collision records.
export function stepTraffic(traffic, graph, signals, time, deltaSeconds, player) {
  const dt = Math.min(Math.max(Number(deltaSeconds) || 0, 0), 0.1);
  const collisions = [];
  const byLane = new Map();
  for (const vehicle of traffic.vehicles) {
    const key = `${vehicle.edgeId}:${vehicle.dir}`;
    let list = byLane.get(key);
    if (!list) { list = []; byLane.set(key, list); }
    list.push(vehicle);
  }
  for (const list of byLane.values()) list.sort((a, b) => a.s - b.s);

  for (const vehicle of traffic.vehicles) {
    const edge = graph.edges[vehicle.edgeId];
    if (!edge) continue;
    let target = Math.min(vehicle.maxSpeed, edge.speedLimit / 3.6);

    // Queue behind the vehicle ahead in the same lane.
    const list = byLane.get(`${vehicle.edgeId}:${vehicle.dir}`);
    const index = list.indexOf(vehicle);
    const leader = list[index + 1];
    if (leader) {
      const gap = (leader.s - leader.length / 2) - (vehicle.s + vehicle.length / 2);
      if (gap < 6) target = 0;
      else if (gap < 14) target = Math.min(target, leader.speed * (gap / 14));
    }

    // Stop for red/amber signals at the junction we are approaching.
    // Hold the brake until green so slow approach speeds never oscillate.
    const endNodeId = vehicle.dir > 0 ? edge.b : edge.a;
    const signal = signals?.byNode.get(endNodeId);
    if (signal) {
      const axis = signal.axisOf.get(edge.id) ?? 0;
      const state = signalState(signal, time, axis);
      const distToEnd = vehicle.dir > 0 ? edge.length - vehicle.s : vehicle.s;
      if (state === 'green' || distToEnd <= 2) vehicle.holdingRed = false;
      else if (distToEnd < 8 + vehicle.speed * 1.5) vehicle.holdingRed = true;
      if (vehicle.holdingRed) target = 0;
    }

    const rate = target > vehicle.speed ? 2.2 : 7;
    vehicle.speed += Math.max(-rate * dt, Math.min(rate * dt, target - vehicle.speed));
    vehicle.speed = Math.max(0, vehicle.speed);

    advance(traffic, graph, vehicle, vehicle.speed * dt);

    const edgeAfter = graph.edges[vehicle.edgeId];
    const pos = pointAt(edgeAfter, vehicle.s);
    vehicle.x = pos.x + vehicle.laneX;
    vehicle.z = pos.z + vehicle.laneZ;
    vehicle.heading = vehicle.dir > 0 ? pos.heading : pos.heading + Math.PI;

    if (player && Math.hypot(player.x - vehicle.x, player.z - vehicle.z) < vehicle.width / 2 + 1.5) {
      collisions.push({ index: traffic.vehicles.indexOf(vehicle), x: vehicle.x, z: vehicle.z, type: vehicle.type });
      vehicle.speed = 0;
    }
  }
  return collisions;
}
