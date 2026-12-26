# Open-source Game, Map and Asset Research

Research register checked 2026-12-26. A useful reference is not automatically reusable: verify the exact upstream license and bundled asset provenance before copying anything.

## Reuse decision summary
| Source | Useful for | License/status | Decision |
|---|---|---|---|
| Existing Gogo project | Three.js scene, road graph, OSM conversion, traffic and region streaming | Project-owned code; private repo | Keep as base; refactor incrementally |
| Courier City — https://github.com/shubhransh-gupta/courier-city | Three.js city/transit presentation and urban-world ideas | GitHub API reported MIT; re-check LICENSE and asset provenance | High-priority code-structure reference; selective reuse only after audit |
| BANBUS — https://github.com/tasmon/BANBUS | Browser bus-simulator UX/gameplay ideas | Exact license not verified | Reference only; do not copy code/assets yet |
| ClubAvis/Bus-Simulator — https://github.com/ClubAvis/Bus-Simulator | Three.js bus/traffic prototype ideas | Repository returned 404 in this audit | Do not depend on it |
| San Verde — https://github.com/ryanfitzpatrickio/san_verde | Driving physics, AI, pedestrians and procedural-city ideas | No license confirmed | Reference only; no code/assets copied |
| Kenney City Kit Roads — https://kenney.nl/assets/city-kit-roads | Modular roads, junctions, signs, traffic lights and bridge pieces | CC0 stated by publisher/catalog; verify downloaded pack metadata | Approved candidate; curate selected pieces |
| Poly Haven — https://polyhaven.com/models | PBR models, textures and HDRIs | CC0 stated by publisher | Approved candidate; optimize before use |
| Quaternius — https://quaternius.com | Buildings, houses, vegetation and environment packs | Per-pack terms vary | Candidate; verify exact pack license |
| Current player bus — 3DAssets.dev | Player bus visual | Existing ASSET_CREDITS.md records CC0 1.0 | Already referenced; browser validation and local-vendoring decision pending |

## Map and terrain data

### OpenStreetMap
- Use for road geometry/classes/names/refs, settlements, fuel stations, bus stops and food POIs where mapped.
- License: ODbL 1.0. Public use requires clear attribution; derivative database obligations may apply.
- Attribution: https://www.openstreetmap.org/copyright
- License: https://opendatacommons.org/licenses/odbl/1-0/
- Do not use standard OSM tile servers as an unrestricted free third-party tile CDN. This game generates its own vector-based geometry from extracts.
- Never guess missing names, operators or POIs.

### Copernicus DEM GLO-30 / GLO-90
- Candidate terrain-elevation source. GLO-30 has global 30 m coverage; current download eligibility and terms depend on access path.
- It is a Digital Surface Model, which can include buildings and vegetation, not a bare-earth terrain model.
- Collection: https://dataspace.copernicus.eu/explore-data/data-collections/copernicus-contributing-missions/collections-description/COP-DEM
- API docs: https://documentation.dataspace.copernicus.eu/APIs/SentinelHub/Data/DEM.html
- Do not assume anonymous/free GLO-30 access through every endpoint; verify before automating.

## Technical libraries
| Library | Purpose | License/status | Decision |
|---|---|---|---|
| Three.js | 3D renderer, scene graph, GLTFLoader and instancing | Existing dependency; MIT | Keep |
| Vite | Dev/build | Existing dependency; MIT | Keep |
| osmtogeojson | OSM JSON to GeoJSON | Existing dependency; check package metadata on updates | Keep |
| Rapier JS/WASM | Optional rigid-body physics benchmark | Apache-2.0; official JS/TS bindings | Benchmark in isolation; do not replace current physics yet |
| GLTFLoader | glTF/GLB import | Three.js addon | Use with explicit geometry/material/texture lifecycle |

References:
- Three.js WebGLRenderer: https://threejs.org/docs/pages/WebGLRenderer
- Three.js GLTFLoader: https://threejs.org/docs/pages/GLTFLoader.html
- Rapier docs: https://www.rapier.rs/docs/
- Rapier source/license: https://github.com/dimforge/rapier

## Asset import checklist
1. Identify exact publisher, creator and original asset page.
2. Read the license included with the downloaded asset, not only a search snippet.
3. Confirm commercial use, modification, redistribution and attribution rights.
4. Check trademarks/logos and bundled files with different licenses.
5. Record version, download date, file hash, dimensions, triangle count and texture sizes.
6. Convert to optimized GLB; keep source archive separately where appropriate.
7. Add an ASSET_CREDITS.md entry.
8. Provide a fallback or ensure gameplay continues if loading fails.
9. Test scale, origin, orientation, animations, mobile GPU memory and draw calls.
10. Reject assets with unclear terms.

## Not approved
- Extracted GTA/Euro Truck Simulator/Bus Simulator models, maps, sounds, logos or textures.
- Marketplace assets without exact item-level license review.
- Google Maps imagery or data scraping.
- Critical gameplay assets hosted only on an uncontrolled remote CDN.
- Assets whose terms prohibit redistribution or commercial use.

## Follow-up research
- Audit Courier City modules and exact MIT LICENSE before reuse.
- Inspect Kenney road pack files/readme; shortlist signs, junctions and bridges.
- Select Quaternius packs only after per-pack license verification.
- Build asset manifest with SHA-256 and automated completeness check.
- Compare Rapier with current custom physics on the same test track.
