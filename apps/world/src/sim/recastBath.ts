import { init, NavMeshQuery } from "recast-navigation";
import { generateSoloNavMesh } from "recast-navigation/generators";
import type { WalkingSurface, Waypoint } from "./bathingRoute";

/** The pilot is a single walkable corridor. A rejected bake leaves the existing ground route in service. */
export async function bakeBathPath(surface: WalkingSurface): Promise<Waypoint[] | null> {
  await init();
  const bake = generateSoloNavMesh(surface.positions, surface.indices, {
    cs: 0.22, ch: 0.1, walkableHeight: 16, walkableClimb: 3, walkableRadius: 2,
    walkableSlopeAngle: 38, minRegionArea: 1, mergeRegionArea: 4,
  });
  if (!bake.success) return null;
  const query = new NavMeshQuery(bake.navMesh);
  try {
    const point = ([x, y, z]: [number, number, number]) => ({ x, y, z });
    const result = query.computePath(point(surface.start), point(surface.end));
    if (!result.success || result.path.length < 2) return null;
    const first = result.path[0], last = result.path[result.path.length - 1];
    if (Math.hypot(first.x - surface.start[0], first.z - surface.start[2]) > 1.5 ||
        Math.hypot(last.x - surface.end[0], last.z - surface.end[2]) > 1.5) return null;
    return [[surface.start[0], surface.start[2]], ...result.path.map(({x, z}): Waypoint => [x, z]), [surface.end[0], surface.end[2]]];
  } finally {
    query.destroy();
    bake.navMesh.destroy();
  }
}
