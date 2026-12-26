import { readFile, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';

const raw = process.argv.find((arg) => arg.startsWith('--regions='));
const regions = (raw?.slice('--regions='.length) || 'indore').split(',').map((name) => name.trim()).filter(Boolean);
if (!regions.length) throw new Error('Pass --regions=indore,route-bhopal,bhopal');
const features = new Map();
for (const region of regions) {
  const path = `public/data/${region}-world.geojson`;
  const data = JSON.parse(await readFile(path, 'utf8'));
  for (const feature of data.features || []) {
    const identity = feature.id || feature.properties?.['@id'] || createHash('sha1').update(JSON.stringify(feature)).digest('hex');
    if (!features.has(identity)) features.set(identity, feature);
  }
  console.log(`Loaded ${data.features?.length || 0} features from ${region}`);
}
const collection = { type: 'FeatureCollection', features: [...features.values()] };
await writeFile('public/data/world.geojson', JSON.stringify(collection));
await writeFile('public/data/world-manifest.json', JSON.stringify({
  regions,
  generatedAt: new Date().toISOString(),
  featureCount: collection.features.length,
  source: 'OpenStreetMap contributors',
  license: 'ODbL-1.0',
  attribution: '© OpenStreetMap contributors — https://www.openstreetmap.org/copyright',
}, null, 2));
console.log(`Merged ${collection.features.length} unique OSM features into public/data/world.geojson`);
