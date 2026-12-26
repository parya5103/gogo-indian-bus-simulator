import { readFile, stat } from 'node:fs/promises';
import { resolve } from 'node:path';
import { validateFeatureCollection, validateWorldManifest } from '../src/world/world-data-validation.js';

const manifestPath = resolve('public/data/world-manifest.json');
const manifest = JSON.parse(await readFile(manifestPath, 'utf8'));
const errors = validateWorldManifest(manifest);

for (const region of manifest.regions || []) {
  if (typeof region.file !== 'string' || !region.file.startsWith('/data/')) continue;
  const filePath = resolve('public', region.file.slice(1));
  try {
    const [raw, fileStats] = await Promise.all([
      readFile(filePath, 'utf8'),
      stat(filePath),
    ]);
    if (fileStats.size !== region.bytes) {
      errors.push(`${region.region}: manifest bytes ${region.bytes} do not match actual bytes ${fileStats.size}`);
    }
    const collection = JSON.parse(raw);
    if (collection.features?.length !== region.featureCount) {
      errors.push(`${region.region}: manifest featureCount ${region.featureCount} does not match actual features ${collection.features?.length ?? 'missing'}`);
    }
    errors.push(...validateFeatureCollection(collection, region.region));
  } catch (error) {
    errors.push(`${region.region}: cannot read or parse ${region.file}: ${error.message}`);
  }
}

if (errors.length) {
  console.error(`World data validation failed with ${errors.length} issue(s):`);
  for (const error of errors.slice(0, 100)) console.error(`- ${error}`);
  if (errors.length > 100) console.error(`...and ${errors.length - 100} more`);
  process.exitCode = 1;
} else {
  console.log(`World data valid: ${manifest.regions.length} regions, ${manifest.featureCount} features.`);
}
