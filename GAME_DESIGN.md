# Game Design Baseline — Gogo Indian Bus Simulator

## Player fantasy
Drive Indian intercity and rural bus routes through recognizable Madhya Pradesh roads, settlements and roadside services. Geographic grounding makes the world believable; missions and economy create repeatable play.

## Initial region
- Start: Indore.
- First connected expansion target: Ujjain, Dewas, Khargone and Barwani corridor, limited to verified OSM data and actual road connectivity.
- Names, road numbers, fuel operators and POIs appear only when present in source data.
- Future regions are not promised until tile coverage and route continuity are validated.

## Core gameplay loop
1. Choose bus and route/mission.
2. Review destination, distance, expected duration, stops and reward.
3. Drive while managing speed, fuel and vehicle condition.
4. Stop at mapped bus stops to board/drop simulated passengers.
5. Refuel or repair only at valid mapped locations.
6. Complete route, receive fare/reward and update progression.
7. Unlock vehicles/routes through transparent career progression.

## Driving model
- Forward, neutral and reverse gears.
- Speed-sensitive steering.
- Throttle, brake and handbrake; clutch/manual transmission can be a later option.
- Suspension and wheel animation tied to physics.
- Indicators, headlights, brake lights, horn, mirrors and cockpit camera.
- Collision damage and fuel use; avoid punitive systems until handling is reliable.

## World simulation
- Left-hand traffic and left-side lane conventions.
- AI follows road graph and obeys signals/speed classes.
- Traffic density scales by device quality and road class.
- Pedestrians only in authored safe zones; never spawn across active carriageways.
- Weather/day-night must preserve fair visibility.
- Buildings, vegetation, bridges and roadside props conform to terrain and road clearance.

## Mission types
- Intercity passenger service.
- Rural village shuttle.
- Scheduled-stop challenge.
- Night route.
- Fuel-efficient trip.
- Safe-driving / no-damage challenge.
All mission endpoints and paths must connect to the real road graph.

## Mobile controls
- Steering control, accelerator, brake and handbrake.
- Gear selector and camera toggle.
- Horn, indicators and headlights.
- Thumb-sized touch targets and browser safe-area support.
- Keyboard controls remain for desktop QA.

## Save data
Versioned schema includes player position/heading, selected bus, fuel, damage, currency, unlocked content, completed missions and settings. Save at safe checkpoints; migrations are required before schema changes.

## Acceptance criteria for a playable milestone
- App loads valid spawn tile and renders a drivable 3D bus.
- User can accelerate, brake, reverse, steer and change camera.
- Road network has connected paths and real names where mapped.
- AI traffic can run without blocking player movement.
- User can reach a mapped settlement and complete a basic passenger mission.
- Fuel/refuel works only with mapped fuel POIs.
- Tile failure does not crash or erase the playable world.
- OSM attribution is visible.
- Unit tests, data validation, CI build and mobile browser smoke test pass.

## Explicit non-goals for first release
- Infinite 1:1 India map.
- Fully reconstructed every building.
- Real operator branding without permission.
- Online multiplayer or live real-world traffic.
- Claiming map coverage is complete when source coverage is incomplete.
