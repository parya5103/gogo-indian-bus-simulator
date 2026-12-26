import * as THREE from 'three';
import { stepVehicle, applyDamage } from './physics/vehicle.js';
import { steerFromDrag, gearDisplay } from './physics/controls.js';
import { getRoadSegments } from './world/osm-roads.js';
import { buildRoadGraph, nearestEdge, pointAt } from './world/road-graph.js';
import { buildRoadRibbons, buildIntersectionPatches, buildCenterDashes } from './world/road-geometry.js';
import { placeProps } from './world/props.js';
import { createSignals, signalState } from './traffic/signals.js';
import { createTraffic, stepTraffic } from './traffic/ai-vehicles.js';
import './style.css';

const mount = document.querySelector('#game');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bb5a6);
scene.fog = new THREE.Fog(0x9bb5a6, 90, 420);
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 1200);
const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.7));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
mount.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xe8f4ff, 0x52634b, 2));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(-40, 90, 30);
sun.castShadow = true;
sun.shadow.mapSize.set(1024, 1024);
sun.shadow.camera.left = -60;
sun.shadow.camera.right = 60;
sun.shadow.camera.top = 60;
sun.shadow.camera.bottom = -60;
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 250;
sun.shadow.bias = -0.0005;
scene.add(sun);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(1600, 1600), new THREE.MeshStandardMaterial({ color: 0x718d70 }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.12;
ground.receiveShadow = true;
scene.add(ground);

// ---------------------------------------------------------------- bus model
const bus = new THREE.Group();
const body = new THREE.Mesh(new THREE.BoxGeometry(2.7, 3.3, 8.5), new THREE.MeshStandardMaterial({ color: 0xd52c24, roughness: 0.55 }));
body.position.y = 2.25;
body.castShadow = true;
bus.add(body);
const glass = new THREE.Mesh(new THREE.BoxGeometry(2.45, 1.05, 0.12), new THREE.MeshStandardMaterial({ color: 0x18384b, metalness: 0.15, roughness: 0.2 }));
glass.position.set(0, 3.05, -4.31);
bus.add(glass);
for (const z of [-1.2, 0.2, 1.6, 3.0]) {
  const side = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.9, 1.1), new THREE.MeshStandardMaterial({ color: 0x1d3d52, metalness: 0.1, roughness: 0.3 }));
  side.position.set(0, 2.9, z);
  bus.add(side);
}
const front = new THREE.Mesh(new THREE.BoxGeometry(2.72, 0.45, 0.18), new THREE.MeshStandardMaterial({ color: 0xf0c34b }));
front.position.set(0, 0.95, -4.3);
bus.add(front);
const headlampMaterial = new THREE.MeshStandardMaterial({ color: 0xfff6d8, emissive: 0x000000 });
const brakeMaterial = new THREE.MeshStandardMaterial({ color: 0x5a1410, emissive: 0x000000 });
const indicatorMaterials = { left: new THREE.MeshStandardMaterial({ color: 0x7a4a08, emissive: 0x000000 }), right: new THREE.MeshStandardMaterial({ color: 0x7a4a08, emissive: 0x000000 }) };
for (const x of [-1.05, 1.05]) {
  const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.1), headlampMaterial);
  lamp.position.set(x, 0.95, -4.42);
  bus.add(lamp);
  const brake = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.25, 0.1), brakeMaterial);
  brake.position.set(x, 0.95, 4.42);
  bus.add(brake);
}
const indicatorLamps = { left: [], right: [] };
for (const sideName of ['left', 'right']) {
  const x = sideName === 'left' ? -1.38 : 1.38;
  for (const z of [-4.35, 4.35]) {
    const lampMesh = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.3, 0.3), indicatorMaterials[sideName]);
    lampMesh.position.set(x, 1.6, z);
    bus.add(lampMesh);
    indicatorLamps[sideName].push(lampMesh);
  }
}
for (const x of [-1.42, 1.42]) for (const z of [-2.7, 2.7]) {
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 0.32, 20), new THREE.MeshStandardMaterial({ color: 0x17191c }));
  wheel.rotation.z = Math.PI / 2;
  wheel.position.set(x, 0.72, z);
  bus.add(wheel);
}
const headlightBeams = [];
for (const x of [-1.05, 1.05]) {
  const beam = new THREE.SpotLight(0xfff2cc, 0, 60, 0.5, 0.5, 1.2);
  beam.position.set(x, 1, -4.2);
  beam.target.position.set(x, 0, -30);
  bus.add(beam);
  bus.add(beam.target);
  headlightBeams.push(beam);
}
scene.add(bus);

