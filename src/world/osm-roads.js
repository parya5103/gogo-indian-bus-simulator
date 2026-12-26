const ORIGIN = { lat: 22.7196, lon: 75.8577 };
const METERS_PER_DEGREE = 111320;

export function projectOsmCoordinate([lon, lat]) {
  const x = (lon - ORIGIN.lon) * METERS_PER_DEGREE * Math.cos(ORIGIN.lat * Math.PI / 180);
  const z = -(lat - ORIGIN.lat) * METERS_PER_DEGREE;
  return [x, z];
}

// Lane-width based road widths (meters) and default speed limits (km/h) per OSM highway class.
export const ROAD_CLASSES = {
  motorway: { width: 22, speedLimit: 100 },
  motorway_link: { width: 12, speedLimit: 60 },
  trunk: { width: 18, speedLimit: 80 },
  trunk_link: { width: 11, speedLimit: 50 },
  primary: { width: 14, speedLimit: 60 },
  primary_link: { width: 10, speedLimit: 40 },
  secondary: { width: 11, speedLimit: 50 },
  secondary_link: { width: 8, speedLimit: 35 },
  tertiary: { width: 9, speedLimit: 40 },
  unclassified: { width: 7, speedLimit: 30 },
  residential: { width: 7, speedLimit: 30 },
  living_street: { width: 6, speedLimit: 20 },
  service: { width: 5, speedLimit: 20 },
};

const SKIP_HIGHWAY = new Set([
  'footway', 'path', 'cycleway', 'steps', 'pedestrian', 'track', 'construction',
  'proposed', 'raceway', 'bus_guideway', 'corridor', 'elevator', 'platform',
]);

export function roadClassFor(properties) {
  const raw = properties?.highway;
  const tag = Array.isArray(raw) ? raw[0] : raw;
  if (typeof tag !== 'string' || SKIP_HIGHWAY.has(tag)) return null;
  return ROAD_CLASSES[tag] ? tag : null;
}

const clampKmh = (value) => Math.min(120, Math.max(10, value));

export function parseSpeedLimit(maxspeed, classDefault) {
  if (typeof maxspeed === 'number' && maxspeed > 0) return clampKmh(maxspeed);
  if (typeof maxspeed === 'string') {
    const value = Number.parseInt(maxspeed, 10);
    if (Number.isFinite(value) && value > 0) return clampKmh(value);
  }
  return classDefault;
}

// Converts an OSM GeoJSON FeatureCollection into drivable road segments with
// per-class width, speed limit and real projected local coordinates (meters).
export function getRoadSegments(geojson) {
  if (!geojson || !Array.isArray(geojson.features)) return [];
  const segments = [];
  for (const feature of geojson.features) {
    const geometry = feature?.geometry;
    if (!geometry) continue;
    const highway = roadClassFor(feature.properties);
    if (!highway) continue;
    const cls = ROAD_CLASSES[highway];
    const lines = geometry.type === 'LineString' ? [geometry.coordinates]
      : geometry.type === 'MultiLineString' ? geometry.coordinates : [];
    for (const coordinates of lines) {
      const points = coordinates
        .map(projectOsmCoordinate)
        .filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]));
      if (points.length < 2) continue;
      const props = feature.properties || {};
      segments.push({
        points,
        highway,
        width: cls.width,
        speedLimit: parseSpeedLimit(props.maxspeed, cls.speedLimit),
        name: typeof props.name === 'string' ? props.name : '',
        oneway: props.oneway === 'yes' || props.oneway === 1 || props.oneway === '1',
      });
    }
  }
  return segments;
}

// Backward-compatible helper: plain polylines only.
export function getRoadLines(geojson) {
  return getRoadSegments(geojson).map((segment) => segment.points);
}
