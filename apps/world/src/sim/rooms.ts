import type { Structure } from "../generate/structures";
import { toWorld } from "../generate/placement";

/** An authored teaching group along the sheltered western aisle, clear of the post line. */
export function lessonBay(s: Structure) {
  const ring = s.plan!.ring;
  const x = -ring.x,
    z = -ring.z * 0.43;
  return {
    visitor: toWorld(s, x - 0.32, z - 1.8),
    fellow: toWorld(s, x + 0.66, z - 0.08),
    teacher: toWorld(s, x - 0.38, z + 1.65),
    vessel: toWorld(s, x + 0.37, z + 1.19),
    entry: toWorld(s, x, 0),
  };
}

export function cellId(place: string, level: number, index: number) {
  return (
    place.replace("place:", "") +
    "/floor-" +
    (level + 1) +
    "/cell-" +
    (index + 1)
  );
}
export function cellView(s: Structure, level: number, i: number) {
  const p = s.plan!;
  const door = p.doors[i];
  const offset = Math.min(2.2, p.cellDepth / 2 + 0.8);
  const eye = toWorld(s, door.x - door.nx * offset, door.z - door.nz * offset);
  const target = toWorld(s, door.x + door.nx, door.z + door.nz);
  return {
    eye: [eye.x, p.floors[level] + 1.6, eye.y] as [number, number, number],
    angles: [0, Math.atan2(eye.x - target.x, eye.y - target.y)] as [
      number,
      number,
    ],
  };
}
export function cellAt(s: Structure, x: number, y: number, z: number) {
  const p = s.plan;
  if (!p) return null;
  let level = p.floors.length - 1;
  while (level >= 0 && p.floors[level] > y - 1.35) level--;
  if (level < 0) return null;
  const i = p.doors.findIndex((d) => {
    const dx = x - d.x,
      dz = z - d.z;
    const inward = -(dx * d.nx + dz * d.nz),
      across = Math.abs(dx * d.nz - dz * d.nx);
    return inward > 0.55 && inward < p.cellDepth + 1.2 && across < d.w / 2;
  });
  return i < 0 ? null : { level, index: i, id: cellId(s.id, level, i) };
}
