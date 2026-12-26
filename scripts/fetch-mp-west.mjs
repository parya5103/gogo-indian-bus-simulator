import { promisify } from 'node:util';
import { execFile } from 'node:child_process';
import { MP_WEST_CHUNKS, MP_WEST_MERGE_REGIONS } from '../src/world/regions.js';

const run = promisify(execFile);
for (const chunk of MP_WEST_CHUNKS) {
  const args = [
    'scripts/fetch-indore-osm.mjs',
    `--name=${chunk.name}`,
    `--south=${chunk.south}`,
    `--west=${chunk.west}`,
    `--north=${chunk.north}`,
    `--east=${chunk.east}`,
  ];
  console.log(`\n=== Downloading ${chunk.name} ===`);
  const { stdout, stderr } = await run(process.execPath, args, { maxBuffer: 32 * 1024 * 1024 });
  if (stdout) process.stdout.write(stdout);
  if (stderr) process.stderr.write(stderr);
}

console.log('\n=== Merging Indore + MP west chunks ===');
const regions = MP_WEST_MERGE_REGIONS.join(',');
const { stdout, stderr } = await run(process.execPath, ['scripts/merge-world-data.mjs', `--regions=${regions}`], { maxBuffer: 32 * 1024 * 1024 });
if (stdout) process.stdout.write(stdout);
if (stderr) process.stderr.write(stderr);
