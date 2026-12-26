import { mkdir, writeFile } from 'node:fs/promises';
import osmtogeojson from 'osmtogeojson';

// Default playable region covers Indore and nearby mapped settlements. Use a
// smaller bbox when Overpass is busy; the same script can fetch additional map chunks.
const defaults = { south: 22.40, west: 75.40, north: 23.35, east: 76.25, name: 'indore' };
const args = Object.fromEntries(process.argv.slice(2).map((arg) => {
  const [key, ...value] = arg.replace(/^--/, '').split('=');
  return [key, value.join('=')];
}));
const bounds = {
  south: Number(args.south ?? defaults.south),
  west: Number(args.west ?? defaults.west),
  north: Number(args.north ?? defaults.north),
  east: Number(args.east ?? defaults.east),
};
const region = String(args.name || defaults.name).toLowerCase().replace(/[^a-z0-9-]/g, '-');
if (![bounds.south, bounds.west, bounds.north, bounds.east].every(Number.isFinite)
  || bounds.south >= bounds.north || bounds.west >= bounds.east) {
  throw new Error('Invalid bounds. Pass --south= --west= --north= --east= with south< north and west< east.');
}
if (bounds.north - bounds.south > 1.2 || bounds.east - bounds.west > 1.2) {
  throw new Error('Keep each Overpass chunk at or below 1.2 degrees. Fetch large areas as multiple chunks.');
}

const bbox = `(${bounds.south},${bounds.west},${bounds.north},${bounds.east})`;
const classes = [
  'motorway', 'trunk', 'primary', 'secondary', 'tertiary',
  'unclassified', 'residential', 'living_street', 'service',
  'motorway_link', 'trunk_link', 'primary_link', 'secondary_link',
].join('|');
const query = `[out:json][timeout:180];
(
  way["highway"~"^(${classes})$"]${bbox};
  nwr["amenity"~"^(fuel|restaurant|fast_food|cafe|bus_station)$"]${bbox};
  nwr["place"~"^(city|town|village|hamlet|suburb)$"]${bbox};
  node["highway"="bus_stop"]${bbox};
  way["public_transport"="platform"]${bbox};
);
out body;
>;
out skel qt;`;
const endpoints = [
  'https://overpass-api.de/api/interpreter',
  'https://overpass.kumi.systems/api/interpreter',
  'https://overpass.nchc.org.tw/api/interpreter',
];

async function download() {
  let lastError;
  for (const endpoint of endpoints) {
    try {
      console.log(`Fetching ${region} OSM world chunk from ${endpoint}…`);
      const response = await fetch(endpoint, {
        method: 'POST',
        headers: { 'content-type': 'application/x-www-form-urlencoded;charset=UTF-8', 'user-agent': 'GogoIndianBusSimulator/0.2 (open-data game map)' },
        body: new URLSearchParams({ data: query }),
        signal: AbortSignal.timeout(210000),
      });
      if (!response.ok) throw new Error(`HTTP ${response.status}`);
      return await response.json();
    } catch (error) {
      lastError = error;
      console.warn(`Mirror unavailable: ${error.message}`);
    }
  }
  throw new Error(`All Overpass mirrors failed. Retry later or fetch a smaller chunk. Last error: ${lastError?.message}`);
}

const osm = await download();
const geojson = osmtogeojson(osm);
const directory = 'public/data';
await mkdir(directory, { recursive: true });
const dataPath = `${directory}/${region}-world.geojson`;
const manifestPath = `${directory}/${region}-manifest.json`;
await writeFile(dataPath, JSON.stringify(geojson));
await writeFile(manifestPath, JSON.stringify({
  region,
  bounds,
  generatedAt: new Date().toISOString(),
  featureCount: geojson.features.length,
  source: 'OpenStreetMap contributors',
  license: 'ODbL-1.0',
  attribution: '© OpenStreetMap contributors — https://www.openstreetmap.org/copyright',
}, null, 2));
const counts = geojson.features.reduce((result, feature) => {
  const p = feature.properties || {};
  if (p.highway) result.roads++;
  if (p.place) result.settlements++;
  if (p.amenity === 'fuel') result.fuelStations++;
  if (p.amenity && ['restaurant', 'fast_food', 'cafe'].includes(p.amenity)) result.foodStops++;
  return result;
}, { roads: 0, settlements: 0, fuelStations: 0, foodStops: 0 });
console.log(`Saved ${geojson.features.length} features to ${dataPath}`);
console.log('Mapped feature counts:', counts);
console.log('© OpenStreetMap contributors, ODbL 1.0 — https://www.openstreetmap.org/copyright');
