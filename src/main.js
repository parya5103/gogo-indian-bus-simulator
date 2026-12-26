import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { stepVehicle, applyDamage } from './physics/vehicle.js';
import { steerFromDrag, gearDisplay } from './physics/controls.js';
import { getRoadSegments } from './world/osm-roads.js';
import { buildRoadGraph, nearestEdge, pointAt, roadLanePosition } from './world/road-graph.js';
import { buildRoadRibbons, buildIntersectionPatches, buildCenterDashes } from './world/road-geometry.js';
import { placeProps } from './world/props.js';
import { createSignals, signalState } from './traffic/signals.js';
import { createTraffic, stepTraffic } from './traffic/ai-vehicles.js';
import { getWorldPOIs } from './world/world-pois.js';
import { mergeFeatureCollections, selectRegionsToLoad, worldToGeoCoordinate } from './world/regional-map-loader.js';
import { getSettlementMissions, nearestSettlement } from './world/missions.js';
import { boardPassengers, completePassengerTrip } from './game/passengers.js';
import { getQualityProfile } from './rendering/quality-profile.js';
import './style.css';

const quality = getQualityProfile({
  deviceMemory: navigator.deviceMemory,
  hardwareConcurrency: navigator.hardwareConcurrency,
  viewportWidth: innerWidth,
});
const mount = document.querySelector('#game');
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9bb5a6);
scene.fog = new THREE.Fog(0x9bb5a6, 90, 420);
const camera = new THREE.PerspectiveCamera(65, innerWidth / innerHeight, 0.1, 1200);
const renderer = new THREE.WebGLRenderer({ antialias: quality.antialias, powerPreference: 'high-performance' });
renderer.setPixelRatio(Math.min(devicePixelRatio, quality.pixelRatio));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = quality.shadows;
mount.appendChild(renderer.domElement);
scene.add(new THREE.HemisphereLight(0xe8f4ff, 0x52634b, 2));
const sun = new THREE.DirectionalLight(0xffffff, 2.2);
sun.position.set(-40, 90, 30);
sun.castShadow = quality.shadows;
sun.shadow.mapSize.set(quality.shadowMapSize, quality.shadowMapSize);
sun.shadow.camera.left = -60;
sun.shadow.camera.right = 60;
sun.shadow.camera.top = 60;
sun.shadow.camera.bottom = -60;
sun.shadow.camera.near = 10;
sun.shadow.camera.far = 250;
sun.shadow.bias = -0.0005;
scene.add(sun);

const ground = new THREE.Mesh(new THREE.PlaneGeometry(500000, 500000), new THREE.MeshStandardMaterial({ color: 0x718d70 }));
ground.rotation.x = -Math.PI / 2;
ground.position.y = -0.12;
ground.receiveShadow = true;
scene.add(ground);
const mapRoot = new THREE.Group();
scene.add(mapRoot);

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
let busMixer = null;
let importedBusModel = null;

async function loadOpenSourceBusModel() {
  try {
    const loader = new GLTFLoader();
    const gltf = await loader.loadAsync('https://cdn.3dassets.dev/assets/34194/v1/model.glb');
    importedBusModel = gltf.scene;
    // Asset uses +Z forward; the simulator's forward axis is -Z.
    importedBusModel.rotation.y = Math.PI;
    bus.add(importedBusModel);
    // Remove the placeholder body after the licensed model has loaded. Keep
    // the SpotLights attached to the bus group for the existing headlight logic.
    for (const child of [...bus.children]) {
      if (child !== importedBusModel && child.isMesh) bus.remove(child);
    }

    // Retain working headlight, brake-light and indicator feedback on the
    // imported model rather than the prototype body.
    const frontIndicators = [];
    const rearIndicators = [];
    for (const x of [-0.88, 0.88]) {
      const headlamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.08), headlampMaterial);
      headlamp.position.set(x, 0.78, 6.04);
      importedBusModel.add(headlamp);
      const brakeLamp = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.2, 0.08), brakeMaterial);
      brakeLamp.position.set(x, 0.82, -6.04);
      importedBusModel.add(brakeLamp);
    }
    for (const side of ['left', 'right']) {
      const x = side === 'left' ? 1.2 : -1.2;
      for (const z of [5.98, -5.98]) {
        const lamp = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.24, 0.16), indicatorMaterials[side]);
        lamp.position.set(x, 1.42, z);
        importedBusModel.add(lamp);
        (z > 0 ? frontIndicators : rearIndicators).push({ side, lamp });
      }
    }
    indicatorLamps.left = [frontIndicators.find((item) => item.side === 'left')?.lamp, rearIndicators.find((item) => item.side === 'left')?.lamp];
    indicatorLamps.right = [frontIndicators.find((item) => item.side === 'right')?.lamp, rearIndicators.find((item) => item.side === 'right')?.lamp];
    for (const beam of headlightBeams) {
      beam.position.set(beam.position.x, 1.05, -5.8);
      beam.target.position.set(beam.position.x, 0, -35);
    }
    busMixer = new THREE.AnimationMixer(importedBusModel);
    const rolling = gltf.animations.find((clip) => /roll/i.test(clip.name));
    if (rolling) busMixer.clipAction(rolling).play();
    console.info('Loaded CC0 City Bus Single Decker model from 3DAssets.dev');
  } catch (error) {
    console.warn('Open-source bus model could not be loaded; using the procedural fallback.', error);
  }
}
loadOpenSourceBusModel();

