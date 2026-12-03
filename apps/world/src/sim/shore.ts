import { Vector2 } from "three";
import { nearestBank } from "../scene/mapOutlines";
import type { Pond } from "../scene/terrain";

/** Opposite directions use opposite shoulders of the track and meet at its landing. */
export function bathingLane(track: Vector2[], offset: number) {
  return track.map((p, i) => {
    if (!i || i === track.length - 1) return p;
    const tangent = track[i + 1].clone().sub(track[i - 1]).normalize();
    return new Vector2(p.x - tangent.y * offset, p.y + tangent.x * offset);
  });
}

export function bankFrame(pond: Pond, landing: Vector2) {
  if (pond.outline) {
    const b=nearestBank(pond.outline,landing.x,landing.y);
    return {lip:new Vector2(b.x,b.z),normal:new Vector2(b.nx,b.nz),tangent:new Vector2(-b.nz,b.nx),xFace:Math.abs(b.nx)>Math.abs(b.nz)};
  }
  const xFace = Math.abs(Math.abs(landing.x - pond.x) - pond.w / 2) < Math.abs(Math.abs(landing.y - pond.z) - pond.d / 2);
  const normal = xFace ? new Vector2(-Math.sign(landing.x - pond.x), 0) : new Vector2(0, -Math.sign(landing.y - pond.z));
  const lip = landing.clone();
  if (xFace) lip.x = pond.x - normal.x * pond.w / 2;
  else lip.y = pond.z - normal.y * pond.d / 2;
  return { lip, normal, tangent: new Vector2(-normal.y, normal.x), xFace };
}

/** Find the ground at a given water depth along the sloping, triangulated pond margin. */
export function wadingPoint(pond: Pond, landing: Vector2, spread: number, depth: number, water: number, height: (x: number, z: number) => number) {
  const { lip, normal, tangent } = bankFrame(pond, landing);
  const start = lip.clone().addScaledVector(tangent, spread);
  // Keep the transect on this face even where a trail approaches near a corner.
  if (pond.outline) {
    const b=nearestBank(pond.outline,start.x,start.y); start.set(b.x,b.z); normal.set(b.nx,b.nz);
  } else if (normal.x) start.y = Math.max(pond.z - pond.d / 2 + 3, Math.min(pond.z + pond.d / 2 - 3, start.y));
  else start.x = Math.max(pond.x - pond.w / 2 + 3, Math.min(pond.x + pond.w / 2 - 3, start.x));
  const target = water - depth;
  let near = -2, far = 9;
  for (let i = 0; i < 11; i++) {
    const mid = (near + far) / 2;
    if (height(start.x + mid * normal.x, start.y + mid * normal.y) > target) near = mid;
    else far = mid;
  }
  return start.addScaledVector(normal, (near + far) / 2);
}