// ------------------------------------------------------------- map loading
let graph = null;
let signals = null;
let traffic = null;
let busStops = [];
let spawn = { x: 0, z: 0, heading: 0 };
let mapReady = false;

function triangleGeometry(positions) {
  if (!positions.length) return null;
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.computeVertexNormals();
  return geometry;
}

function addRoads(geojson) {
  const segments = getRoadSegments(geojson);
  if (!segments.length) return false;
  graph = buildRoadGraph(segments);

  const asphalt = new THREE.MeshStandardMaterial({ color: 0x34383b, roughness: 1, side: THREE.DoubleSide });
  const roadPositions = buildRoadRibbons(segments).flatMap((group) => group.positions);
  const patchPositions = buildIntersectionPatches(graph);
  const roadMesh = new THREE.Mesh(triangleGeometry(roadPositions.concat(patchPositions)), asphalt);
  roadMesh.receiveShadow = true;
  scene.add(roadMesh);

  const dashGeometry = triangleGeometry(buildCenterDashes(segments));
  if (dashGeometry) {
    const dashMesh = new THREE.Mesh(dashGeometry, new THREE.MeshStandardMaterial({ color: 0xe8e4d8, roughness: 0.9, side: THREE.DoubleSide }));
    scene.add(dashMesh);
  }

  const props = placeProps(segments, { seed: 42 });
  addProps(props);
  busStops = props.busStops;

  signals = createSignals(graph, { minDegree: 4, max: 40 });
  addSignalMeshes(signals.signals);

  traffic = createTraffic(graph, { counts: { car: 16, bus: 4, auto: 8 }, seed: 7 });
  addTrafficMeshes(traffic.vehicles);

  const found = nearestEdge(graph, 0, 0);
  if (found) {
    const mid = pointAt(found.edge, found.edge.length / 2);
    spawn = { x: mid.x, z: mid.z, heading: mid.heading };
  }
  return true;
}

function instancedMesh(geometry, material, count, { shadows = false } = {}) {
  const mesh = new THREE.InstancedMesh(geometry, material, Math.max(count, 1));
  mesh.count = count;
  mesh.castShadow = shadows;
  mesh.instanceMatrix.setUsage(THREE.StaticDrawUsage);
  return mesh;
}

const dummy = new THREE.Object3D();

