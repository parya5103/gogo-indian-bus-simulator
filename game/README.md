# Gogo Indian Bus Simulator — Android Native Game

This directory is the native Godot 4 Android game project. The browser prototype at the repository root is legacy/reference material only; it is not the target release.

## Engine and target
- Godot 4.5 stable
- Mobile renderer (Vulkan Mobile where supported; Godot compatibility fallback to be evaluated on target devices)
- Android, landscape, touch-first
- Native APK build from GitHub Actions

## Open in Godot
Open this folder as a Godot project. Main scene: `res://scenes/main.tscn`.

## Current foundation slice
- Native 3D scene and camera
- Procedural placeholder bus body and road
- Touch throttle, brake and steering buttons
- Keyboard input for development
- Bus acceleration, braking, steering and speed HUD
- Clear held controls when Android app loses focus

The placeholder bus and road prove the Android runtime foundation only. They are not final art or final vehicle physics.

## Build
The workflow `.github/workflows/android-native.yml` imports the project, validates it headlessly and exports a debug APK as a GitHub Actions artifact. A signed Play Store AAB requires release signing credentials and will be configured only for a release build.

## World vertical slice (in progress)
- Replaced the flat green blockout world in the Android scene with a locally generated Indian highway environment.
- Added a continuous 900 m three-lane asphalt road, solid edge lines, broken centre markings, gravel shoulders, guardrails and a physical road collision surface.
- Added batched roadside neem-tree silhouettes, distant dry Central Indian ridgelines, route boards naming Indore, Dhar and Barwani, a roadside dhaba, village shop and a gram-seva bus stop.
- Added a dedicated headless scene regression test. The Android export workflow now requires the environment test to pass before packaging.
- This is a first art-direction/geometry slice, not the final 3 km authored route or the final environment art. Terrain elevation, detailed PBR materials, asset-based buildings, road curvature and the player coach integration remain open acceptance items.
