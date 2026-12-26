# Gogo Indian Bus Simulator

An open-world Indian bus driving game for browsers, with an Android wrapper planned. Built as an Indore driving prototype using real OpenStreetMap road geometry.

## Current prototype

- Three.js 3D scene with a starter bus model (headlights, brake lights, indicators)
- Real Indore road graph from OpenStreetMap: roads split at intersections, junction patches, dashed center lines on divided roads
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

Open the local Vite URL printed in the terminal. The OSM download script fetches public road geometry for the Indore bounding box from the Overpass API (with a mirror fallback). If both endpoints are busy, retry later or use a regional extract from Geofabrik.

The game also runs without downloaded data: you get a flat scene with the bus, controls and HUD, but no roads or traffic.

## Tests and production build

```bash
npm test
npm run build
```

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

1. Improved bus model and wheel visuals
2. Bus stops, passengers, routes, ticketing
3. Indore–Bhopal, Indore–Nashik, Indore–Mumbai and Indore–Pune routes
4. Android touch UX, performance profiling and Capacitor packaging

## Status

Early prototype. Browser runtime (rendering, controls, traffic) needs on-device verification; pure game logic is covered by `npm test`.
