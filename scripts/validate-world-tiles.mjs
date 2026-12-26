import { createHash } from 'node:crypto';
import { readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { validateTileCollection, validateTileManifest } from '../src/world/tile-manifest-validation.js';

const manifestPath = resolve('public/data/world-tiles-manifest.json');
const errors = [];
let manifest;

try {
  manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
  errors.push(...validateTileManifest(manifest));
} catch (error) {
  console.error(`Cannot read tile manifest: ${error.message}`);
  process.exit(1);
}

if (manifest && Array.isArray(manifest.tiles)) {
  for (const tile of manifest.tiles) {
    try {
      const filePath = resolve('public', tile.file.slice(1));
      const [raw, fileStats] = await Promise.all([readFile(filePath, 'utf8'), stat(filePath)]);
      if (fileStats.size !== tile.bytes) errors.push(`${tile.id}: byte-size mismatch`);
      const hash = createHash('sha256').update(raw).digest('hex');
      if (hash !== tile.sha256) errors.push(`${tile.id}: SHA-256 mismatch`);
      errors.push(...validateTileCollection(JSON.parse(raw), tile));
    } catch (error) {
      errors.push(`${tile.id || 'unknown tile'}: cannot validate file: ${error.message}`);
    }
  }
}

if (errors.length) {
  console.error(`Tile validation failed with ${errors.length} issue(s):`);
  for (const error of errors.slice(0, 100)) console.error(`- ${error}`);
  if (errors.length > 100) console.error(`...and ${errors.length - 100} more`);
  process.exitCode = 1;
} else {
  console.log(`Tile data valid: ${manifest.tiles.length} tiles, ${manifest.featureCount} unique source features.`);
}
