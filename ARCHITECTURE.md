# Game Architecture Blueprint

Status: design baseline for the existing Three.js project, audited 2026-12-26. This is a target architecture, not a claim that every system is already complete.

## Product target
A mobile-first, browser-playable 3D open-world Indian bus simulator, initially grounded in the Indore–Ujjain–Dewas–Khargone–Barwani belt. Real-world names and road geometry must come from traceable data. Missions/economy may be fictional gameplay, but geographic facts must never be fabricated.

## Non-negotiable decisions
- Keep Three.js + WebGLRenderer. No engine migration.
- Keep Vite and native ES modules; no framework without measured need.
- Preserve pure-logic/rendering boundary: simulation and data transformations must not import THREE or touch DOM.
- Use glTF/GLB for imported models and explicitly dispose geometry, materials and textures.
- Preserve OSM provenance and ODbL obligations.
- No paid map SDK or mandatory paid API key in baseline.
- Mobile first: bounded memory, incremental downloads, low draw calls, adaptive quality and touch controls.
- Every shipped third-party asset needs source, creator, exact license, version/hash, intended use and credit before merge.
- Benchmark before replacing working systems; maintain rollback path.

## Audited current reality
- Stack: Three.js 0.181.x, Vite 7.x, native ES modules, Node test runner.
- src/main.js currently owns scene setup, bus/model loading, lighting, map assembly, input/HUD wiring and runtime orchestration. Decompose incrementally; do not rewrite wholesale.
- Pure modules exist for vehicle physics, steering, OSM road conversion, road graph/geometry, props, signals, traffic AI, POIs, missions, passengers, map compaction and regional map selection.
- Runtime regional streaming is already wired into src/main.js. It periodically checks bus location, fetches a selected region, merges features and rebuilds map objects. Do not describe streaming as wholly unimplemented.
- Fine-grained tile generation, manifest/file validation, bounded neighbor prefetch selection and a verified single-tile loader are implemented and tested (PRs #24, #25, #27, #28, #29). They are not yet connected to runtime.
- Runtime map loading is still region-based. The generated tile dataset is currently a 7-day GitHub Actions artifact, not a stable production URL; do not switch runtime until a permanent publishing target is selected.
- Measured MP-West tile benchmark: 0.15° = 240 tiles, 63.4 MB uncompressed, largest 6.05 MB; 0.075° = 897 tiles, 80.2 MB uncompressed, largest 2.58 MB, compressed artifact 16.2 MB. The 0.075° grid meets the per-tile size target but duplicates more complete OSM features and increases total bytes.
- worldToGeoCoordinate and projectOsmCoordinate are Indore-centered local approximations; long-distance expansion requires robust projection and local-origin strategy.
- PR #26 added capability-based low/medium/high renderer quality profiles; these are heuristics and are not a substitute for physical-device FPS/memory measurements.
- Region rebuild can reset mission state. Preserve mission/progress and avoid full rebuilds in later iterations.
- Bus GLB and procedural placeholder coexist; validate model orientation, scale, wheel animation and lamps in a browser before calling it production-ready.
- README claims have been stale before; synchronize docs with code after each meaningful change.

## Target folder boundaries
- app/: boot, lifecycle, configuration, error handling
- core/: clock, fixed timestep, event bus, state machine
- rendering/: renderer, scene, camera, lighting, quality profiles
- vehicle/: bus controller, drivetrain, suspension, wheels, damage
- physics/: current pure vehicle logic; later optional physics adapter
- input/: keyboard, touch, gamepad, input mapping
- world/data/: manifest schemas, validation, projection, tile index
- world/streaming/: tile selection, download queue, cache, unload/dispose
- world/roads/: OSM normalization, graph, route finding, road meshes
- world/terrain/: elevation decoding, terrain mesh, road conforming
- world/environment/: buildings, vegetation, bridges, roadside props
- world/poi/: settlements, fuel, bus stops, food and depots
- traffic/: vehicle AI, lane following, signals and pedestrians
- gameplay/: missions, schedules, passengers, fares and economy
- audio/: engine, horn, ambience, weather and spatial audio
- ui/: HUD, cockpit, map, pause, settings and garage
- save/: versioned save schema and migrations
- scripts/maps/: download, validate, compact, tile and manifest tooling
- tests/: unit, integration and data-pipeline tests

This is the destination structure. Move files only with tests and stable imports; never perform a one-shot folder migration.

## Runtime data flow
1. Validate browser capabilities and select quality profile.
2. Load versioned world manifest and local save.
3. Load spawn tile and safety halo, not the entire regional dataset.
4. Normalize OSM features into stable internal schema; validate IDs, coordinates, tags and names.
5. Build local road graph and route index; keep geographic and render coordinates separate.
6. Generate terrain and road surfaces; roads conform to elevation and bridge/tunnel metadata.
7. Spawn nearby environment, POIs and traffic only; use instancing, LOD and deterministic seeds.
8. Simulate vehicle/AI with fixed timestep; render at variable frame rate.
9. Prefetch adjacent tiles before boundary crossing; activate only after validation; unload distant tiles safely.
10. Save player and mission state using a versioned schema.

## World data contract
Each future tile manifest entry must include stable tile ID, schema version, geographic bounds, file path, compressed/uncompressed bytes, SHA-256, feature counts by category, source/extraction timestamp/query, license/attribution, neighboring tile IDs and overlap/halo width.

Feature IDs must remain stable across adjacent tiles. Ways crossing tile boundaries must not become disconnected. Keep complete ways or use shared boundary node IDs and explicit continuation references. Runtime dedupe should prefer stable OSM element IDs, not geometry stringification alone.

## Coordinates and streaming
- Keep source coordinates in WGS84.
- Use a local metric projection for simulation; never use degrees as physical distance.
- Add local-origin rebasing before expansion beyond the Indore region.
- Separate tile selection, download, parse, validation, activation and unloading. Pure selection and verified single-tile loading exist; bounded queueing, activation, unloading and cache eviction remain to be implemented.
- Prefetch based on bus velocity and heading; avoid downloading every overlapping tile at spawn.
- Add bounded concurrency, retry/backoff, cancellation and cache eviction.
- Never dispose shared materials/textures while another active tile references them.
- On tile failure, keep last valid world playable and show a non-blocking warning.

## Vehicle and physics
- Current pure JS vehicle model remains baseline until measured comparison proves a deficiency.
- Evaluate Rapier JS/WASM only in an isolated benchmark scene/branch; no physics migration bundled with bus model or map changes.
- Use fixed timestep and explicit SI units (metres, seconds, kg), mass/inertia, tire contact, suspension travel, steering limits and drivetrain.
- Test gear changes, reverse, braking, speed caps, fuel, damage and collision cooldown.
- Imported GLB is visual-only unless collision proxies are explicitly authored and tested.
- Do not claim realistic physics until validated on a repeatable test track.

## Visual assets
- Prefer CC0 or MIT/Apache/BSD assets with explicit commercial-use rights.
- Keep procedural fallback for every critical remote model.
- Optimize GLB, textures and draw calls; use compressed textures/geometry only after measuring decode cost.
- Do not make remote CDN the only production source for critical assets. Vendor approved assets or use controlled versioned hosting, subject to repo size limits.
- Curate only the models actually used; do not ship entire asset packs.

## Initial performance guardrails (targets, not measured results)
| Metric | Target |
|---|---|
| Main-thread simulation | <4 ms typical frame |
| Low-profile rendering | 30 FPS minimum |
| Mid/high rendering | 45–60 FPS target |
| Visible draw calls | target <150; profile before relaxing |
| Nearby AI traffic | start with 12–20; scale by device |
| Active world | current tile + nearby prefetch halo |
| Compressed tile | prefer 0.5–3 MB; avoid >8 MB without evidence |
| Startup | spawn tile first; optional systems later |
| Shadows | bounded single directional shadow map on medium/high; reduced/disabled on low |

Record device, browser, map, FPS, draw calls, memory proxy and load time for each benchmark.

## Quality gates for every change
1. Unit tests for pure logic and schemas.
2. Data validation for generated map outputs.
3. Integration test for adjacent-tile continuity and stable IDs.
4. npm test and npm run build green in CI.
5. Asset/license check and updated credits.
6. Bundle/map size diff recorded.
7. Browser smoke test: load, drive, stop, turn, refuel, mission and touch controls.
8. No regressions to controls, OSM attribution or save compatibility.

## Delivery sequence
1. Freeze schemas, quality gates and asset register.
2. Decompose main.js incrementally behind tested interfaces.
3. Add map validation, tile generator and hash manifest.
4. Replace large region downloads with smaller complete-way tiles and overlap tests.
5. Add local-origin rebasing and terrain pipeline.
6. Improve bus model/handling on a test track.
7. Add Indian roadside assets, bridges and buildings from curated licensed packs.
8. Improve traffic/pedestrians, passenger routes, career and economy.
9. Mobile profiling, browser QA and Android packaging.

## Out of scope until separately approved
- Switching to Unity, Unreal or Godot.
- Paid map providers or mandatory paid API keys.
- Copying commercial game assets/code without compatible license.
- Inventing real-world place names, fuel brands or road numbers.
- Large one-shot rewrites or unbenchmarked physics replacement.
