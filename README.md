# Gogo Indian Bus Simulator

An open-world Indian bus driving game for browsers, with an Android wrapper planned. The first milestone is an Indore driving prototype using real OpenStreetMap road geometry.

## Current prototype

- Three.js 3D scene with a starter bus model
- Keyboard and touch steering, throttle and brake
- Third-person and cockpit-style camera modes
- Horn, speedometer and basic acceleration/braking/steering physics
- Import pipeline for real Indore road geometry from OpenStreetMap

## Run locally

```bash
npm install
npm run map:indore
npm run dev
```

Open the local Vite URL printed in the terminal. The OSM download script fetches public road geometry for the Indore bounding box from the Overpass API. If Overpass is busy, retry later or use a regional extract from Geofabrik.

## Tests and production build

```bash
npm test
npm run build
```

## Open data and attribution

Road geometry is sourced from **© OpenStreetMap contributors**, available under the Open Database License (ODbL) 1.0. See https://www.openstreetmap.org/copyright and https://opendatacommons.org/licenses/odbl/1-0/. The game must show appropriate attribution when distributing OSM-derived data. If distributing a derivative database, review and comply with ODbL share-alike requirements.

The project does not scrape Google Maps. Google Maps Platform is not an unlimited free source for exporting independent game-world data.

## Roadmap

1. Indore OSM road graph, road classes and intersections
2. Improved bus model, wheel physics and traffic
3. Bus stops, passengers, routes, ticketing and fuel
4. Indore–Bhopal, Indore–Nashik, Indore–Mumbai and Indore–Pune routes
5. Android touch UX, performance profiling and Capacitor packaging

## Status

Early prototype. Road extraction and browser runtime still need to be run and verified on a development machine.
