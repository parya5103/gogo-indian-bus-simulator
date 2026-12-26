import { readFile, writeFile, stat } from 'node:fs/promises';
import { MP_WEST_MERGE_REGIONS } from '../src/world/regions.js';
import { compactOsmCollection } from '../src/world/map-data.js';

const manifests = [];
let totalFeatures = 0;
for (const region of MP_WEST_MERGE_REGIONS) {
  const sourcePath = `public/data/${region}-world.geojson`;
  const source = JSON.parse(await readFile(sourcePath, 'utf8'));
  const compact = compactOsmCollection(source);
  const outputPath = `public/data/${region}-playable.geojson`;
  await writeFile(outputPath, JSON.stringify(compact));
  const bytes = (await stat(outputPath)).size;
  const sourceManifest = JSON.parse(await readFile(`public/data/${region}-manifest.json`, 'utf8'));
  manifests.push({
    region,
    file: `/data/${region}-playable.geojson`,
    bounds: sourceManifest.bounds,
    featureCount: compact.features.length,
    bytes,
  });
  totalFeatures += compact.features.length;
  console.log(`${region}: ${compact.features.length} playable features, ${bytes} bytes`);
}
await writeFile('public/data/world-manifest.json', JSON.stringify({
  regions: manifests,
  generatedAt: new Date().toISOString(),
  featureCount: totalFeatures,
  source: 'OpenStreetMap contributors',
  license: 'ODbL-1.0',
  attribution: '© OpenStreetMap contributors — https://www.openstreetmap.org/copyright',
  loading: 'Regional files are loaded independently; do not fetch a monolithic world GeoJSON.',
}, null, 2));
console.log(`Wrote regional playable manifest with ${totalFeatures} compact features.`);
