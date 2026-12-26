# AGENT_NOTES

Project notes for future development sessions.

## Purpose

Open-world Indian bus driving game (Indore prototype), Vite + Three.js, no build-time deps beyond three/osmtogeojson/vite.

## Commands

- `npm run map:indore` — download OSM road geometry to `public/data/indore-roads.geojson` (Overpass + mirror fallback).
- `npm test` — `node --test` (pure logic only; no browser needed).
- `npm run dev` / `npm run build`.

## Architecture decisions (2026-12)

- All game logic (physics, road graph, geometry, props, signals, AI traffic) is pure ES modules under `src/` with zero `three` imports so `node --test` covers them. Only `src/main.js` touches THREE/DOM.
- Projection origin: Indore (22.7196, 75.8577). `projectOsmCoordinate` maps lon/lat to local meters; z is negated lat.
- Road graph: nodes keyed by 0.1 m grid of projected coordinates; ways split at points shared by 2+ ways (intersections). India drives on the left: lane offset is to the left of travel direction.
- Traffic AI: per-vehicle `s` (arc length) + `dir` on graph edges; car-following by lane grouping; red-light stop uses a `holdingRed` flag to prevent oscillation around the stop line.
- Props: deterministic mulberry32(seed 42); guard `roadwayClearance` keeps props off crossing roads near junctions (skip placement when clearance < margin).
- Damage/fuel: `stepVehicle` returns a fresh state object; `applyDamage` pure. Collisions add damage with a 1 s cooldown per AI vehicle.

## Verified

- 42 node:test assertions across 8 suites (run in a sandbox against the exact repo files; ESM shimmed).
- NOT verified in this environment: `npm run build` (Vite), browser rendering, touch UX, real device performance. No node/npm available in the sandbox; CI covers tests+build on push.

## Known limitations / next steps

- Traffic signals use one lamp head per junction (dominant axis shown); per-approach signal heads would be more realistic.
- No pedestrian, no passenger/route logic yet (roadmap items 2-3).
- Bus is still box geometry; real model asset pending.
- `nearestEdge` is O(edges) per call, throttled to every 0.3 s for the speed-limit HUD.
