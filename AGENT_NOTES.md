# AGENT_NOTES

Read ARCHITECTURE.md, GAME_DESIGN.md and ASSET_RESEARCH.md before structural changes.

## Purpose
Mobile-first, browser-playable 3D open-world Indian bus simulator. Existing stack is Vite + Three.js + native ES modules. Do not migrate engines.

## Commands
- npm test — Node test runner for pure logic.
- npm run build — production Vite build.
- npm run map:indore — fetch Indore OSM data.
- npm run map:mp-west — fetch MP-West OSM chunks.
- npm run map:compact — compact generated map data.
- npm run map:tiles — generate geographic tile GeoJSON and manifest.
- npm run validate:tiles — validate tile manifest, file size, SHA-256 and GeoJSON.
- npm run dev — local development server.

## Audited baseline (2026-12-26)
- Main branch after the latest merged work: `afbabb092415df275543b0cde41344ddf4c94a22` (PR #29).
- Three.js 0.181.x, Vite 7.x, osmtogeojson.
- src/main.js still owns too many runtime responsibilities; decompose incrementally behind tested interfaces.
- Pure modules exist for vehicle physics, controls, OSM road conversion, road graph/geometry, props, traffic signals/AI, POIs, missions, passengers, map compaction and regional map selection.
- Regional streaming is already wired into src/main.js: bus position is converted to geographic coordinates, candidate regions selected, map data fetched/merged and map objects rebuilt. Do not claim streaming is unimplemented.
- Fine-grained tile generation, manifest validation, tile selection and a verified tile-file loader now exist as tested building blocks (PRs #24, #25, #27, #28, #29). Runtime still uses broad regional loading because generated tiles are currently a temporary Actions artifact, not a permanent runtime data URL.
- Tile benchmark on checked-in MP-West data: 0.15° produced 240 tiles / 63.4 MB uncompressed / 6.05 MB largest tile; 0.075° produced 897 tiles / 80.2 MB uncompressed / 2.58 MB largest tile. The 0.075° artifact compressed to about 16.2 MB and passed full tile validation.
- The 0.075° tile size is the current candidate because it keeps each tile below the 3 MB target; total data size and feature duplication still need optimization.
- Region rebuild can reset mission state; preserve active mission and gameplay state in a later tested change.
- Geographic conversion is an Indore-centered approximation; long-distance expansion requires proper projection/local-origin strategy.
- Player bus GLB is recorded in ASSET_CREDITS.md as CC0 1.0; runtime loading and fallback exist, but visual fit and animations need browser validation.
- Adaptive rendering quality profiles are wired for low/medium/high capability tiers (PR #26); they are heuristic profiles, not measured device benchmarks.

## Architecture invariants
- Pure simulation/data modules must not import THREE or touch DOM.
- Keep WGS84 source coordinates separate from local metric simulation coordinates.
- India drives on the left.
- Use deterministic seeds for procedural placement.
- Never invent real names, road refs, fuel brands or POIs.
- Preserve OSM attribution/ODbL notices.
- Shared textures/materials must not be disposed while another active tile references them.
- Preserve current playable world if tile fetch/parse/validation fails.
- Keep procedural bus fallback if GLB loading fails.

## Development protocol
1. Read architecture/design/asset research docs.
2. Inspect main branch and related tests before editing.
3. For behavior changes, use red-green-refactor: failing tests first, smallest implementation, targeted and full tests.
4. One PR = one coherent change; do not combine map, physics, asset and UI rewrites.
5. Do not import third-party code/assets until exact license is checked and recorded.
6. Add/update ASSET_CREDITS.md for every shipped third-party asset.
7. Add schema validation, tile continuity tests and map size reporting before changing map generation.
8. Run npm test and npm run build in CI; do not claim browser/device QA unless performed.
9. Record file sizes, source provenance, known limitations and rollback plan in PR.
10. Do not ask the user to run terminal commands; use repository CI workflows.

## Not yet verified
- Permanent hosting/publishing of the generated tile manifest and tile files; runtime still uses regional data.
- Runtime activation/unloading, bounded concurrent tile downloads, tile cache eviction and safe shared-resource disposal.
- Real mobile browser rendering and touch ergonomics.
- Low-end Android performance.
- Regional boundary continuity and gap-free driving.
- Long-distance origin rebasing.
- Terrain height integration.
- Browser behavior of GLB animations and wheel alignment.
- Completeness/accuracy of every OSM POI.


## Android-first product direction (2026-12-26)
- Product target is a native Android game, not a browser release.
- Godot 4.5.1 is selected for the new native runtime. The project lives in `game/`; open that folder in Godot.
- The old Three.js/Vite project is legacy/reference material only. Do not add new browser-only gameplay features. Reuse its verified OSM data, source research and gameplay rules selectively after validating compatibility and licenses.
- Phase 1 must produce a reproducible Android debug APK in GitHub Actions, plus a bootable native 3D driving scene and touch controls. Do not call the phase complete until CI export passes and physical Android installation/testing is recorded.
- Follow `ANDROID_GAME_ROADMAP.md`; complete and verify each phase before starting the next. No speculative feature expansion across phases.
