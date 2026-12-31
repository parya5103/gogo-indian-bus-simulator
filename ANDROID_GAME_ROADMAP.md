# Android Game Roadmap — Phase Gates

The product target is a native Android bus simulator. Browser deployment is not a release target.

## Engine decision
Godot 4 is selected for the native project because it is open-source, supports 3D mobile rendering and has a direct Android export pipeline. The existing Three.js implementation is retained as a reference source for researched map data and gameplay rules, not as the final runtime.

## Phase 1 — Native foundation (baseline delivered; device validation deferred)
- Godot project opens and imports in headless CI.
- Android debug APK exports reproducibly in GitHub Actions.
- Landscape, immersive mode, touch throttle/brake/steering, camera follow and app-focus input reset.
- A basic 3D driving scene boots on Android.
- No final-quality claim until an APK is installed and tested on physical devices.

## Phase 2 — Vehicle and driving simulation
- Replace the blockout bus with a licensed, optimized Indian bus model and proper cockpit.
- Tune mass, inertia, torque curve, transmission, braking, suspension, wheel contact and steering.
- Add mirrors, multiple camera views, dashboard, lights, indicators and audio.
- Unit/integration test deterministic physics and controls.

## Phase 3 — Indian open world
- Import verified OSM roads and real settlement/POI names from existing data, preserving ODbL attribution.
- Build streamed world chunks with terrain, bridges, junctions, lane metadata and Indian left-hand traffic.
- Validate route connectivity, geographic continuity and memory budgets.

## Phase 4 — Traffic and passenger simulation
- AI cars, trucks, buses, overtaking, signals and collision avoidance.
- Bus stops, boarding/alighting, passenger satisfaction and timetable behavior.

## Phase 5 — Career, routes and economy
- Real route missions, terminals, fares, fuel, tolls, service stations, expenses and progression.
- Save/load, garage and fleet management.

## Phase 6 — Art, audio and world atmosphere
- Licensed optimized assets, Indian roadside architecture, vegetation, signs, weather, day/night and spatial audio.
- LODs, occlusion, baked lighting and GPU profiling.

## Phase 7 — Android optimization and release
- Low/mid/high device profiles, thermal and memory budgets, accessibility and settings.
- Physical-device test matrix, crash/performance telemetry, signed AAB and Play Store release checklist.

A phase closes only after its deliverables and automated checks pass. Physical-device-only criteria remain open until a device test is actually performed.