function addProps(props) {
  const palette = props.buildingColors.map((c) => new THREE.Color(c));

  // Trees: trunks + foliage as two instanced meshes.
  const trunk = instancedMesh(new THREE.CylinderGeometry(0.12, 0.2, 2.4, 6), new THREE.MeshLambertMaterial({ color: 0x6b4a2f }), props.trees.length);
  const foliage = instancedMesh(new THREE.IcosahedronGeometry(1.15, 0), new THREE.MeshLambertMaterial({ color: 0x3f7d3a }), props.trees.length);
  props.trees.forEach((tree, i) => {
    dummy.position.set(tree.x, 1.2 * tree.scale, tree.z);
    dummy.scale.setScalar(tree.scale);
    dummy.rotation.set(0, 0, 0);
    dummy.updateMatrix();
    trunk.setMatrixAt(i, dummy.matrix);
    dummy.position.y = 2.6 * tree.scale;
    dummy.updateMatrix();
    foliage.setMatrixAt(i, dummy.matrix);
  });
  scene.add(trunk, foliage);

  // Streetlights: pole + lamp head.
  const pole = instancedMesh(new THREE.CylinderGeometry(0.07, 0.1, 7, 6), new THREE.MeshLambertMaterial({ color: 0x8a9096 }), props.streetlights.length);
  const head = instancedMesh(new THREE.BoxGeometry(1.4, 0.18, 0.4), new THREE.MeshLambertMaterial({ color: 0xfff3c4 }), props.streetlights.length);
  props.streetlights.forEach((light, i) => {
    dummy.scale.setScalar(1);
    dummy.position.set(light.x, 3.5, light.z);
    dummy.rotation.set(0, light.rotation, 0);
    dummy.updateMatrix();
    pole.setMatrixAt(i, dummy.matrix);
    dummy.position.set(light.x, 6.9, light.z);
    dummy.updateMatrix();
    head.setMatrixAt(i, dummy.matrix);
  });
  scene.add(pole, head);

  // Buildings: one instanced box mesh with per-instance pastel colors.
  const buildings = instancedMesh(new THREE.BoxGeometry(1, 1, 1), new THREE.MeshLambertMaterial({ color: 0xffffff }), props.buildings.length);
  props.buildings.forEach((building, i) => {
    const height = building.floors * 3;
    dummy.position.set(building.x, height / 2, building.z);
    dummy.scale.set(building.width, height, building.depth);
    dummy.rotation.set(0, building.rotation, 0);
    dummy.updateMatrix();
    buildings.setMatrixAt(i, dummy.matrix);
    buildings.setColorAt(i, palette[building.colorIndex % palette.length]);
  });
  if (buildings.instanceColor) buildings.instanceColor.needsUpdate = true;
  scene.add(buildings);

  // Roadside shops: small box + coloured awning.
  const shopBox = instancedMesh(new THREE.BoxGeometry(4, 3, 3), new THREE.MeshLambertMaterial({ color: 0xd8cdb8 }), props.shops.length);
  const awning = instancedMesh(new THREE.BoxGeometry(4.4, 0.15, 1.4), new THREE.MeshLambertMaterial({ color: 0xffffff }), props.shops.length);
  const awningColors = [0xd52c24, 0x1d7a3e, 0xf0c34b, 0x2266cc, 0xdd7722, 0x7744aa].map((c) => new THREE.Color(c));
  props.shops.forEach((shop, i) => {
    dummy.position.set(shop.x, 1.5, shop.z);
    dummy.scale.setScalar(1);
    dummy.rotation.set(0, shop.rotation, 0);
    dummy.updateMatrix();
    shopBox.setMatrixAt(i, dummy.matrix);
    dummy.position.set(shop.x, 2.4, shop.z);
    dummy.translateZ(-2);
    dummy.updateMatrix();
    awning.setMatrixAt(i, dummy.matrix);
    awning.setColorAt(i, awningColors[shop.colorIndex % awningColors.length]);
  });
  if (awning.instanceColor) awning.instanceColor.needsUpdate = true;
  scene.add(shopBox, awning);

  // Median divider blocks on divided roads.
  const dividers = instancedMesh(new THREE.BoxGeometry(0.5, 0.3, 3.4), new THREE.MeshLambertMaterial({ color: 0xc9c4b4 }), props.dividers.length);
  props.dividers.forEach((divider, i) => {
    dummy.position.set(divider.x, 0.15, divider.z);
    dummy.rotation.set(0, divider.rotation, 0);
    dummy.updateMatrix();
    dividers.setMatrixAt(i, dummy.matrix);
  });
  scene.add(dividers);

  // Bus stop shelters (few, regular meshes).
  const shelterMaterial = new THREE.MeshLambertMaterial({ color: 0x2266aa });
  const roofMaterial = new THREE.MeshLambertMaterial({ color: 0xf0c34b });
  for (const stop of props.busStops) {
    const group = new THREE.Group();
    const shelter = new THREE.Mesh(new THREE.BoxGeometry(4, 2.6, 1.6), shelterMaterial);
    shelter.position.y = 1.3;
    const roof = new THREE.Mesh(new THREE.BoxGeometry(4.6, 0.2, 2.2), roofMaterial);
    roof.position.y = 2.7;
    const bench = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.4, 0.5), new THREE.MeshLambertMaterial({ color: 0x6b4a2f }));
    bench.position.set(0, 0.6, 0.4);
    group.add(shelter, roof, bench);
    group.position.set(stop.x, 0, stop.z);
    group.rotation.y = stop.rotation;
    scene.add(group);
  }

  // Speed limit signs with painted numbers (canvas textures, cached per limit).
  const poleMaterial = new THREE.MeshLambertMaterial({ color: 0x8a9096 });
  const plateCache = new Map();
  for (const sign of props.signs) {
    const group = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 2.6, 6), poleMaterial);
    pole.position.y = 1.3;
    let plate = plateCache.get(sign.value);
    if (!plate) {
      const canvas = document.createElement('canvas');
      canvas.width = 128;
      canvas.height = 128;
      const ctx = canvas.getContext('2d');
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(64, 64, 60, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#c0281e';
      ctx.lineWidth = 14;
      ctx.beginPath();
      ctx.arc(64, 64, 53, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#111111';
      ctx.font = 'bold 52px sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(String(sign.value), 64, 68);
      const texture = new THREE.CanvasTexture(canvas);
      plate = new THREE.Mesh(new THREE.CircleGeometry(0.45, 24), new THREE.MeshBasicMaterial({ map: texture, side: THREE.DoubleSide }));
      plateCache.set(sign.value, plate);
    }
    const plateClone = plate.clone();
    plateClone.position.y = 2.7;
    group.add(pole, plateClone);
    group.position.set(sign.x, 0, sign.z);
    group.rotation.y = sign.rotation;
    scene.add(group);
  }
}

