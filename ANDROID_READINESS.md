# Android Readiness Audit

Audit date: 2026-12-26
Scope: Phase 1 — foundation and Android-first readiness.
Audited base: `b54f855bb083835cec0f2e780170e161db02236a`.

## Decision

Keep the existing Three.js + Vite implementation for the current milestone. Do not migrate to Unity, Unreal or Godot without a measured prototype proving that the current renderer cannot meet the target. A native Android package is not present yet; the project is currently a browser game, not an installable Android game.

The next packaging candidate is Capacitor Android, but it is **not approved for production use yet**. First prove WebGL compatibility, lifecycle handling, local/offline asset loading, safe-area layout, touch input, audio unlock and memory/performance on an Android device. A WebView wrapper does not by itself make a browser game equivalent to a native simulator.

## Verified repository facts

- Runtime: Three.js 0.181.x, Vite 7.x, native JavaScript ES modules.
- Rendering: WebGLRenderer; device quality is selected from browser hints (device memory, hardware concurrency and viewport width).
- Input: touch controls and keyboard controls are wired in the existing runtime.
- Map: runtime loads OSM-derived regional data; generated tile files are not yet wired to runtime.
- Critical vehicle GLB is loaded from a remote CDN with a procedural fallback. This means the visual bus asset is not currently guaranteed to work offline.
- The main game loop is in `src/main.js`; it runs continuously through requestAnimationFrame. The current loop has no explicit app-background pause/resume policy.
- Resize currently updates camera aspect and renderer size, but does not recalculate the renderer pixel ratio.
- CSS uses fixed viewport sizing and has no explicit Android display cutout / safe-area inset handling.
- No Capacitor dependency/configuration, Android project, PWA manifest, service worker or installable APK/AAB workflow was found in the audited root/package configuration.
- Existing CI and Playwright smoke tests verify a desktop Chromium WebGL path using SwiftShader and six viewport widths. The smoke test deliberately stubs map data and the remote bus model, so it does not prove full-world loading or Android hardware performance.

## Phase 1 gaps (must close before world-content expansion)

1. **Android runtime proof:** build a minimal Android WebView/Capacitor proof package and verify WebGL context creation, touch input, orientation changes, app pause/resume and returning from Android recents.
2. **Lifecycle safety:** pause simulation/render work when the app is backgrounded; clear held touch/keyboard inputs; reset frame delta on resume so the bus cannot jump after a long suspension.
3. **Viewport and cutouts:** support dynamic viewport sizing, display cutouts, gesture/navigation areas and landscape orientation. Keep controls reachable without overlapping system UI.
4. **Asset availability:** move critical runtime assets away from unversioned/third-party-only remote dependencies after license and size checks. Preserve tested fallbacks.
5. **Offline/startup contract:** define which app shell, map data and assets must be bundled and which may stream; show recoverable loading/error states.
6. **Performance instrumentation:** capture device model, Android version, WebView/Chrome version, GPU, resolution, FPS/frame-time percentiles, memory proxy, startup time and thermal behavior.
7. **Real-device gate:** test at least one low/mid-range Android phone and one stronger phone in portrait and landscape. Browser viewport emulation is not a substitute.

## Proposed implementation order

- A. Add lifecycle and safe-area behavior with regression tests.
- B. Add a reproducible Android wrapper proof-of-concept on a separate branch; do not replace the browser build.
- C. Run Android emulator smoke checks in CI if the runner is reliable and affordable.
- D. Validate on physical Android devices; document measured results.
- E. Decide whether to retain Three.js/WebView or prototype an alternative engine only if measurements show a clear blocker.

## Exit criteria for Phase 1

Phase 1 is **not complete** until:
- existing Node tests, production build and browser smoke pass;
- Android package builds reproducibly from GitHub Actions;
- app lifecycle, orientation, safe areas and touch controls pass Android smoke checks;
- physical-device performance is measured and documented;
- no unsupported claim is made that browser emulation proves Android readiness.

## Known limitation

No physical Android device is connected to this GitHub workflow. Until a physical-device test is run, real-device FPS, memory, thermals and touch feel remain unverified. Do not mark Phase 1 complete based only on browser automation.
