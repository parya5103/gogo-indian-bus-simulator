const EARTH_LIMITS = { south: -90, north: 90, west: -180, east: 180 };

function round(value) {
  return Number(value.toFixed(6));
}

function collectPositions(value, positions = []) {
  if (!Array.isArray(value) || value.length === 0) return positions;
  if (typeof value[0] === 'number') {
    positions.push(value);
    return positions;
  }
  for (const child of value) collectPositions(child, positions);
  return positions;
}

function tileId(latIndex, lonIndex) {
  return `t${latIndex}_${lonIndex}`;
}

function getIndexRange(min, max, size) {
  return {
    start: Math.floor(min / size + 1e-9),
    end: Math.ceil(max / size - 1e-9) - 1,
  };
}

export function getGeometryBounds(geometry) {
  if (!geometry || geometry.type === 'GeometryCollection') return null;
  const positions = collectPositions(geometry.coordinates);
  if (positions.length === 0) return null;
  let south = Infinity;
  let west = Infinity;
  let north = -Infinity;
  let east = -Infinity;
  for (const position of positions) {
    const [longitude, latitude] = position;
    if (!Number.isFinite(longitude) || !Number.isFinite(latitude)) continue;
    west = Math.min(west, longitude);
    east = Math.max(east, longitude);
    south = Math.min(south, latitude);
    north = Math.max(north, latitude);
  }
  if (![south, west, north, east].every(Number.isFinite)) return null;
  return { south, west, north, east };
}

export function buildTileGrid(bounds, tileSizeDegrees = 0.15) {
  if (!bounds || ![bounds.south, bounds.west, bounds.north, bounds.east].every(Number.isFinite)
    || bounds.south >= bounds.north || bounds.west >= bounds.east) {
    throw new TypeError('Valid geographic bounds are required');
  }
  if (!Number.isFinite(tileSizeDegrees) || tileSizeDegrees <= 0 || tileSizeDegrees > 1) {
    throw new RangeError('tileSizeDegrees must be greater than 0 and at most 1');
  }

  const latRange = getIndexRange(bounds.south, bounds.north, tileSizeDegrees);
  const lonRange = getIndexRange(bounds.west, bounds.east, tileSizeDegrees);
  const tiles = [];
  const ids = new Set();

  for (let latIndex = latRange.start; latIndex <= latRange.end; latIndex += 1) {
    for (let lonIndex = lonRange.start; lonIndex <= lonRange.end; lonIndex += 1) {
      const south = latIndex * tileSizeDegrees;
      const west = lonIndex * tileSizeDegrees;
      const id = tileId(latIndex, lonIndex);
      ids.add(id);
      tiles.push({
        id,
        latIndex,
        lonIndex,
        bounds: {
          south: round(Math.max(EARTH_LIMITS.south, south)),
          west: round(Math.max(EARTH_LIMITS.west, west)),
          north: round(Math.min(EARTH_LIMITS.north, south + tileSizeDegrees)),
          east: round(Math.min(EARTH_LIMITS.east, west + tileSizeDegrees)),
        },
      });
    }
  }

  for (const tile of tiles) {
    tile.neighbors = [];
    for (let dLat = -1; dLat <= 1; dLat += 1) {
      for (let dLon = -1; dLon <= 1; dLon += 1) {
        if (dLat === 0 && dLon === 0) continue;
        const neighbor = tileId(tile.latIndex + dLat, tile.lonIndex + dLon);
        if (ids.has(neighbor)) tile.neighbors.push(neighbor);
      }
    }
  }
  return tiles;
}

export function indexFeaturesIntoTiles(features, tiles, haloDegrees = 0) {
  if (!Array.isArray(features) || !Array.isArray(tiles)) {
    throw new TypeError('features and tiles must be arrays');
  }
  if (!Number.isFinite(haloDegrees) || haloDegrees < 0 || haloDegrees > 0.05) {
    throw new RangeError('haloDegrees must be between 0 and 0.05');
  }

  const tileLookup = new Map(tiles.map((tile) => [tile.id, { ...tile, features: [], _seen: new Set() }]));
  const tileSize = tiles.length > 0
    ? round(tiles[0].bounds.north - tiles[0].bounds.south)
    : 0;
  if (tiles.length > 0 && tileSize <= 0) throw new Error('Tile bounds are invalid');

  for (const feature of features) {
    const bounds = getGeometryBounds(feature?.geometry);
    if (!bounds) continue;
    const latRange = getIndexRange(Math.max(-90, bounds.south - haloDegrees), Math.min(90, bounds.north + haloDegrees), tileSize);
    const lonRange = getIndexRange(Math.max(-180, bounds.west - haloDegrees), Math.min(180, bounds.east + haloDegrees), tileSize);
    const identity = feature.id ?? feature.properties?.['@id']
      ?? JSON.stringify([feature.geometry, feature.properties]);

    for (let latIndex = latRange.start; latIndex <= latRange.end; latIndex += 1) {
      for (let lonIndex = lonRange.start; lonIndex <= lonRange.end; lonIndex += 1) {
        const tile = tileLookup.get(tileId(latIndex, lonIndex));
        if (!tile) continue;
        if (tile._seen.has(identity)) continue;
        tile._seen.add(identity);
        tile.features.push(feature);
      }
    }
  }

  return [...tileLookup.values()].map(({ _seen, ...tile }) => tile);
}