// -------------------------------------------------------------- AI traffic
const trafficMeshes = {};
function addTrafficMeshes(vehicles) {
  const groups = { car: vehicles.filter((v) => v.type === 'car'), auto: vehicles.filter((v) => v.type === 'auto'), bus: vehicles.filter((v) => v.type === 'bus') };
  const dims = { car: [1.8, 1.5, 4.2], auto: [1.6, 1.7, 3.2], bus: [2.6, 3.1, 10.5] };
  const colors = {
    car: [0x2266cc, 0xdddddd, 0x333333, 0xd52c24, 0xdd7722, 0x1d7a3e],
    auto: [0xf5d020],
    bus: [0x1d7a3e, 0xd52c24, 0xdddddd],
  };
  for (const type of Object.keys(groups)) {
    const list = groups[type];
    const [w, h, l] = dims[type];
    const mesh = instancedMesh(new THREE.BoxGeometry(w, h, l), new THREE.MeshLambertMaterial({ color: 0xffffff }), list.length);
    list.forEach((vehicle, i) => {
      mesh.setColorAt(i, new THREE.Color(colors[type][i % colors[type].length]));
    });
    if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    scene.add(mesh);
    trafficMeshes[type] = { mesh, list };
  }
}

const signalLamps = [];
const lampMaterials = {
  red: new THREE.MeshStandardMaterial({ color: 0x661111, emissive: 0xff2211, emissiveIntensity: 1 }),
  amber: new THREE.MeshStandardMaterial({ color: 0x665511, emissive: 0xffaa11, emissiveIntensity: 1 }),
  green: new THREE.MeshStandardMaterial({ color: 0x115522, emissive: 0x22ff55, emissiveIntensity: 1 }),
  off: new THREE.MeshStandardMaterial({ color: 0x222222 }),
};
function addSignalMeshes(list) {
  const poleMaterial = new THREE.MeshLambertMaterial({ color: 0x3a3f44 });
  for (const signal of list) {
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.1, 5, 6), poleMaterial);
    pole.position.set(signal.x, 2.5, signal.z);
    scene.add(pole);
    const lamps = {};
    ['red', 'amber', 'green'].forEach((color, i) => {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), lampMaterials.off);
      lamp.position.set(signal.x, 4.6 - i * 0.55, signal.z);
      scene.add(lamp);
      lamps[color] = lamp;
    });
    signalLamps.push({ signal, lamps });
  }
}

