import { projectOsmCoordinate } from './osm-roads.js';

const SETTLEMENTS = new Set(['city', 'town', 'village', 'hamlet', 'suburb']);
const FOOD = new Set(['restaurant', 'fast_food', 'cafe', 'food_court']);
const ROAD_LABELS = new Set(['motorway', 'trunk', 'primary', 'secondary']);

function featureCategory(properties = {}) {
  if (properties.amenity === 'fuel') return 'fuel';
  if (typeof properties.highway === 'string' && ROAD_LABELS.has(properties.highway) && (typeof properties.name === 'string' || typeof properties.ref === 'string')) return 'road';
  if (typeof properties.place === 'string' && SETTLEMENTS.has(properties.place)) return 'settlement';
  if (properties.highway === 'bus_stop' || properties.public_transport === 'platform') return 'bus_stop';
  if (typeof properties.amenity === 'string' && FOOD.has(properties.amenity)) return 'food';
  return null;
}

function centerOf(geometry) {
  if (!geometry) return null;
  if (geometry.type === 'Point') return geometry.coordinates;
  let coordinates;
  if (geometry.type === 'Polygon') coordinates = geometry.coordinates?.[0];
  else if (geometry.type === 'MultiPolygon') coordinates = geometry.coordinates?.[0]?.[0];
  else if (geometry.type === 'LineString') coordinates = geometry.coordinates;
  else return null;
  if (!Array.isArray(coordinates) || coordinates.length === 0) return null;
  const isRing = geometry.type === 'Polygon' || geometry.type === 'MultiPolygon';
  const usable = isRing && coordinates.length > 1 ? coordinates.slice(0, -1) : coordinates;
  const valid = usable.filter((point) => Array.isArray(point) && Number.isFinite(point[0]) && Number.isFinite(point[1]));
  if (!valid.length) return null;
  return [
    valid.reduce((sum, point) => sum + point[0], 0) / valid.length,
    valid.reduce((sum, point) => sum + point[1], 0) / valid.length,
  ];
}

// Extract only explicitly mapped, named OSM places. Never synthesize a real-world name.
export function getWorldPOIs(geojson) {
  if (!geojson || !Array.isArray(geojson.features)) return [];
  const output = [];
  const seen = new Set();
  for (const feature of geojson.features) {
    const properties = feature?.properties || {};
    const category = featureCategory(properties);
    const mappedName = typeof properties.name === 'string' ? properties.name.trim() : '';
    // Use only names explicitly present in OSM. Fuel sites often carry a brand
    // or operator instead of a separate name; named highways may carry a route ref.
    const name = mappedName
      || (category === 'fuel' ? String(properties.brand || properties.operator || '').trim() : '')
      || (category === 'road' ? String(properties.ref || '').trim() : '');
    if (!category || !name) continue;
    const coordinate = centerOf(feature.geometry);
    if (!coordinate || !Number.isFinite(coordinate[0]) || !Number.isFinite(coordinate[1])) continue;
    const key = feature.id || properties['@id'] || `${category}:${name}:${coordinate.join(',')}`;
    if (seen.has(key)) continue;
    seen.add(key);
    const [x, z] = projectOsmCoordinate(coordinate);
    output.push({
      id: String(key),
      name,
      category,
      placeType: properties.place || '',
      amenity: properties.amenity || '',
      brand: properties.operator || properties.brand || '',
      x,
      z,
      lon: coordinate[0],
      lat: coordinate[1],
    });
  }
  return output;
}
