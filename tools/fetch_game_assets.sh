#!/usr/bin/env bash
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
VEHICLES="$ROOT/game/assets/vehicles"
WORLD="$ROOT/game/assets/environment"
mkdir -p "$VEHICLES" "$WORLD"

fetch_glb() {
  local url="$1"
  local destination="$2"
  echo "Fetching CC0 asset: $url"
  curl --fail --location --retry 3 --retry-delay 2 --connect-timeout 20 "$url" -o "$destination"
  python3 - "$destination" <<'PY'
import pathlib, sys
p = pathlib.Path(sys.argv[1])
data = p.read_bytes()
if len(data) < 64 or data[:4] != b"glTF":
    raise SystemExit(f"Invalid GLB download: {p} ({len(data)} bytes)")
print(f"Validated GLB: {p.name} ({len(data):,} bytes)")
PY
}

# Tevy CC0 city bus includes separate wheel and steering meshes; LOD1/2 are
# selected for a mobile traffic budget. URLs are pinned to immutable v1.
fetch_glb "https://tevy.dev/models/city-bus/v1/lod1.glb" "$VEHICLES/city_bus_lod1.glb"
fetch_glb "https://tevy.dev/models/city-bus/v1/lod2.glb" "$VEHICLES/city_bus_lod2.glb"

# Mint CC0 1.0 Indian and roadside environment models; all GLBs contain textures.
fetch_glb "https://mint.gg/free-3d-models/download/indian-tourist-bus.glb" "$VEHICLES/indian_tourist_bus.glb"
fetch_glb "https://mint.gg/free-3d-models/download/indian-state-transport-bus.glb" "$VEHICLES/indian_state_transport_bus.glb"
fetch_glb "https://mint.gg/free-3d-models/download/indian-auto-rickshaw.glb" "$VEHICLES/indian_auto_rickshaw.glb"
fetch_glb "https://mint.gg/free-3d-models/download/indian-decorated-truck.glb" "$VEHICLES/indian_decorated_truck.glb"
fetch_glb "https://mint.gg/free-3d-models/download/indian-bus-stand.glb" "$WORLD/indian_bus_stand.glb"
fetch_glb "https://mint.gg/free-3d-models/download/highway-truck-stop.glb" "$WORLD/highway_truck_stop.glb"
fetch_glb "https://mint.gg/free-3d-models/download/indian-village-house.glb" "$WORLD/indian_village_house.glb"
fetch_glb "https://mint.gg/free-3d-models/download/indian-village-scene.glb" "$WORLD/indian_village_scene.glb"
