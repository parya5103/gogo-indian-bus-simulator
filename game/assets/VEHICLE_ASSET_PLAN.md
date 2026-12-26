# Vehicle asset plan

## Player coach — selected model

| Asset | Local file | Publisher page | License | Status |
|---|---|---|---|---|
| Indian Tourist Bus | `game/assets/vehicles/indian_tourist_bus.glb` | [Mint — Indian Tourist Bus](https://mint.gg/free-3d-models/indian-tourist-bus) | CC0 1.0, per item publisher page | Bundled; import/bounds inspection runs in Android CI before player integration |

The tourist coach is the selected Indian-style hero-vehicle candidate. It must pass the automated mesh-bounds inspection and then be fitted to the physics body with verified forward axis, scale, wheel positions and collision clearance before replacing the procedural fallback. Do not hide the fallback until these checks pass.

## Traffic and supporting vehicles

| Use | Asset | Local file | License / source |
|---|---|---|---|
| City traffic | Low-Floor City Bus LOD1 / LOD2 | `vehicles/city_bus_lod1.glb`, `vehicles/city_bus_lod2.glb` | CC0 1.0; [Tevy City Bus](https://tevy.dev/models/city-bus) |
| State transport traffic | Indian State Transport Bus | `vehicles/indian_state_transport_bus.glb` | CC0 1.0; [Mint item page](https://mint.gg/free-3d-models/indian-state-transport-bus) |
| Three-wheeler traffic | Indian Auto Rickshaw | `vehicles/indian_auto_rickshaw.glb` | CC0 1.0; [Mint item page](https://mint.gg/free-3d-models/indian-auto-rickshaw) |
| Highway traffic | Indian Decorated Truck | `vehicles/indian_decorated_truck.glb` | CC0 1.0; [Mint item page](https://mint.gg/free-3d-models/indian-decorated-truck) |

## Integration acceptance

- Keep source URLs, publisher license evidence and the complete CC0 legal text in the repository.
- Import GLB files locally; no runtime CDN dependency.
- Verify forward axis, mesh bounds, scale, wheel pivots, materials and collision clearance before a model becomes a physics vehicle.
- Use LOD1/LOD2 for repeated or distant traffic; reserve detailed geometry for hero vehicles.
- Apply original Gogo livery and route boards; do not imply affiliation with real bus operators.
- A model is not considered integrated merely because it is downloaded or spawned as static scenery.
