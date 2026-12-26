import { mkdir, readFile, stat, writeFile } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { resolve } from 'node:path';
import { buildTileGrid, indexFeaturesIntoTiles } from '../src/world/world-tiling.js';
import { validateTileManifest } from '../src/world/tile-manifest-validation.js';

const manifestPath = resolve('public/data/world-manifest.json');
const sourceManifest = JSON.parse(await readFile(manifestPath, 'utf8'));
const tileSizeDegrees = Number(process.env.WORLD_TILE_SIZE_DEGREES || 0.15);
const haloDegrees = Number(process.env.WORLD_TILE_HALO_DEGREES || 0.005);
const allFeatures = [];
const seen = new Set();
const worldBounds = { south: 90, west: 180, north: -90, east: -180 };

for (const region of sourceManifest.regions) {
  const filePath = resolve('public', region.file.slice(1));
  const collection = JSON.parse(await readFile(filePath, 'utf8'));
  for (const feature of collection.features || []) {
    const identity = feature.id ?? feature.properties?.['@id']
      ?? JSON.stringify([feature.geometry, feature.properties]);
    if (seen.has(identity)) continue;
    seen.add(identity);
    allFeatures.push(feature);
  }
  worldBounds.south = Math.min(worldBounds.south, region.bounds.south);
  worldBounds.west = Math.min(worldBounds.west, region.bounds.west);
  worldBounds.north = Math.max(worldBounds.north, region.bounds.north);
  worldBounds.east = Math.max(worldBounds.east, region.bounds.east);
  console.log(`Read ${region.region}: ${collection.features?.length || 0} features`);
}

const tiles = buildTileGrid(worldBounds, tileSizeDegrees);
const indexed = indexFeaturesIntoTiles(allFeatures, tiles, haloDegrees);
const outputDirectory = resolve('public/data/tiles');
await mkdir(outputDirectory, { recursive: true });
const tileEntries = [];

for (const tile of indexed) {
  if (tile.features.length === 0) continue;
  const filename = `${tile.id}.geojson`;
  const outputPath = resolve(outputDirectory, filename);
  const collection = { type: 'FeatureCollection', features: tile.features };
  const serialized = JSON.stringify(collection);
  await writeFile(outputPath, serialized);
  const bytes = (await stat(outputPath)).size;
  const sha256 = createHash('sha256').update(serialized).digest('hex');
  tileEntries.push({
    id: tile.id,
    file: `/data/tiles/${filename}`,
    bounds: tile.bounds,
    neighbors: tile.neighbors,
    featureCount: tile.features.length,
    bytes,
    sha256,
  });
  console.log(`${tile.id}: ${tile.features.length} features, ${bytes} bytes`);
}

const populatedTileIds = new Set(tileEntries.map((tile) => tile.id));
for (const tileEntry of tileEntries) {
  tileEntry.neighbors = tileEntry.neighbors.filter((neighborId) => populatedTileIds.has(neighborId));
}

const outputManifest = {
  schemaVersion: 1,
  generatedAt: new Date().toISOString(),
  tileSizeDegrees,
  haloDegrees,
  source: sourceManifest.source,
  license: sourceManifest.license,
  attribution: sourceManifest.attribution,
  sourceGeneratedAt: sourceManifest.generatedAt,
  featureCount: allFeatures.length,
  tiles: tileEntries,
};
const validationErrors = validateTileManifest(outputManifest);
if (validationErrors.length) {
  throw new Error(`Generated tile manifest is invalid:\n${validationErrors.join('\\n')}`);
}
await writeFile(resolve('public/data/world-tiles-manifest.json'), JSON.stringify(outputManifest, null, 2));
console.log(`Built ${tileEntries.length} world tiles from ${allFeatures.length} unique features.`);
