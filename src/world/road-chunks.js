// Axis-aligned road bounds are cheap to test and keep distant geometry out
// of the active render chunk. A long road crossing the radius is retained.
export function segmentsNearPoint(segments, x, z, radius) {
  if (!Array.isArray(segments) || !Number.isFinite(x) || !Number.isFinite(z) || !(radius >= 0)) return [];
  const radiusSq = radius * radius;
  return segments.filter((segment) => {
    if (!Array.isArray(segment?.points) || segment.points.length < 2) return false;
    let minX = Infinity, minZ = Infinity, maxX = -Infinity, maxZ = -Infinity;
    for (const point of segment.points) {
      if (!Array.isArray(point) || !Number.isFinite(point[0]) || !Number.isFinite(point[1])) continue;
      minX = Math.min(minX, point[0]); maxX = Math.max(maxX, point[0]);
      minZ = Math.min(minZ, point[1]); maxZ = Math.max(maxZ, point[1]);
    }
    if (!Number.isFinite(minX)) return false;
    const dx = x < minX ? minX - x : x > maxX ? x - maxX : 0;
    const dz = z < minZ ? minZ - z : z > maxZ ? z - maxZ : 0;
    return dx * dx + dz * dz <= radiusSq;
  });
}
