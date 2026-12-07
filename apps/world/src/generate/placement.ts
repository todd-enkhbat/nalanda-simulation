import * as THREE from "three";
import type { MonasteryPlan, Structure } from "./structures";

type Frame = Pick<Structure, "x" | "z" | "rot">;

export function toWorld(s: Frame, x: number, z: number) {
  const r = s.rot * Math.PI / 180;
  return new THREE.Vector2(s.x + x * Math.cos(r) + z * Math.sin(r), s.z - x * Math.sin(r) + z * Math.cos(r));
}

export function toLocal(s: Frame, x: number, z: number) {
  const r = s.rot * Math.PI / 180, dx = x - s.x, dz = z - s.z;
  return new THREE.Vector2(dx * Math.cos(r) - dz * Math.sin(r), dx * Math.sin(r) + dz * Math.cos(r));
}

/** Horizontal bearing surfaces in the monastery's ground-floor circulation space. */
export interface Tread {
  x: number;
  width: number;
  depth: number;
  bottom: number;
  top: number;
}

export function monasteryTreads(hallFront: number, courtEdge: number, gate: number, floor: number, court: number): Tread[] {
  const treads: Tread[] = [];
  const count = Math.ceil(floor / 0.2);
  for (let i = 0; i < count; i++) {
    treads.push({ x: hallFront - (count - i - 0.5) * 0.32, width: 0.32, depth: gate + 2.4, bottom: 0, top: (i + 1) / count * floor });
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 2; i++) {
      treads.push({ x: side * (courtEdge - 0.175 - i * 0.35), width: 0.35, depth: gate - 0.2, bottom: court, top: court + (floor - court) * (2 - i) / 3 });
    }
  }
  return treads;
}

export function monasteryFloor(p: MonasteryPlan, x: number, z: number): number | undefined {
  for (const tread of p.treads) {
    if (Math.abs(x - tread.x) <= tread.width / 2 && Math.abs(z) <= tread.depth / 2) return tread.top;
  }
  if (Math.abs(x) <= p.hx && Math.abs(z) <= p.hz) {
    return Math.abs(x) < p.court.x && Math.abs(z) < p.court.z ? p.COURT : p.L0;
  }
  if (x >= p.hallFront && x < -p.hx && Math.abs(z) <= p.hallWidth / 2) return p.L0;
}