// ------------------------------------------------------------------- input
const input = { throttle: 0, brake: 0, steer: 0 };
const touchInput = { throttle: 0, brake: 0, steer: 0 };
let vehicle = { speed: 0, steering: 0, gear: 'D', fuel: 100, damage: 0 };
let cameraMode = 0;
let headlightsOn = false;
let indicator = 'off'; // 'off' | 'left' | 'right'
const keys = new Set();
let currentLimit = 50;

const hud = {
  speed: document.querySelector('#speed'),
  gear: document.querySelector('#gear'),
  fuel: document.querySelector('#fuel-bar'),
  damage: document.querySelector('#damage-bar'),
  limit: document.querySelector('#limit-value'),
  indLeft: document.querySelector('#ind-left'),
  indRight: document.querySelector('#ind-right'),
  notice: document.querySelector('#notice'),
  refuel: document.querySelector('#refuel'),
  reset: document.querySelector('#reset'),
  wheel: document.querySelector('#wheel-disc'),
  gearbox: document.querySelector('#gearbox'),
};

function toggleCamera() { cameraMode = (cameraMode + 1) % 2; }

let audioCtx = null;
function honk() {
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  audioCtx = audioCtx || new Ctx();
  const now = audioCtx.currentTime;
  for (const freq of [210, 265]) {
    const osc = audioCtx.createOscillator();
    const gain = audioCtx.createGain();
    osc.type = 'sawtooth';
    osc.frequency.value = freq;
    gain.gain.value = 0.06;
    osc.connect(gain);
    gain.connect(audioCtx.destination);
    osc.start(now);
    osc.stop(now + 0.35);
  }
}

function toggleHeadlights() {
  headlightsOn = !headlightsOn;
  headlampMaterial.emissive.setHex(headlightsOn ? 0xfff2cc : 0x000000);
  headlampMaterial.emissiveIntensity = 1;
  for (const beam of headlightBeams) beam.intensity = headlightsOn ? 60 : 0;
}

function setIndicator(direction) {
  indicator = indicator === direction ? 'off' : direction;
}

function setGear(gear) {
  vehicle = { ...vehicle, gear };
  for (const button of hud.gearbox.querySelectorAll('button')) {
    button.classList.toggle('active', button.dataset.gear === gear);
  }
}

function resetBus() {
  vehicle = { speed: 0, steering: 0, gear: vehicle.gear, fuel: vehicle.fuel, damage: vehicle.damage };
  bus.position.set(spawn.x, 0, spawn.z);
  bus.rotation.y = spawn.heading;
}

function refuel() {
  vehicle = { ...vehicle, fuel: 100 };
  hud.refuel.classList.add('hidden');
  hud.notice.textContent = 'Fuel refilled';
}

addEventListener('keydown', (e) => {
  const key = e.key.toLowerCase();
  keys.add(key);
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
  if (key === 'c') toggleCamera();
  if (key === 'h') honk();
  if (key === 'l') toggleHeadlights();
  if (key === 'q') setIndicator('left');
  if (key === 'e') setIndicator('right');
  if (key === 'g') setGear(vehicle.gear === 'D' ? 'N' : vehicle.gear === 'N' ? 'R' : 'D');
  if (key === 'x') resetBus();
});
addEventListener('keyup', (e) => keys.delete(e.key.toLowerCase()));

