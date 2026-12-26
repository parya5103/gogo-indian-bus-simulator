# Visual Quality Reset — Gogo Indian Bus Simulator

Status: mandatory production gate. The current primitive scene is a development blockout, not a shippable visual baseline.

## Product target

A premium-feeling, Android-first 3D Indian intercity bus simulator. The visual target is a grounded, colorful Indian highway experience with believable vehicle proportions, readable roads, recognizable settlements and dense but optimized roadside life. Do not imitate another game's proprietary models, maps, UI, logos or branding.

## Visual pillars

1. **Believable Indian coach** — a real coach silhouette, correct wheelbase and tyre scale, glass, mirrors, lights, grille, destination board, luggage bays, cabin and original Gogo livery. No box-shaped player vehicle in any showcase build.
2. **Recognizable Indian road life** — paved highway with shoulders, lane markings, barriers, kilometer stones, signage, junctions, village frontage, shops, bus stops, fuel stations, roadside trees, poles and varied terrain. Real place names must come from verified map data, never invented as factual geography.
3. **Premium mobile readability** — clean composition, controlled sunlight, atmospheric depth, material variation, shadows and a compact native-feeling HUD that leaves the road visible.

## Art direction

- Camera: configurable third-person chase camera with a lower, closer hero framing; a separate cockpit camera with dashboard, mirrors and visible windshield framing.
- Lighting: warm late-afternoon daylight baseline, physically coherent sun direction, soft ambient fill, distance haze and restrained highlights. Add night/rain only after the daytime scene is coherent.
- Materials: asphalt with subtle roughness/patch variation, painted road markings, gravel/dirt shoulders, concrete, metal, glass, rubber, foliage and plaster/brick. Avoid one flat material across the whole ground.
- Color: earthy road and settlement palette, varied greens, faded paint, warm building colors and readable high-contrast signage. Keep saturation selective.
- Scale: establish one documented world-unit convention; fit the hero coach by measured mesh bounds and wheel contact points, not guessed scale multipliers.
- Performance: Android mobile renderer, baked/static lighting where suitable, mesh/material reuse, LODs, frustum culling and bounded vegetation/traffic density. Profile before adding expensive effects.

## Mandatory scene replacement

The current game_root.gd scene is explicitly a blockout:
- 500 m single-color plane and one long box road are not acceptable as final terrain/road.
- The procedural red box bus is not acceptable as the player hero vehicle.
- Randomly placing a few GLBs beside the road is not a coherent environment.
- Scattered vehicles without lanes, orientation, spacing or movement are not traffic simulation.
- Large default Godot buttons are not final mobile controls.

Replace these with modular scenes and data-driven placement:
- vehicles/player_coach.tscn: selected CC0 Indian coach model, normalized origin/forward axis, wheel contact markers, collision proxy, material overrides, lights, mirrors and camera anchors.
- world/road_segment.tscn: reusable road segment with asphalt, lane/edge markings, shoulders, collision, roadside placement anchors and LOD.
- world/settlement_chunk.tscn: coherent village/town frontage with building clusters, vegetation, utility poles, signs and navigation/road connection.
- world/service_station.tscn: forecourt, pumps, canopy, shop, parking and entrance/exit.
- traffic/traffic_vehicle.tscn: vehicle visuals separated from deterministic lane-following logic.
- ui/driving_hud.tscn: speed/gear/fuel cluster, route/navigation cue, contextual indicators and custom touch controls.

Keep physics bodies simple and separate from render meshes. Avoid using decorative mesh geometry as collision geometry.

## HUD and touch controls

- Use a compact instrument cluster at the upper-left with speed as the primary value and gear/RPM/fuel as secondary values.
- Add route/destination and next-turn information only when route data exists.
- Use custom drawn/icon controls with visible pressed states, subtle opacity and consistent spacing. No default rectangular button theme.
- Steering should use a configurable steering wheel or left/right steering pad; accelerator and brake should be large thumb-reachable controls at the lower right. Reverse, handbrake, lights, hazards and camera belong in a smaller secondary cluster.
- Support simultaneous multi-touch, safe areas, pause/resume and control-layout settings.
- Keep the centre road view unobstructed.

## Acceptance gates (all required for a showcase APK)

### Hero coach
- Player uses the actual licensed coach mesh, not a procedural box fallback.
- Verified forward axis, scale, wheel positions, ground clearance and collision fit.
- Exterior view and cockpit view both work; mirrors, lights and wheels are visibly attached and aligned.
- Original Gogo livery and route board; no implied operator affiliation.

### Road and world
- Road has continuous markings, shoulders, intersections and roadside transitions.
- A coherent settlement/service-station cluster is visible from the road, not isolated props floating on a plane.
- Terrain and vegetation have controlled variation and believable scale.
- Every real settlement/road label is backed by verified OSM/source data with required ODbL attribution.
- No floating, buried, duplicated or obviously mis-scaled assets in the showcase route.

### Traffic
- At least multiple vehicle classes follow correct left-hand traffic lanes with stable spacing and orientation.
- No static vehicle lineup masquerading as moving traffic.
- Collision and overtaking behavior are deterministic enough to test.

### Mobile presentation
- HUD and controls use custom styling and pressed/disabled states.
- Controls remain usable at 720p-equivalent landscape and narrow Android aspect ratios.
- No control overlap with essential road visibility; simultaneous steering/throttle/brake input works.

### Quality evidence
- Godot import and headless tests pass.
- A real scene capture is reviewed at target landscape resolution.
- Automated scene checks validate required nodes/assets and report missing assets.
- Android APK export passes. Device testing remains a separate final release gate.
- A compile or APK export alone never closes visual acceptance.

## Work order

1. Integrate and validate the Indian Tourist Bus as the player coach.
2. Replace the single plane/box road with modular road and terrain scenes.
3. Build one high-quality representative Indian highway + village + fuel-stop vertical slice.
4. Replace placeholder HUD/touch controls.
5. Add coherent traffic lanes and moving vehicles.
6. Add audio, weather and day/night after the daytime visual baseline is accepted.
7. Expand map coverage only after the representative vertical slice passes.

Do not start multiplying low-quality props or map kilometres before this vertical slice is accepted.