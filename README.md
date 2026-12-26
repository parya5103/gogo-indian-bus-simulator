# Gogo Indian Bus Simulator

An open-world Indian bus driving game for browsers, with an Android wrapper planned. The map is built from downloadable, mergeable OpenStreetMap region chunks rather than a paid map SDK.

## Current prototype

- Three.js 3D scene with an animated 12 m CC0 city bus model (wheels/doors) and project-controlled headlights, brake lights and indicators
- Real mapped roads and named places from OpenStreetMap: cities, towns, villages, hamlets, road geometry, fuel stations (including OSM brand/operator-only entries), bus stops and food stops
- Major roads show their mapped route reference (for example NH numbers) when a separate road name is not present; no names are invented
- Real fuel-station markers use mapped OSM amenity=fuel features; refuelling is enabled only at a mapped station
- Settlement names appear over the mapped world; location HUD updates as the bus travels
- Route missions are generated from connected OSM road graph paths between named settlements (one-way restrictions are respected)
- Passenger pickup at mapped OSM bus stops, simulated demand (not real ridership), 50-seat capacity, ticket income and route-completion fares
- Road widths and speed limits per OSM highway class (motorway down to service roads)
- Bus physics: forward/reverse gears (R/N/D selector), speed-limit compliance, engine braking, fuel consumption, collision damage
- AI traffic: cars, auto-rickshaws and buses that follow the road graph, keep to the left lane, queue behind each other, stop at traffic signals and turn at junctions
- Traffic signals with green/amber/red cycles at major junctions
- Indian roadside environment: buildings, roadside shops, bus stops, speed-limit signs, streetlights, trees and median dividers, all procedural (no copyrighted assets)
- Dashboard HUD: speedometer, gear, speed-limit sign, fuel and damage gauges, indicators
- Cockpit and third-person camera modes
- Desktop keyboard controls and mobile touch controls with a drag steering wheel
- Horn, indicators and headlights

## Run locally

```bash
npm install
npm run map:indore
npm run dev
```

Open the local Vite URL printed in the terminal. The OSM downloader fetches real road geometry plus named settlements, fuel stations, bus stops and food stops from Overpass API (with mirror fallback). The default Indore chunk covers nearby mapped settlements. Map features are not fabricated: if an object has no OSM name, the game does not invent one.

### Current playable coverage and map expansion

The committed Indore region currently contains **72,803 OSM features**: **71,373 road features, 907 named settlement features, 197 mapped fuel stations and 266 food-stop features** (counts from the successful Overpass download log, 26 Dec 2026). The current game spawn and world projection are centred on Indore. Bhopal, Mumbai, Pune and Nashik are expansion targets, not yet playable connected routes. The regional download/merge pipeline is in place, but true multi-region streaming, origin rebasing and long-distance route continuity still need implementation.

### Extend the open world with free map chunks

The downloader accepts a bounding box (south, west, north, east) and writes `public/data/<name>-world.geojson`. Keep chunks at or below 1.2 degrees per side and overlap neighboring chunks so roads connect at their boundaries.

```bash
# Indore region (default)
npm run map:region -- --name=indore --south=22.40 --west=75.40 --north=23.35 --east=76.25

# Middle corridor toward Bhopal
npm run map:region -- --name=route-bhopal --south=22.45 --west=76.00 --north=23.55 --east=77.10

# Bhopal region
npm run map:region -- --name=bhopal --south=22.70 --west=76.90 --north=23.70 --east=77.80

# Merge all chunks; the game loads public/data/world.geojson automatically
npm run map:merge -- --regions=indore,route-bhopal,bhopal
```

Overpass is a shared community service, not an unlimited production CDN. Fetch chunks deliberately and cache the generated files. For larger areas, use regional Geofabrik extracts and a conversion pipeline rather than repeatedly querying the public API.

The game also runs without downloaded data: you get a flat scene with the bus, controls and HUD, but no roads or traffic.

## Tests and production build

```bash
npm test
npm run build
```

## Open data and third-party assets

- Player bus visual: City Bus Single Decker from 3DAssets.dev, CC0 1.0. The model is loaded from its publisher CDN; procedural fallback remains if the CDN is unavailable. See [ASSET_CREDITS.md](ASSET_CREDITS.md).
- Road and POI data: OpenStreetMap contributors, ODbL 1.0. Attribution is visible in the game.

## Open data and attribution

Road geometry is sourced from **© OpenStreetMap contributors**, available under the Open Database License (ODbL) 1.0. See https://www.openstreetmap.org/copyright and https://opendatacommons.org/licenses/odbl/1-0/.

- The game shows an attribution line while OSM-derived data is on screen.
- If you distribute a derivative database of the road data, review and comply with ODbL share-alike requirements.

The project does not scrape Google Maps and uses no copyrighted game assets. All environment objects are original procedural geometry.

## Architecture

- `src/main.js` — scene, rendering, input wiring, HUD
- `src/physics/vehicle.js` — pure bus physics (gears, limits, fuel, damage)
- `src/physics/controls.js` — steering wheel and gear display helpers
- `src/world/osm-roads.js` — OSM GeoJSON to drivable road segments
- `src/world/road-graph.js` — intersection graph, point-at/nearest-edge queries
- `src/world/road-geometry.js` — pure mesh geometry builders (ribbons, junctions, dashes)
- `src/world/props.js` — deterministic roadside prop placement
- `src/traffic/signals.js` — traffic signal cycles
- `src/traffic/ai-vehicles.js` — AI car/auto/bus simulation
- `scripts/fetch-indore-osm.mjs` — Overpass download pipeline

## Roadmap

1. True region streaming, local-origin rebasing and connected long-distance routes
2. Expand regional map packs for Indore–Ujjain, Indore–Dewas, Indore–Bhopal, Indore–Nashik, Indore–Mumbai and Indore–Pune
3. Expand passenger depots, scheduled stops, ticket classes and fleet operations
4. Add more bus variants and licensed audio/roadside assets
5. Android touch UX, performance profiling and Capacitor packaging

## Status

Early prototype. Browser runtime (rendering, controls, traffic) needs on-device verification; pure game logic is covered by `npm test`.
