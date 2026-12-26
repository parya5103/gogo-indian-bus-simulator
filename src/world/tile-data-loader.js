import { validateTileCollection } from './tile-manifest-validation.js';

function isSafeTile(tile) {
  return tile && typeof tile.id === 'string'
    && /^t-?\d+_-?\d+$/.test(tile.id)
    && tile.file === `/data/tiles/${tile.id}.geojson`
    && Number.isSafeInteger(tile.bytes) && tile.bytes > 0
    && Number.isInteger(tile.featureCount) && tile.featureCount >= 0
    && typeof tile.sha256 === 'string' && /^[a-f0-9]{64}$/i.test(tile.sha256);
}

async function sha256Hex(buffer) {
  if (!globalThis.crypto?.subtle) throw new Error('Web Crypto SHA-256 is unavailable in this browser');
  const digest = await globalThis.crypto.subtle.digest('SHA-256', buffer);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}

export async function loadWorldTile(tile, {
  baseUrl = '',
  fetchImpl = globalThis.fetch,
  digest = sha256Hex,
  signal,
} = {}) {
  if (!isSafeTile(tile)) throw new TypeError('unsafe tile file path or invalid tile metadata');
  if (typeof fetchImpl !== 'function') throw new TypeError('fetch implementation is required');

  const url = baseUrl ? new URL(tile.file, baseUrl).toString() : tile.file;
  const response = await fetchImpl(url, { signal });
  if (!response?.ok) throw new Error(`Tile ${tile.id} returned HTTP ${response?.status ?? 'unknown'}`);

  const buffer = await response.arrayBuffer();
  if (buffer.byteLength !== tile.bytes) {
    throw new Error(`Tile ${tile.id} byte-size mismatch (manifest ${tile.bytes}, received ${buffer.byteLength})`);
  }

  const hash = await digest(buffer);
  if (String(hash).toLowerCase() !== tile.sha256.toLowerCase()) {
    throw new Error(`Tile ${tile.id} SHA-256 mismatch`);
  }

  let collection;
  try {
    collection = JSON.parse(new TextDecoder().decode(buffer));
  } catch {
    throw new Error(`Tile ${tile.id} contains invalid JSON`);
  }
  const errors = validateTileCollection(collection, tile);
  if (errors.length) throw new Error(errors.join('; '));

  return { id: tile.id, collection, bytes: buffer.byteLength, sha256: hash };
}