// ------------------------------------------------------------- map loading
let graph = null;
let signals = null;
let traffic = null;
let busStops = [];
let worldPOIs = [];
let settlements = [];
let fuelStations = [];
let poiLabels = [];
let missionOptions = [];
let missionOriginId = null;
let activeMission = null;
let missionLine = null;
let passengerState = { passengers: 0, wallet: 0, completedTrips: 0, servedStopIds: [] };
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
  mapRoot.add(roadMesh);

  const dashGeometry = triangleGeometry(buildCenterDashes(segments));
  if (dashGeometry) {
    const dashMesh = new THREE.Mesh(dashGeometry, new THREE.MeshStandardMaterial({ color: 0xe8e4d8, roughness: 0.9, side: THREE.DoubleSide }));
    mapRoot.add(dashMesh);
  }

  const props = placeProps(segments, { seed: 42 });
  addProps(props);
  busStops = props.busStops;

  signals = createSignals(graph, { minDegree: 4, max: 40 });
  addSignalMeshes(signals.signals);

  traffic = createTraffic(graph, { counts: quality.traffic, seed: 7 });
  addTrafficMeshes(traffic.vehicles);

  const found = nearestEdge(graph, 0, 0);
  if (!mapReady && found) {
    const mid = pointAt(found.edge, found.edge.length / 2);
    spawn = { x: mid.x, z: mid.z, heading: mid.heading };
  }
  return true;
}

function makePoiLabel(text, color = '#102333') {
  const canvas = document.createElement('canvas');
  canvas.width = 512;
  canvas.height = 96;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = color;
  ctx.globalAlpha = 0.9;
  ctx.beginPath();
  ctx.roundRect(5, 5, 502, 86, 18);
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(text.slice(0, 32), 256, 49, 470);
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  const sprite = new THREE.Sprite(new THREE.SpriteMaterial({ map: texture, transparent: true, depthWrite: false }));
  sprite.scale.set(Math.max(7, Math.min(20, text.length * 0.42)), 1.9, 1);
  return sprite;
}

