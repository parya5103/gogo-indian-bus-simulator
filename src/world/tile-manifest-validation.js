const isFiniteNumber = (value) => typeof value === 'number' && Number.isFinite(value);
const isNonNegativeInteger = (value) => Number.isInteger(value) && value >= 0;

export function validateTileManifest(manifest) {
  const errors = [];
  if (!manifest || typeof manifest !== 'object' || Array.isArray(manifest)) {
    return ['tile manifest must be an object'];
  }
  if (manifest.schemaVersion !== 1) errors.push('schemaVersion must be 1');
  if (!isFiniteNumber(manifest.tileSizeDegrees) || manifest.tileSizeDegrees <= 0 || manifest.tileSizeDegrees > 1) {
    errors.push('tileSizeDegrees must be greater than 0 and at most 1');
  }
  if (!isFiniteNumber(manifest.haloDegrees) || manifest.haloDegrees < 0 || manifest.haloDegrees > 0.05) {
    errors.push('haloDegrees must be between 0 and 0.05');
  }
  if (typeof manifest.source !== 'string' || !manifest.source.trim()) errors.push('source is required');
  if (typeof manifest.license !== 'string' || !manifest.license.trim()) errors.push('license is required');
  if (typeof manifest.attribution !== 'string' || !manifest.attribution.trim()) errors.push('attribution is required');
  if (!isNonNegativeInteger(manifest.featureCount)) errors.push('featureCount must be a non-negative integer');
  if (!Array.isArray(manifest.tiles) || manifest.tiles.length === 0) {
    errors.push('tiles must be a non-empty array');
    return errors;
  }

  const ids = new Set();
  const files = new Set();
  for (const tile of manifest.tiles) {
    if (!tile || typeof tile !== 'object') {
      errors.push('tile entry must be an object');
      continue;
    }
    if (typeof tile.id !== 'string' || !/^t-?\d+_-?\d+$/.test(tile.id)) {
      errors.push('tile ID has an invalid format');
    } else if (ids.has(tile.id)) {
      errors.push(`duplicate tile ID: ${tile.id}`);
    } else {
      ids.add(tile.id);
    }
    const expectedPath = typeof tile.id === 'string' ? `/data/tiles/${tile.id}.geojson` : '';
    if (tile.file !== expectedPath || tile.file.includes('..') || tile.file.includes('\\')) {
      errors.push(`${tile.id || 'unknown tile'}: unsafe file path`);
    } else if (files.has(tile.file)) {
      errors.push(`${tile.id}: duplicate tile file path`);
    } else {
      files.add(tile.file);
    }
    const bounds = tile.bounds;
    if (!bounds || ![bounds.south, bounds.west, bounds.north, bounds.east].every(isFiniteNumber)
      || bounds.south < -90 || bounds.north > 90 || bounds.west < -180 || bounds.east > 180
      || bounds.south >= bounds.north || bounds.west >= bounds.east) {
      errors.push(`${tile.id || 'unknown tile'}: invalid geographic bounds`);
    }
    if (!isNonNegativeInteger(tile.featureCount)) {
      errors.push(`${tile.id || 'unknown tile'}: featureCount must be a non-negative integer`);
    }
    if (!isNonNegativeInteger(tile.bytes) || tile.bytes === 0) {
      errors.push(`${tile.id || 'unknown tile'}: bytes must be a positive integer`);
    }
    if (typeof tile.sha256 !== 'string' || !/^[a-f0-9]{64}$/i.test(tile.sha256)) {
      errors.push(`${tile.id || 'unknown tile'}: SHA-256 must be 64 hexadecimal characters`);
    }
    if (!Array.isArray(tile.neighbors) || tile.neighbors.some((id) => typeof id !== 'string')) {
      errors.push(`${tile.id || 'unknown tile'}: neighbors must be an array of tile IDs`);
    }
  }

  for (const tile of manifest.tiles) {
    if (!Array.isArray(tile?.neighbors)) continue;
    for (const neighborId of tile.neighbors) {
      if (!ids.has(neighborId)) errors.push(`${tile.id}: unknown neighbor ${neighborId}`);
    }
  }
  return errors;
}

export function validateTileCollection(collection, tile) {
  const errors = [];
  if (!collection || collection.type !== 'FeatureCollection' || !Array.isArray(collection.features)) {
    return ['tile file must be a GeoJSON FeatureCollection'];
  }
  if (collection.features.length !== tile.featureCount) {
    errors.push(`${tile.id}: featureCount mismatch (manifest ${tile.featureCount}, file ${collection.features.length})`);
  }
  for (let index = 0; index < collection.features.length; index += 1) {
    const feature = collection.features[index];
    if (!feature || feature.type !== 'Feature' || !feature.geometry || typeof feature.geometry.type !== 'string') {
      errors.push(`${tile.id}: feature[${index}] is invalid`);
    }
  }
  return errors;
}
