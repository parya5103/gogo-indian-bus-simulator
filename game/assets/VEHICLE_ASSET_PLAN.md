# Vehicle asset plan

The first playable vehicle is being kept procedural until a source model is imported and validated in the Android export. The goal is a recognizable Indian intercity coach, not a generic rectangular placeholder.

## CC0 model candidates

| Use | Asset | Format / size | License | Source |
|---|---|---|---|---|
| Main coach candidate | [Indian Tourist Bus](https://mint.gg/free-3d-models/collection/buses) | GLB, collection listing reports ~19.4k triangles | CC0 1.0 per publisher | Mint bus collection |
| Main coach candidate | [Coach Tour Bus](https://mint.gg/free-3d-models/coach-tour-bus) | GLB, ~19.6k triangles, ~1.6 MB | CC0 1.0 per publisher | Mint |
| City traffic / alternate bus | [Low-Floor City Bus](https://tevy.dev/models/city-bus) | GLB with LODs; LOD0 ~34.9k triangles, LOD2 ~4k | CC0 1.0 | Tevy |
| Depot / feeder traffic | [Community Minibus](https://3dassets.dev/assets/bus-station-and-city-transit-community-minibus-55f84757) | GLB, ~836 triangles, animated doors/wheels | CC0 1.0 | 3DAssets.dev |
| Bus stand environment | [Bus Station and City Transit pack](https://3dassets.dev/packs/bus-station-and-city-transit) | 38 GLB models, ~1.3 MB total | CC0 1.0 | 3DAssets.dev |

## Import acceptance checks

- Keep each source's license statement and source URL in the repository.
- Import GLB files locally into Godot; no runtime CDN dependency.
- Verify forward axis, scale, wheel pivot positions, collision bounds and material import.
- Keep mobile LODs; target roughly 10k–25k triangles for the player coach and lower LODs for traffic.
- Re-skin with original Gogo livery and destination boards; do not imply affiliation with real bus operators.
- Test Android APK export after importing every model.

These are selected candidates, not yet bundled game assets. They must pass import, license-record and APK checks before being described as included.
