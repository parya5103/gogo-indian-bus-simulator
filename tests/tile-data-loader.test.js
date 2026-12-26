import test from 'node:test';
import assert from 'node:assert/strict';
import { loadWorldTile } from '../src/world/tile-data-loader.js';

const payload = JSON.stringify({
  type: 'FeatureCollection',
  features: [{ type: 'Feature', id: 'way/1', properties: { highway: 'primary' }, geometry: { type: 'LineString', coordinates: [[75.8, 22.7], [75.9, 22.8]] } }],
});
const bytes = new TextEncoder().encode(payload);
const tile = { id: 't302_1011', file: '/data/tiles/t302_1011.geojson', bytes: bytes.byteLength, sha256: 'a'.repeat(64), featureCount: 1 };

function response(body = bytes, ok = true) {
  return { ok, status: ok ? 200 : 404, arrayBuffer: async () => body.buffer.slice(body.byteOffset, body.byteOffset + body.byteLength) };
}

test('fetches and returns a verified GeoJSON tile', async () => {
  const loaded = await loadWorldTile(tile, {
    fetchImpl: async (url) => {
      assert.equal(url, '/data/tiles/t302_1011.geojson');
      return response();
    },
    digest: async () => tile.sha256,
  });
  assert.equal(loaded.id, tile.id);
  assert.equal(loaded.collection.features[0].id, 'way/1');
  assert.equal(loaded.bytes, bytes.byteLength);
});

test('rejects a tile whose downloaded byte count differs from the manifest', async () => {
  await assert.rejects(
    loadWorldTile(tile, { fetchImpl: async () => response(new TextEncoder().encode('{}')), digest: async () => tile.sha256 }),
    /byte-size mismatch/,
  );
});

test('rejects a tile whose SHA-256 differs from the manifest', async () => {
  await assert.rejects(
    loadWorldTile(tile, { fetchImpl: async () => response(), digest: async () => 'b'.repeat(64) }),
    /SHA-256 mismatch/,
  );
});

test('rejects HTTP errors and malformed GeoJSON', async () => {
  await assert.rejects(loadWorldTile(tile, { fetchImpl: async () => response(bytes, false) }), /HTTP 404/);
  const malformed = new TextEncoder().encode(JSON.stringify({ type: 'FeatureCollection', features: [{}] }));
  await assert.rejects(
    loadWorldTile({ ...tile, bytes: malformed.byteLength }, { fetchImpl: async () => response(malformed), digest: async () => tile.sha256 }),
    /invalid/,
  );
});

test('rejects unsafe tile paths before making a request', async () => {
  let requested = false;
  await assert.rejects(
    loadWorldTile({ ...tile, file: '/data/tiles/../private.geojson' }, {
      fetchImpl: async () => { requested = true; return response(); },
      digest: async () => tile.sha256,
    }),
    /unsafe tile file path/,
  );
  assert.equal(requested, false);
});
