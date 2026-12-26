import { mkdir, writeFile } from 'node:fs/promises';
import osmtogeojson from 'osmtogeojson';

const bbox = '(22.66,75.78,22.80,75.94)';
// Drivable road classes only, matching ROAD_CLASSES in src/world/osm-roads.js.
const classes = [
  'motorway', 'trunk', 'primary', 'secondary', 'tertiary',
  'unclassified', 'residential', 'living_street', 'service',
  'motorway_link', 'trunk_link', 'primary_link', 'secondary_link',
].join('|');
const query = `[out:json][timeout:90];(way["highway"~"^(${classes})$"]${bbox};);out body;>;out skel qt;`;
const endpoints = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
];

async function download() {
  for (const endpoint of endpoints) {
    try {
      console.log(`Downloading OpenStreetMap road geometry for Indore from ${endpoint}…`);
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8' },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(120000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      console.warn(`Overpass endpoint failed (${error.message}). Trying the next mirror…`);
    }
  }
  throw new Error('All Overpass endpoints failed. Retry later or use a regional extract from Geofabrik.');
}

const osm = await download();
const geojson = osmtogeojson(osm);
await mkdir('public/data', { recursive: true });
await writeFile('public/data/indore-roads.geojson', JSON.stringify(geojson));
console.log(`Saved ${geojson.features.length} OSM road features to public/data/indore-roads.geojson`);
console.log('Road geometry © OpenStreetMap contributors, ODbL 1.0 — https://www.openstreetmap.org/copyright');
