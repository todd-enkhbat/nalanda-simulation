import { Vector2 } from "three";
import type { MonasteryPlan } from "../generate/structures";

/** The southwest stair occupies the west gallery centreline. Follow the open aisle. */
export function clearGalleryStair(plan: Pick<MonasteryPlan, "ring" | "galleryStair">, path: Vector2[]) {
  const {north,south,east,courtWall} = plan.galleryStair;
  const west = -plan.ring.x, aisle = plan.galleryStair.aisle ?? (east + courtWall) / 2;
  // Shift before either end of the flight, beyond its corner and the resident's shoulder.
  const stops = [north-1.2,north-0.4,south+0.4,south+1.2];
  const at = (z: number) => {
    const lead = Math.max(0,Math.min(1,(z-stops[0])/0.8,(stops[3]-z)/0.8));
    return new Vector2(west + (aisle-west)*lead,z);
  };
  const out: Vector2[] = [];
  for (let i = 0; i < path.length; i++) {
    const point = path[i],prev = path[i-1];
    if (Math.abs(point.x-west) > 0.01) { out.push(point); continue; }
    if (prev && Math.abs(prev.x-west) <= 0.01) {
      const crossed = stops.filter(z => z > Math.min(prev.y,point.y) && z < Math.max(prev.y,point.y));
      if (point.y < prev.y) crossed.reverse();
      for (const z of crossed) out.push(at(z));
    }
    out.push(at(point.y));
  }
  // Round the southwest corner into the aisle before the projecting fabric of the adjoining range.
  const result: Vector2[] = [];
  for (const [i,p] of out.entries()) {
    const a = out[i - 1], b = out[i + 1];
    if (a && b && Math.abs(p.x-west) < 0.01 && Math.abs(p.y-plan.ring.z) < 0.01) {
      const turn = Math.min(1.25, a.distanceTo(p)/2, b.distanceTo(p)/2);
      if (turn > 0) result.push(p.clone().lerp(a, turn/a.distanceTo(p)),p.clone().lerp(b, turn/b.distanceTo(p)));
      else result.push(p);
    } else result.push(p);
  }
  return result;
}
