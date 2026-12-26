import { mkdir, writeFile } from 'node:fs/promises';
import osmtogeojson from 'osmtogeojson';

const bbox = '(22.66,75.78,22.80,75.94)';
const query = `[out:json][timeout:90];(way["highway"]${bbox};);out body;>;out skel qt;`;
const endpoint = 'https://overpass-api.de/api/interpreter';

console.log('Downloading OpenStreetMap road geometry for Indore…');
const response = await fetch(endpoint, {
  method: 'POST',
  headers: { 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8' },
  body: new URLSearchParams({ data: query }),
  signal: AbortSignal.timeout(120000)
});
if (!response.ok) throw new Error(`Overpass returned HTTP ${response.status}. Retry later or use a Geofabrik extract.`);
const osm = await response.json();
const geojson = osmtogeojson(osm);
await mkdir('public/data', { recursive: true });
await writeFile('public/data/indore-roads.geojson', JSON.stringify(geojson));
console.log(`Saved ${geojson.features.length} OSM road features to public/data/indore-roads.geojson`);
console.log('Data © OpenStreetMap contributors — ODbL 1.0');