function addWorldMarkers(pois) {
  const stationCanopy = new THREE.MeshStandardMaterial({ color: 0xe7e7e7, roughness: 0.8 });
  const stationTrim = new THREE.MeshStandardMaterial({ color: 0x1d5da8, roughness: 0.6 });
  const pumpMaterial = new THREE.MeshStandardMaterial({ color: 0xf0f0f0, roughness: 0.5 });
  const signMaterial = new THREE.MeshStandardMaterial({ color: 0xd52c24, roughness: 0.7 });
  const busStopMaterial = new THREE.MeshStandardMaterial({ color: 0x2369a8, roughness: 0.7 });
  let roadLabels = 0;
  for (const poi of pois) {
    if (poi.category === 'settlement') {
      const marker = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 2.8, 8), new THREE.MeshLambertMaterial({ color: 0xf2c94c }));
      marker.position.set(poi.x, 1.4, poi.z);
      mapRoot.add(marker);
      const label = makePoiLabel(poi.name, '#173b2b');
      label.position.set(poi.x, 7, poi.z);
      mapRoot.add(label);
      poiLabels.push({ sprite: label, poi, range: 4200 });
    } else if (poi.category === 'fuel') {
      const station = new THREE.Group();
      const canopy = new THREE.Mesh(new THREE.BoxGeometry(8, 0.35, 5), stationCanopy);
      canopy.position.y = 4.2;
      station.add(canopy);
      const fascia = new THREE.Mesh(new THREE.BoxGeometry(8.1, 0.42, 0.35), stationTrim);
      fascia.position.set(0, 4.0, -2.4);
      station.add(fascia);
      for (const x of [-3.3, 3.3]) for (const z of [-1.8, 1.8]) {
        const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.18, 4, 0.18), stationTrim);
        pillar.position.set(x, 2, z);
        station.add(pillar);
      }
      for (const x of [-1.7, 0, 1.7]) {
        const pump = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.45, 0.65), pumpMaterial);
        pump.position.set(x, 0.72, 0);
        station.add(pump);
        const display = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, 0.04), new THREE.MeshBasicMaterial({ color: 0x142b36 }));
        display.position.set(x, 1.05, -0.34);
        station.add(display);
        const hose = new THREE.Mesh(new THREE.TorusGeometry(0.22, 0.035, 6, 12, Math.PI), new THREE.MeshLambertMaterial({ color: 0x222222 }));
        hose.position.set(x + 0.36, 0.8, 0);
        station.add(hose);
      }
      station.position.set(poi.x, 0, poi.z);
      mapRoot.add(station);
      const label = makePoiLabel(poi.brand ? `${poi.name} · ${poi.brand}` : poi.name, '#174c8a');
      label.position.set(poi.x, 7.1, poi.z);
      mapRoot.add(label);
      poiLabels.push({ sprite: label, poi, range: 1200 });
    } else if (poi.category === 'bus_stop') {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 2.4, 6), busStopMaterial);
      post.position.set(poi.x, 1.2, poi.z);
      mapRoot.add(post);
      const board = new THREE.Mesh(new THREE.BoxGeometry(0.85, 0.65, 0.12), busStopMaterial);
      board.position.set(poi.x, 2.15, poi.z);
      mapRoot.add(board);
      const label = makePoiLabel(poi.name, '#174c8a');
      label.position.set(poi.x, 4.2, poi.z);
      mapRoot.add(label);
      poiLabels.push({ sprite: label, poi, range: 350 });
    } else if (poi.category === 'road' && roadLabels < 140) {
      roadLabels++;
      const label = makePoiLabel(poi.name, '#3d4145');
      label.position.set(poi.x, 4.5, poi.z);
      mapRoot.add(label);
      poiLabels.push({ sprite: label, poi, range: 260 });
    } else if (poi.category === 'food') {
      const marker = new THREE.Mesh(new THREE.BoxGeometry(0.8, 1.6, 0.8), signMaterial);
      marker.position.set(poi.x, 0.8, poi.z);
      mapRoot.add(marker);
      const label = makePoiLabel(poi.name, '#8b3d12');
      label.position.set(poi.x, 4, poi.z);
      mapRoot.add(label);
      poiLabels.push({ sprite: label, poi, range: 500 });
    }
  }
}

function refreshMissionOptions() {
  if (!graph || !settlements.length || !hud.missionSelect) return;
  const nearest = nearestSettlement(settlements, bus.position.x, bus.position.z);
  if (!nearest || nearest.distance > 18000) {
    if (missionOriginId === null) return;
    missionOriginId = null;
    hud.missionSelect.innerHTML = '<option value="">No mapped town nearby</option>';
    hud.missionSelect.disabled = true;
    hud.startMission.disabled = true;
    hud.missionStatus.textContent = 'Drive closer to a mapped town or village to find route missions.';
    return;
  }
  if (missionOriginId === nearest.place.id) return;
  missionOriginId = nearest.place.id;
  missionOptions = getSettlementMissions(graph, settlements, nearest.place, { maxDistance: 160000, limit: 10 });
  hud.missionSelect.innerHTML = '';
  for (const mission of missionOptions) {
    const option = document.createElement('option');
    option.value = mission.id;
    option.textContent = `${mission.title} · ${(mission.distance / 1000).toFixed(1)} km`;
    hud.missionSelect.appendChild(option);
  }
  hud.missionSelect.disabled = missionOptions.length === 0;
  hud.startMission.disabled = missionOptions.length === 0;
  hud.missionStatus.textContent = missionOptions.length
    ? `Start from mapped settlement: ${nearest.place.name}. Routes follow connected OSM roads.`
    : `No connected destination found from ${nearest.place.name} in this downloaded map chunk.`;
}

