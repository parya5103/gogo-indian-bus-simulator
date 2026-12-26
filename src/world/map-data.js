const ROAD_CLASSES = new Set(['motorway','motorway_link','trunk','trunk_link','primary','primary_link','secondary','secondary_link','tertiary','unclassified','residential','living_street','service']);
const PLACE_TYPES = new Set(['city','town','village','hamlet','suburb']);
const AMENITIES = new Set(['fuel','restaurant','fast_food','cafe','bus_station']);

function roundCoordinateTree(value) {
  if (typeof value === 'number') return Number(value.toFixed(5));
  if (Array.isArray(value)) return value.map(roundCoordinateTree);
  return value;
}

export function compactOsmFeature(feature) {
  if (!feature?.geometry || !feature?.properties) return null;
  const p = feature.properties;
  const road = typeof p.highway === 'string' && ROAD_CLASSES.has(p.highway)
    && ['LineString','MultiLineString'].includes(feature.geometry.type);
  const poi = (typeof p.place === 'string' && PLACE_TYPES.has(p.place))
    || (typeof p.amenity === 'string' && AMENITIES.has(p.amenity))
    || p.highway === 'bus_stop'
    || p.public_transport === 'platform';
  if (!road && !poi) return null;
  const properties = {};
  for (const key of ['highway','maxspeed','name','oneway','ref','amenity','place','public_transport','brand','operator']) {
    const value = p[key];
    if (typeof value === 'string' || typeof value === 'number' || typeof value === 'boolean') properties[key] = value;
  }
  return {
    type: 'Feature',
    ...(feature.id !== undefined ? { id: feature.id } : {}),
    properties,
    geometry: { type: feature.geometry.type, coordinates: roundCoordinateTree(feature.geometry.coordinates) },
  };
}

export function compactOsmCollection(collection) {
  const features = [];
  const seen = new Set();
  for (const feature of collection?.features || []) {
    const compact = compactOsmFeature(feature);
    if (!compact) continue;
    const identity = compact.id ?? compact.properties['@id'] ?? JSON.stringify([compact.geometry, compact.properties]);
    if (seen.has(identity)) continue;
    seen.add(identity);
    features.push(compact);
  }
  return { type: 'FeatureCollection', features };
}