document.querySelector('#camera').addEventListener('click', toggleCamera);
document.querySelector('#horn').addEventListener('click', honk);
document.querySelector('#lights').addEventListener('click', toggleHeadlights);
hud.indLeft.addEventListener('click', () => setIndicator('left'));
hud.indRight.addEventListener('click', () => setIndicator('right'));
hud.refuel.addEventListener('click', refuel);
hud.reset.addEventListener('click', resetBus);
for (const button of hud.gearbox.querySelectorAll('button')) {
  button.addEventListener('click', () => setGear(button.dataset.gear));
}

for (const button of document.querySelectorAll('[data-control]')) {
  const { control, value } = button.dataset;
  const start = (e) => { e.preventDefault(); touchInput[control] = Number(value); button.setPointerCapture?.(e.pointerId); };
  const end = () => { touchInput[control] = 0; };
  button.addEventListener('pointerdown', start);
  button.addEventListener('pointerup', end);
  button.addEventListener('pointercancel', end);
  button.addEventListener('lostpointercapture', end);
}

// Touch steering wheel: horizontal drag steers, release centres the wheel.
const wheelEl = document.querySelector('#wheel');
if (wheelEl) {
  let dragging = false;
  let startX = 0;
  wheelEl.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    dragging = true;
    startX = e.clientX;
    wheelEl.setPointerCapture?.(e.pointerId);
  });
  wheelEl.addEventListener('pointermove', (e) => {
    if (!dragging) return;
    touchInput.steer = steerFromDrag(e.clientX - startX);
  });
  const release = () => { dragging = false; touchInput.steer = 0; };
  wheelEl.addEventListener('pointerup', release);
  wheelEl.addEventListener('pointercancel', release);
  wheelEl.addEventListener('lostpointercapture', release);
}

// ----------------------------------------------------------------- loading
try {
  const response = await fetch('/data/indore-roads.geojson');
  if (response.ok) {
    mapReady = addRoads(await response.json());
  }
} catch (error) {
  console.warn('Indore OSM data is not installed yet.', error);
}
resetBus();
if (mapReady) {
  hud.notice.textContent = 'Indore OpenStreetMap roads loaded · Data © OpenStreetMap contributors (ODbL)';
  setTimeout(() => { hud.notice.textContent = ''; }, 6000);
} else {
  hud.notice.textContent = 'Prototype ready. Run npm run map:indore to download real Indore roads.';
}

// ---------------------------------------------------------------- game loop
const collisionCooldown = new Map();
let last = performance.now();
let simTime = 0;
let limitTimer = 0;

