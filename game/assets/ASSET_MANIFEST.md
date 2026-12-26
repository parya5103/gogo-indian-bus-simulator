# Game asset manifest and license register

All assets are bundled into the Android build. Third-party assets are local files inside the APK; gameplay does not stream models from external URLs.

## Bundled CC0 props (committed to this repository)

Source repository: [Vuena/free-game-assets-mega-starter-cc0](https://github.com/Vuena/free-game-assets-mega-starter-cc0)
License: CC0 1.0 Universal; complete license text: [LICENSE-Vuena-CC0.txt](licenses/LICENSE-Vuena-CC0.txt).

| Local file | Original source path | Intended use |
|---|---|---|
| `props/fuel_pump_modern.glb` | `Simulator/Gas-Station-Simulator-Kit/GLB/Forecourt/gs_pump_modern.glb` | Fuel station prop |
| `props/traffic_cone.glb` | `Simulator/Gas-Station-Simulator-Kit/GLB/Props/gs_cone_traffic.glb` | Road work / depot |
| `props/traffic_barrier_2m.glb` | `Simulator/Factory-Simulator-Kit/GLB/Safety/fk_traffic_barrier_2m.glb` | Road safety |
| `props/tyre_prop.glb` | `Simulator/Gas-Station-Simulator-Kit/GLB/Props/gs_tire.glb` | Service garage |

## Build-fetched CC0 models

`tools/fetch_game_assets.sh` downloads pinned public GLBs during Android CI, validates the glTF magic header and then Godot imports them before APK export. The APK contains the models; the game has no runtime network dependency.

| Local file | Source | License / facts | Role |
|---|---|---|---|
| `vehicles/city_bus_lod1.glb` | [Tevy Low-Floor City Bus v1 LOD1](https://tevy.dev/models/city-bus/v1/lod1.glb) | CC0 1.0, 11,435 tris | Traffic / depot bus |
| `vehicles/city_bus_lod2.glb` | [Tevy Low-Floor City Bus v1 LOD2](https://tevy.dev/models/city-bus/v1/lod2.glb) | CC0 1.0, 4,036 tris | Distant traffic LOD |
| `vehicles/indian_tourist_bus.glb` | [Mint Indian Tourist Bus](https://mint.gg/free-3d-models/indian-tourist-bus) | CC0 1.0, 19,432 tris | Indian coach |
| `vehicles/indian_state_transport_bus.glb` | [Mint Indian State Transport Bus](https://mint.gg/free-3d-models/indian-state-transport-bus) | CC0 1.0, 19,140 tris | State bus / traffic |
| `vehicles/indian_auto_rickshaw.glb` | [Mint Indian Auto Rickshaw](https://mint.gg/free-3d-models/collection/india) | CC0 1.0, 19,616 tris | Three-wheeler traffic |
| `vehicles/indian_decorated_truck.glb` | [Mint Indian Decorated Truck](https://mint.gg/free-3d-models/collection/vehicles-and-transport/realistic) | CC0 1.0, 19,076 tris | Highway traffic |
| `environment/indian_bus_stand.glb` | [Mint Indian Bus Stand](https://mint.gg/free-3d-models/indian-bus-stand) | CC0 1.0, 19,688 tris | Stop / depot |
| `environment/highway_truck_stop.glb` | [Mint Highway Truck Stop](https://mint.gg/free-3d-models/highway-truck-stop) | CC0 1.0, 19,864 tris | Highway fuel stop |
| `environment/indian_village_house.glb` | [Mint Indian Village House](https://mint.gg/free-3d-models/indian-village-house) | CC0 1.0, 19,620 tris | Rural settlement |
| `environment/indian_village_scene.glb` | [Mint Indian Village Scene](https://mint.gg/free-3d-models/indian-village-scene) | CC0 1.0, 19,390 tris | Rural landmark / set dressing |

## Integration rules

- Keep source URLs, license and version information in this register.
- No third-party asset may be referenced from a runtime CDN.
- Prefer LOD1/LOD2 for repeated traffic and distant props; reserve LOD0/high detail for hero objects.
- Verify GLB import, forward axis, scale, pivots and collision bounds before using an asset as a physics vehicle.
- Re-skin or cover source branding where appropriate; do not imply affiliation with a real bus operator.
- If an upstream URL stops serving the pinned file, fail the build rather than silently ship a missing model.
