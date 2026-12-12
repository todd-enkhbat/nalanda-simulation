import { Vector3 } from "three";

/** Replace chords through the masonry with an arc on the nearer side.
 * Routes are prepared once at schedule construction, before distance and
 * heading are sampled. The small clearance allows for the passing gesture. */
export function clearWell(points: Vector3[], x: number, z: number, floor: number) {
  const radius = 2.04,
    clearance = 1.92;
  let result: Vector3[] | undefined;
  for (let i = 0; i < points.length; i++) {
    const next = points[i];
    const d = Math.hypot(next.x - x, next.z - z);
    const low = next.y < floor + 1;
    const t = Math.atan2(next.z - z, next.x - x);
    const end = low && d < radius ? new Vector3(x + Math.cos(t) * radius, next.y, z + Math.sin(t) * radius) : next;
    const start = result?.at(-1) ?? points[i - 1];
    if (start && low && start.y < floor + 1) {
      const dx = end.x - start.x,
        dz = end.z - start.z;
      const f = Math.max(0, Math.min(1, ((x - start.x) * dx + (z - start.z) * dz) / (dx * dx + dz * dz || 1)));
      if ((start.x + dx * f - x) ** 2 + (start.z + dz * f - z) ** 2 < clearance ** 2) {
        result ??= points.slice(0, i);
        const a = Math.atan2(start.z - z, start.x - x);
        const sweep = Math.atan2(Math.sin(t - a), Math.cos(t - a));
        const n = Math.ceil(Math.abs(sweep) / 0.54);
        for (let j = 1; j < n; j++) {
          const b = a + (sweep * j) / n;
          result.push(new Vector3(x + radius * Math.cos(b), floor, z + radius * Math.sin(b)));
        }
      }
    }
    if (end !== next) result ??= points.slice(0, i);
    result?.push(end);
  }
  return result ?? points;
}
