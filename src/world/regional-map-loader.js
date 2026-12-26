const ORIGIN = { lat: 22.7196, lon: 75.8577 };
const METERS_PER_DEGREE = 111320;

export function worldToGeoCoordinate(x, z, origin = ORIGIN) {
  return {
    lat: origin.lat - z / METERS_PER_DEGREE,
    lon: origin.lon + x / (METERS_PER_DEGREE * Math.cos(origin.lat * Math.PI / 180)),
  };
}

export function selectRegionsToLoad(regions, latitude, longitude, loaded = [], marginDegrees = 0.08) {
  const loadedSet = new Set(loaded);
  const loadedRegions = (regions || []).filter((region) => loadedSet.has(region.region));
  if (loadedRegions.some((region) => latitude >= region.bounds.south && latitude <= region.bounds.north
    && longitude >= region.bounds.west && longitude <= region.bounds.east)) return [];
  return (regions || [])
    .filter((region) => !loadedSet.has(region.region)
      && latitude >= region.bounds.south - marginDegrees
      && latitude <= region.bounds.north + marginDegrees
      && longitude >= region.bounds.west - marginDegrees
      && longitude <= region.bounds.east + marginDegrees)
    .sort((a, b) => {
      const distance = (region) => {
        const lat = Math.max(region.bounds.south, Math.min(latitude, region.bounds.north));
        const lon = Math.max(region.bounds.west, Math.min(longitude, region.bounds.east));
        return (lat - latitude) ** 2 + (lon - longitude) ** 2;
      };
      return distance(a) - distance(b);
    });
}

export function mergeFeatureCollections(collections) {
  const features = [];
  const seen = new Set();
  for (const collection of collections) {
    for (const feature of collection?.features || []) {
      const id = feature.id ?? JSON.stringify([feature.geometry, feature.properties]);
      if (seen.has(id)) continue;
      seen.add(id);
      features.push(feature);
    }
  }
  return { type: 'FeatureCollection', features };
}