function animate(now) {
  requestAnimationFrame(animate);
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  simTime += dt;

  input.throttle = keys.has('w') || keys.has('arrowup') ? 1 : touchInput.throttle;
  input.brake = keys.has('s') || keys.has('arrowdown') ? 1 : touchInput.brake;
  input.steer = keys.has('a') || keys.has('arrowleft') ? -1 : keys.has('d') || keys.has('arrowright') ? 1 : touchInput.steer;

  limitTimer -= dt;
  if (graph && limitTimer <= 0) {
    limitTimer = 0.3;
    const found = nearestEdge(graph, bus.position.x, bus.position.z);
    if (found && found.distance < 12) currentLimit = found.edge.speedLimit;
  }
  vehicle = stepVehicle(vehicle, { ...input, gear: vehicle.gear, speedLimit: currentLimit }, dt);

  const yawRate = Math.max(-1.2, Math.min(1.2, (vehicle.speed / 4.5) * 0.68 * vehicle.steering));
  bus.rotation.y += yawRate * dt;
  const forward = new THREE.Vector3(Math.sin(bus.rotation.y), 0, -Math.cos(bus.rotation.y));
  bus.position.addScaledVector(forward, vehicle.speed * dt);

  // Lights and indicators.
  brakeMaterial.emissive.setHex(input.brake ? 0xff2211 : 0x000000);
  const blink = (simTime % 1) < 0.5;
  indicatorMaterials.left.emissive.setHex(indicator === 'left' && blink ? 0xffa511 : 0x000000);
  indicatorMaterials.right.emissive.setHex(indicator === 'right' && blink ? 0xffa511 : 0x000000);
  hud.indLeft.classList.toggle('blinking', indicator === 'left' && blink);
  hud.indRight.classList.toggle('blinking', indicator === 'right' && blink);
  hud.wheel.style.transform = `rotate(${vehicle.steering * 110}deg)`;

  // Traffic and signals.
  let collisions = [];
  if (traffic && graph) {
    collisions = stepTraffic(traffic, graph, signals, simTime, dt, { x: bus.position.x, z: bus.position.z });
    for (const type of Object.keys(trafficMeshes)) {
      const { mesh, list } = trafficMeshes[type];
      list.forEach((v, i) => {
        dummy.position.set(v.x, dimsOf(type), v.z);
        dummy.rotation.set(0, v.heading, 0);
        dummy.scale.setScalar(1);
        dummy.updateMatrix();
        mesh.setMatrixAt(i, dummy.matrix);
      });
      mesh.instanceMatrix.needsUpdate = true;
    }
  }
  if (signalLamps.length) {
    for (const { signal, lamps } of signalLamps) {
      // Signal head shows the state of the signal's dominant road axis.
      const axes = [...signal.axisOf.values()];
      const axis = axes[0] ?? 0;
      const state = signalState(signal, simTime, axis);
      lamps.red.material = state === 'red' ? lampMaterials.red : lampMaterials.off;
      lamps.amber.material = state === 'amber' ? lampMaterials.amber : lampMaterials.off;
      lamps.green.material = state === 'green' ? lampMaterials.green : lampMaterials.off;
    }
  }

  // Collision damage with cooldown per AI vehicle.
  for (const collision of collisions) {
    const lastHit = collisionCooldown.get(collision.index) ?? -10;
    if (simTime - lastHit > 1) {
      collisionCooldown.set(collision.index, simTime);
      vehicle = applyDamage(vehicle, 6);
    }
  }

  // Cameras.
  if (cameraMode === 0) {
    const target = bus.position.clone().add(new THREE.Vector3(0, 7, 14).applyAxisAngle(new THREE.Vector3(0, 1, 0), bus.rotation.y));
    camera.position.lerp(target, 0.09);
    camera.lookAt(bus.position.x, bus.position.y + 1, bus.position.z);
  } else {
    const offset = new THREE.Vector3(0, 3.55, -3.1).applyAxisAngle(new THREE.Vector3(0, 1, 0), bus.rotation.y);
    camera.position.copy(bus.position).add(offset);
    const look = bus.position.clone().addScaledVector(forward, 20).add(new THREE.Vector3(0, 2.4, 0));
    camera.lookAt(look);
  }

  // HUD.
  hud.speed.textContent = String(Math.round(Math.abs(vehicle.speed) * 3.6));
  hud.gear.textContent = `GEAR ${gearDisplay(vehicle.gear, vehicle.speed)}`;
  hud.fuel.style.width = `${vehicle.fuel}%`;
  hud.damage.style.width = `${vehicle.damage}%`;
  hud.limit.textContent = String(currentLimit);

  // Refuel when stopped at a bus stop and out of fuel.
  if (mapReady) {
    const stopped = Math.abs(vehicle.speed) < 0.5;
    const nearStop = stopped && busStops.some((stop) => Math.hypot(stop.x - bus.position.x, stop.z - bus.position.z) < 10);
    hud.refuel.classList.toggle('hidden', !(nearStop && vehicle.fuel < 95));
  }

  sun.position.set(bus.position.x - 40, 90, bus.position.z + 30);
  sun.target.position.copy(bus.position);
  sun.target.updateMatrixWorld();

  renderer.render(scene, camera);
}

function dimsOf(type) {
  return type === 'bus' ? 1.55 : type === 'auto' ? 0.85 : 0.75;
}

requestAnimationFrame(animate);
addEventListener('resize', () => {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(innerWidth, innerHeight);
});
