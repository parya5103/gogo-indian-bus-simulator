const GEOMETRY_TYPES = new Set([
  'Point', 'MultiPoint', 'LineString', 'MultiLineString', 'Polygon', 'MultiPolygon',
]);

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function collectPositions(value, positions = []) {
  if (!Array.isArray(value) || value.length === 0) return positions;
  if (isFiniteNumber(value[0])) {
    positions.push(value);
    return positions;
  }
  for (const child of value) collectPositions(child, positions);
  return positions;
}

function validBounds(bounds) {
  return bounds && isFiniteNumber(bounds.south) && isFiniteNumber(bounds.west)
    && isFiniteNumber(bounds.north) && isFiniteNumber(bounds.east)
    && bounds.south >= -90 && bounds.north <= 90
    && bounds.west >= -180 && bounds.east <= 180
    && bounds.south < bounds.north && bounds.west < bounds.east;
}

export function validateWorldManifest(manifest) {
  const errors = [];
  if (!manifest || typeof manifest !== 'object' || !Array.isArray(manifest.regions) || manifest.regions.length === 0) {
    return ['manifest must contain a non-empty regions array'];
  }

  const regionIds = new Set();
  const files = new Set();
  let totalFeatures = 0;

  for (const [index, region] of manifest.regions.entries()) {
    const label = region?.region || `regions[${index}]`;
    if (!region || typeof region !== 'object') {
      errors.push(`${label}: region entry must be an object`);
      continue;
    }
    if (typeof region.region !== 'string' || !region.region.trim()) {
      errors.push(`${label}: region name is required`);
    } else if (regionIds.has(region.region)) {
      errors.push(`${label}: duplicate region ${region.region}`);
    } else {
      regionIds.add(region.region);
    }
    if (typeof region.file !== 'string' || !/^\/data\/[a-z0-9][a-z0-9._/-]*\.geojson$/i.test(region.file)
      || region.file.includes('..') || region.file.includes('\\')) {
      errors.push(`${label}: unsafe data file path`);
    } else if (files.has(region.file)) {
      errors.push(`${label}: duplicate data file ${region.file}`);
    } else {
      files.add(region.file);
    }
    if (!validBounds(region.bounds)) errors.push(`${label}: invalid bounds`);
    if (!Number.isSafeInteger(region.featureCount) || region.featureCount < 0) {
      errors.push(`${label}: featureCount must be a non-negative integer`);
    } else {
      totalFeatures += region.featureCount;
    }
    if (!Number.isSafeInteger(region.bytes) || region.bytes <= 0) {
      errors.push(`${label}: bytes must be a positive integer`);
    }
  }

  if (!Number.isSafeInteger(manifest.featureCount) || manifest.featureCount !== totalFeatures) {
    errors.push('featureCount total does not match regional feature counts');
  }
  if (manifest.license !== 'ODbL-1.0') errors.push('map license must identify ODbL-1.0');
  if (typeof manifest.source !== 'string' || !manifest.source.includes('OpenStreetMap')) {
    errors.push('OpenStreetMap source attribution is required');
  }
  if (typeof manifest.attribution !== 'string' || !manifest.attribution.includes('OpenStreetMap contributors')) {
    errors.push('OpenStreetMap attribution text is required');
  }
  return errors;
}

export function validateFeatureCollection(collection, regionName = 'unknown') {
  const errors = [];
  if (!collection || collection.type !== 'FeatureCollection' || !Array.isArray(collection.features)) {
    return [`${regionName}: data must be a GeoJSON FeatureCollection`];
  }

  const identities = new Set();
  collection.features.forEach((feature, index) => {
    const label = `${regionName} feature[${index}]`;
    if (!feature || feature.type !== 'Feature') {
      errors.push(`${label}: invalid Feature object`);
      return;
    }
    if (!feature.properties || typeof feature.properties !== 'object' || Array.isArray(feature.properties)) {
      errors.push(`${label}: properties must be an object`);
    }
    if (!feature.geometry || !GEOMETRY_TYPES.has(feature.geometry.type)) {
      errors.push(`${label}: unsupported geometry`);
      return;
    }
    const identity = feature.id ?? feature.properties?.['@id']
      ?? JSON.stringify([feature.geometry, feature.properties]);
    if (identities.has(identity)) errors.push(`${label}: duplicate feature identity ${identity}`);
    identities.add(identity);

    const positions = collectPositions(feature.geometry.coordinates);
    if (positions.length === 0) {
      errors.push(`${label}: geometry has no coordinates`);
      return;
    }
    for (const position of positions) {
      if (position.length < 2 || !isFiniteNumber(position[0]) || !isFiniteNumber(position[1])) {
        errors.push(`${label}: coordinate pair must contain finite longitude and latitude`);
        continue;
      }
      if (position[0] < -180 || position[0] > 180) errors.push(`${label}: longitude outside [-180, 180]`);
      if (position[1] < -90 || position[1] > 90) errors.push(`${label}: latitude outside [-90, 90]`);
    }
    if (feature.geometry.type === 'Point' && positions.length !== 1) {
      errors.push(`${label}: Point must contain exactly one coordinate`);
    }
    if (feature.geometry.type === 'LineString' && positions.length < 2) {
      errors.push(`${label}: LineString must contain at least two coordinates`);
    }
  });
  return errors;
}
