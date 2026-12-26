# Gogo Indian Bus Simulator

A mobile-first, browser-playable 3D Indian bus driving game built with Three.js + Vite. The world uses OpenStreetMap vector data; the project is evolving from an Indore prototype toward a connected Madhya Pradesh West open world.

## Current implementation
- Three.js WebGL scene and Vite build.
- CC0 city bus GLB with procedural fallback; bus controls and gameplay physics remain project code.
- OSM road conversion, road graph and road mesh generation.
- Named settlements, mapped roads/route refs, fuel stations, bus stops and food POIs where present in source data.
- Regional MP-West map data and runtime regional loading.
- Geographic tile generator, manifest/hash validation, neighbor prefetch selector and verified single-tile loader (not yet wired into runtime).
- Adaptive low/medium/high rendering profiles based on browser device capability hints.
- AI traffic, traffic signals, roadside props, passenger pickup, route missions, fuel and damage systems.
- Keyboard and mobile touch input, HUD and camera modes.

This is an early playable prototype, not a finished simulator. Browser runtime, touch UX, map boundary continuity and real-device performance still require validation.

## Tech stack
- Three.js 0.181.x
- Vite 7.x
- Native JavaScript ES modules
- Node.js built-in test runner
- OpenStreetMap extracts converted to GeoJSON with osmtogeojson

## Project documentation
- ARCHITECTURE.md — system boundaries, data flow, streaming, performance and quality gates.
- GAME_DESIGN.md — gameplay loop, driving, world simulation and acceptance criteria.
- ASSET_RESEARCH.md — open-source projects, map/terrain sources and asset/license decisions.
- AGENT_NOTES.md — instructions and audited implementation status for future coding agents.
- ASSET_CREDITS.md — third-party assets actually used in game.

## Development commands
```bash
npm install
npm test
npm run build
npm run dev
```

Map data commands:
- npm run map:indore
- npm run map:mp-west
- npm run map:compact
- npm run map:tiles
- npm run validate:tiles

Map download scripts use public OpenStreetMap/Overpass data sources and may be subject to endpoint rate limits. Validate generated data before commit or shipping.

## World data and limitations
- Current geographic focus: Indore and MP-West regional chunks covering the Indore–Ujjain–Khargone–Barwani belt.
- Geographic names and POIs appear only when present in source data; missing names are not invented.
- Runtime region streaming exists, but the game still loads broad region files. The tile pipeline has been benchmarked on the checked-in MP-West dataset: a 0.075° grid produces 897 tiles, about 80.2 MB uncompressed, with a largest tile of about 2.58 MB (about 16.2 MB as a compressed CI artifact). This dataset is currently a temporary CI artifact, not a permanent runtime URL.
- Runtime tile activation/unloading, bounded cache lifecycle, robust local-origin rebasing and guaranteed long-distance road continuity remain future work.
- Terrain elevation, detailed bridges, curated Indian roadside assets and low-end Android profiling remain unfinished.
- The game should retain a playable fallback if a map tile or remote bus model cannot load.

## Open data and licensing
- Map data: © OpenStreetMap contributors, ODbL 1.0. https://www.openstreetmap.org/copyright and https://opendatacommons.org/licenses/odbl/1-0/
- Player bus model: City Bus Single Decker from 3DAssets.dev, recorded as CC0 1.0 in ASSET_CREDITS.md.
- Candidate projects and asset packs are research references only until exact license and provenance are verified. See ASSET_RESEARCH.md.

## Quality gates
Before behavior or data-pipeline changes are merged:
1. Add/update tests for changed behavior.
2. Validate map schema, IDs, bounds and adjacent-road continuity when map data changes.
3. Run npm test and npm run build in CI.
4. Record asset licenses and update credits.
5. Record map/bundle size impact.
6. Perform browser/mobile smoke testing before claiming runtime validation.

## License
The repository's own code license should be checked before external redistribution. Third-party data/assets retain their individual licenses and attribution requirements.


## Android-native game (current product direction)

The release target is a **native Android game**, built with Godot 4.5.1. The new project is in [`game/`](game/README.md); open that folder in Godot. Browser/WebView is not the intended release platform.

- Android-first project roadmap: [ANDROID_GAME_ROADMAP.md](ANDROID_GAME_ROADMAP.md)
- Android APK export: GitHub Actions workflow `.github/workflows/android-native.yml`
- Phase 1 is the native bootable driving foundation. The first exported APK is a technical prototype, not a finished simulator.
- The earlier Three.js/Vite implementation remains as reference material while map data, gameplay rules and licenses are selectively migrated.
