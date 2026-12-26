const ORIGIN = { lat: 22.7196, lon: 75.8577 };
const METERS_PER_DEGREE = 111320;

export function projectOsmCoordinate([lon, lat]) {
  const x = (lon - ORIGIN.lon) * METERS_PER_DEGREE * Math.cos(ORIGIN.lat * Math.PI / 180);
  const z = -(lat - ORIGIN.lat) * METERS_PER_DEGREE;
  return [x, z];
}

export function getRoadLines(geojson) {
  if (!geojson || !Array.isArray(geojson.features)) return [];
  return geojson.features.flatMap((feature) => {
    const geometry = feature.geometry;
    if (!geometry) return [];
    if (geometry.type === 'LineString') return [geometry.coordinates.map(projectOsmCoordinate)];
    if (geometry.type === 'MultiLineString') return geometry.coordinates.map((line) => line.map(projectOsmCoordinate));
    return [];
  }).filter((line) => line.length > 1);
}
