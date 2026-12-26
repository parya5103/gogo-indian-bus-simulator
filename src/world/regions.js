// Four overlapping OSM extracts cover the Indore–Ujjain–Khargone–Barwani belt.
// Each stays within the public Overpass downloader's 1.2° per-side safety limit.
export const MP_WEST_CHUNKS = [
  { name: 'mp-west-southwest', south: 21.35, west: 74.20, north: 22.50, east: 75.35 },
  { name: 'mp-west-southeast', south: 21.35, west: 75.25, north: 22.50, east: 76.40 },
  { name: 'mp-west-northwest', south: 22.40, west: 74.20, north: 23.55, east: 75.35 },
  { name: 'mp-west-northeast', south: 22.40, west: 75.25, north: 23.55, east: 76.40 },
];

export const MP_WEST_MERGE_REGIONS = [
  'indore',
  ...MP_WEST_CHUNKS.map(({ name }) => name),
];