function startSelectedMission() {
  const mission = missionOptions.find((item) => item.id === hud.missionSelect.value) || missionOptions[0];
  if (!mission || !graph) return;
  activeMission = mission;
  passengerState = { ...passengerState, servedStopIds: [] };
  if (missionLine) { scene.remove(missionLine); missionLine.geometry.dispose(); missionLine.material.dispose(); }
  const positions = [];
  mission.edgeIds.forEach((edgeId, i) => {
    const edge = graph.edges[edgeId];
    if (!edge) return;
    const points = mission.nodeIds[i] === edge.a ? edge.points : [...edge.points].reverse();
    points.forEach((point, j) => {
      if (i > 0 && j === 0) return;
      positions.push(new THREE.Vector3(point[0], 0.32, point[1]));
    });
  });
  const geometry = new THREE.BufferGeometry().setFromPoints(positions);
  missionLine = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color: 0xffd54a, linewidth: 3 }));
  scene.add(missionLine);
  hud.missionStatus.textContent = `Driving to ${mission.destination.name} · ${(mission.distance / 1000).toFixed(1)} km`;
}

function updateMissionProgress() {
  if (!activeMission || !graph) return;
  const destination = activeMission.destination;
  if (Math.hypot(destination.x - bus.position.x, destination.z - bus.position.z) < 45) {
    passengerState = completePassengerTrip(passengerState);
    passengerState.wallet += Math.round(250 + activeMission.distance * 0.035);
    hud.cashValue.textContent = `WALLET ₹${passengerState.wallet.toLocaleString('en-IN')}`;
    hud.passengers.textContent = `PASSENGERS 0 / 50 · TRIPS ${passengerState.completedTrips}`;
    hud.missionStatus.textContent = `MISSION COMPLETE · Arrived at ${destination.name}. Fare added to wallet.`;
    activeMission = null;
    return;
  }
  const found = nearestEdge(graph, bus.position.x, bus.position.z);
  const index = found ? activeMission.edgeIds.indexOf(found.edge.id) : -1;
  let remaining = Math.hypot(destination.x - bus.position.x, destination.z - bus.position.z);
  if (index >= 0) {
    const edge = found.edge;
    const forward = activeMission.nodeIds[index] === edge.a;
    remaining = forward ? edge.length - found.s : found.s;
    for (let i = index + 1; i < activeMission.edgeIds.length; i++) remaining += graph.edges[activeMission.edgeIds[i]].length;
  }
  hud.missionStatus.textContent = `TO ${destination.name.toUpperCase()} · ${(remaining / 1000).toFixed(1)} KM REMAINING`;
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
  mapRoot.add(trunk, foliage);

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
  mapRoot.add(pole, head);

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
  mapRoot.add(buildings);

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
  mapRoot.add(shopBox, awning);

  // Median divider blocks on divided roads.
  const dividers = instancedMesh(new THREE.BoxGeometry(0.5, 0.3, 3.4), new THREE.MeshLambertMaterial({ color: 0xc9c4b4 }), props.dividers.length);
  props.dividers.forEach((divider, i) => {
    dummy.position.set(divider.x, 0.15, divider.z);
    dummy.rotation.set(0, divider.rotation, 0);
    dummy.updateMatrix();
    dividers.setMatrixAt(i, dummy.matrix);
  });
  mapRoot.add(dividers);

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
    mapRoot.add(group);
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
    mapRoot.add(group);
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
    mapRoot.add(mesh);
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
    mapRoot.add(pole);
    const lamps = {};
    ['red', 'amber', 'green'].forEach((color, i) => {
      const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.22, 10, 8), lampMaterials.off);
      lamp.position.set(signal.x, 4.6 - i * 0.55, signal.z);
      mapRoot.add(lamp);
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
  location: document.querySelector('#location'),
  missionSelect: document.querySelector('#mission-select'),
  startMission: document.querySelector('#start-mission'),
  missionStatus: document.querySelector('#mission-status'),
  cashValue: document.querySelector('#cash-value'),
  passengers: document.querySelector('#passengers'),
  pickup: document.querySelector('#pickup'),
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

function pickupPassengers() {
  if (Math.abs(vehicle.speed) > 0.5 || passengerState.passengers >= 50) return;
  const nearest = worldPOIs.filter((poi) => poi.category === 'bus_stop').reduce((best, poi) => {
    const distance = Math.hypot(poi.x - bus.position.x, poi.z - bus.position.z);
    return distance < (best?.distance ?? Infinity) ? { poi, distance } : best;
  }, null);
  if (!nearest || nearest.distance > 14) return;
  const before = passengerState.passengers;
  passengerState = boardPassengers(passengerState, nearest.poi);
  const boarded = passengerState.passengers - before;
  hud.cashValue.textContent = `WALLET ₹${passengerState.wallet.toLocaleString('en-IN')}`;
  hud.passengers.textContent = `PASSENGERS ${passengerState.passengers} / 50`;
  hud.missionStatus.textContent = boarded
    ? `${boarded} passengers boarded at ${nearest.poi.name}. Ticket fare collected.`
    : `No seats available at ${nearest.poi.name}.`;
  hud.pickup.classList.add('hidden');
}

function refuel() {
  const station = fuelStations.reduce((best, poi) => {
    const distance = Math.hypot(poi.x - bus.position.x, poi.z - bus.position.z);
    return distance < (best?.distance ?? Infinity) ? { poi, distance } : best;
  }, null);
  if (!station || station.distance > 28 || Math.abs(vehicle.speed) > 0.5) return;
  vehicle = { ...vehicle, fuel: 100 };
  hud.refuel.classList.add('hidden');
  hud.notice.textContent = `Fuel refilled at mapped station: ${station.poi.name}`;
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
hud.pickup.addEventListener('click', pickupPassengers);
hud.reset.addEventListener('click', resetBus);
hud.startMission?.addEventListener('click', startSelectedMission);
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

// ----------------------------------------------------------------- regional map streaming
const loadedRegionData = new Map();
let regionManifest = null;
let regionCheckBusy = false;
let lastRegionCheck = 0;

function clearMapRoot() {
  for (const child of [...mapRoot.children]) {
    child.traverse((object) => {
      if (!object.isMesh && !object.isLine && !object.isSprite) return;
      object.geometry?.dispose();
      const materials = Array.isArray(object.material) ? object.material : [object.material];
      for (const material of materials) {
        if (!material || Object.values(lampMaterials).includes(material)) continue;
        material.map?.dispose();
        material.dispose();
      }
    });
    mapRoot.remove(child);
  }
  poiLabels = [];
  signalLamps.length = 0;
}

function rebuildLoadedWorld() {
  const worldData = mergeFeatureCollections([...loadedRegionData.values()]);
  clearMapRoot();
  const wasReady = mapReady;
  mapReady = false;
  const rebuilt = addRoads(worldData);
  if (!rebuilt) return false;
  mapReady = true;
  worldPOIs = getWorldPOIs(worldData);
  settlements = worldPOIs.filter((poi) => poi.category === 'settlement');
  fuelStations = worldPOIs.filter((poi) => poi.category === 'fuel');
  addWorldMarkers(worldPOIs);
  if (activeMission) hud.missionStatus.textContent = 'Map expanded. Select your mission again.';
  activeMission = null;
  if (missionLine) { scene.remove(missionLine); missionLine.geometry.dispose(); missionLine.material.dispose(); missionLine = null; }
  refreshMissionOptions();
  if (!wasReady) resetBus();
  return true;
}

async function loadRegionalMap(region) {
  if (loadedRegionData.has(region.region)) return false;
  const response = await fetch(region.file);
  if (!response.ok) throw new Error(`Map region ${region.region} returned HTTP ${response.status}`);
  const data = await response.json();
  loadedRegionData.set(region.region, data);
  if (!rebuildLoadedWorld()) {
    loadedRegionData.delete(region.region);
    throw new Error(`Map region ${region.region} contains no playable roads`);
  }
  hud.notice.textContent = `Map expanded · ${region.region.replaceAll('-', ' ')} · ${loadedRegionData.size}/5 regions loaded`;
  return true;
}

async function checkRegionalStreaming(now) {
  if (!mapReady || !regionManifest || regionCheckBusy || now - lastRegionCheck < 4500) return;
  lastRegionCheck = now;
  const coordinate = worldToGeoCoordinate(bus.position.x, bus.position.z);
  const candidates = selectRegionsToLoad(regionManifest.regions, coordinate.lat, coordinate.lon, [...loadedRegionData.keys()]);
  if (!candidates.length) return;
  regionCheckBusy = true;
  try {
    await loadRegionalMap(candidates[0]);
  } catch (error) {
    console.warn('Nearby map region could not be streamed yet.', error);
    hud.notice.textContent = 'Nearby map is temporarily unavailable. Continuing with loaded roads.';
  } finally {
    regionCheckBusy = false;
  }
}

try {
  const manifestResponse = await fetch('/data/world-manifest.json');
  if (manifestResponse.ok) regionManifest = await manifestResponse.json();
  const indoreRegion = regionManifest?.regions?.find((region) => region.region === 'indore');
  if (indoreRegion) await loadRegionalMap(indoreRegion);
  else {
    let response = await fetch('/data/indore-playable.geojson');
    if (!response.ok) response = await fetch('/data/indore-world.geojson');
    if (!response.ok) response = await fetch('/data/indore-roads.geojson');
    if (response.ok) {
      const worldData = await response.json();
      loadedRegionData.set('indore', worldData);
      rebuildLoadedWorld();
    }
  }
} catch (error) {
  console.warn('Indore OSM data is not installed yet.', error);
}
if (!mapReady) resetBus();
if (mapReady) {
  hud.notice.textContent = `OpenStreetMap loaded · ${settlements.length} named settlements · ${fuelStations.length} mapped fuel stations · regional streaming enabled`;
  setTimeout(() => { if (!regionCheckBusy) hud.notice.textContent = ''; }, 6000);
} else {
  hud.notice.textContent = 'Prototype ready. Regional OSM map data is not available yet.';
}

// ---------------------------------------------------------------- game loop
const collisionCooldown = new Map();
let last = performance.now();
let simTime = 0;
let limitTimer = 0;

function animate(now) {
  requestAnimationFrame(animate);
  checkRegionalStreaming(now);
  const dt = Math.min((now - last) / 1000, 0.05);
  last = now;
  simTime += dt;
  busMixer?.update(dt);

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
  if (graph) {
    const laneTarget = roadLanePosition(graph, bus.position.x, bus.position.z, bus.rotation.y, 2.7);
    if (laneTarget && !laneTarget.offRoad) {
      const correction = Math.min(1, dt * 5.5);
      bus.position.x += (laneTarget.x - bus.position.x) * correction;
      bus.position.z += (laneTarget.z - bus.position.z) * correction;
    }
  }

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
    const nearFuelStation = stopped && fuelStations.some((station) => Math.hypot(station.x - bus.position.x, station.z - bus.position.z) < 28);
    hud.refuel.classList.toggle('hidden', !(nearFuelStation && vehicle.fuel < 95));
    const nearestBusStop = worldPOIs.filter((poi) => poi.category === 'bus_stop').reduce((best, poi) => {
      const distance = Math.hypot(poi.x - bus.position.x, poi.z - bus.position.z);
      return distance < (best?.distance ?? Infinity) ? { poi, distance } : best;
    }, null);
    const canPickup = stopped && passengerState.passengers < 50 && nearestBusStop && nearestBusStop.distance < 14
      && !passengerState.servedStopIds.includes(nearestBusStop.poi.id);
    hud.pickup.classList.toggle('hidden', !canPickup);
    for (const item of poiLabels) {
      const distance = Math.hypot(item.poi.x - bus.position.x, item.poi.z - bus.position.z);
      item.sprite.visible = distance <= item.range;
    }
    if (Math.floor(simTime) % 3 === 0 && Math.abs((simTime % 3) - 0) < dt + 0.001) {
      const nearest = nearestSettlement(settlements, bus.position.x, bus.position.z);
      if (nearest && nearest.distance < 20000) hud.location.textContent = `NEAR ${nearest.place.name.toUpperCase()}`;
      else hud.location.textContent = 'MADHYA PRADESH · INDIA';
      if (!activeMission) refreshMissionOptions();
    }
    updateMissionProgress();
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
