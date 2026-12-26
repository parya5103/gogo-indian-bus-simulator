function validBounds(bounds) {
  return bounds && [bounds.south, bounds.west, bounds.north, bounds.east].every(Number.isFinite)
    && bounds.south >= -90 && bounds.north <= 90
    && bounds.west >= -180 && bounds.east <= 180
    && bounds.south < bounds.north && bounds.west < bounds.east;
}

function contains(bounds, latitude, longitude, margin = 0) {
  return latitude >= bounds.south - margin && latitude <= bounds.north + margin
    && longitude >= bounds.west - margin && longitude <= bounds.east + margin;
}

export function selectTilesToLoad(tiles, latitude, longitude, loaded = [], prefetchMarginDegrees = 0.015) {
  if (!Array.isArray(tiles) || !Number.isFinite(latitude) || !Number.isFinite(longitude)
    || latitude < -90 || latitude > 90 || longitude < -180 || longitude > 180
    || !Number.isFinite(prefetchMarginDegrees) || prefetchMarginDegrees < 0 || prefetchMarginDegrees > 0.1) {
    return [];
  }

  const validTiles = tiles.filter((tile) => tile && typeof tile.id === 'string' && validBounds(tile.bounds));
  const byId = new Map();
  for (const tile of validTiles) {
    if (!byId.has(tile.id)) byId.set(tile.id, tile);
  }
  const containing = [...byId.values()]
    .filter((tile) => contains(tile.bounds, latitude, longitude))
    .sort((a, b) => {
      const areaA = (a.bounds.north - a.bounds.south) * (a.bounds.east - a.bounds.west);
      const areaB = (b.bounds.north - b.bounds.south) * (b.bounds.east - b.bounds.west);
      return areaA - areaB || a.id.localeCompare(b.id);
    });
  const current = containing[0];
  if (!current) return [];

  const loadedIds = new Set(Array.isArray(loaded) ? loaded : []);
  const selected = [];
  const selectedIds = new Set();
  const add = (tile) => {
    if (!tile || loadedIds.has(tile.id) || selectedIds.has(tile.id)) return;
    selectedIds.add(tile.id);
    selected.push(tile);
  };

  add(current);
  const neighborIds = Array.isArray(current.neighbors) ? current.neighbors : [];
  for (const neighborId of neighborIds) {
    const neighbor = byId.get(neighborId);
    if (neighbor && contains(neighbor.bounds, latitude, longitude, prefetchMarginDegrees)) add(neighbor);
  }
  return selected;
}
