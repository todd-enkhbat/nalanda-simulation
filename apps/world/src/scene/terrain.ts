import * as THREE from "three";
import type { Structure } from "../generate/structures";
import { demAt, DEM_REF } from "./dem";

/**
 * The land around the precinct: a flat built area, gently undulating fields beyond it, the tanks (ponds),
 * and a beaten-earth avenue along the passage between the monastery row and the temple row.
 *
 * Evidence: "more than 10 great pools near the monastery, used for daily bathing" with blue lotus
 * (Xuanzang/Huili, attested); a pond west of Temple 3 (ASI, attested); mango groves (attested).
 * Positions and sizes of the pools other than the western one are conjecture — they are atmosphere.
 */

export interface Pond { x: number; z: number; w: number; d: number; certainty: "attested" | "conjecture"; note: string }
export const PONDS: Pond[] = [
  { x: -165, z: 0, w: 80, d: 120, certainty: "attested", note: "A pond west of Temple 3 (ASI); its extent is conjecture." },
  { x: 245, z: -140, w: 130, d: 70, certainty: "conjecture", note: "One of 'more than ten great pools' (Xuanzang)." },
  { x: 40, z: 150, w: 110, d: 60, certainty: "conjecture", note: "One of 'more than ten great pools' (Xuanzang)." },
  { x: -170, z: -430, w: 90, d: 70, certainty: "conjecture", note: "One of 'more than ten great pools' (Xuanzang)." },
];
export const WATER_Y = -0.5;
const POND_FLOOR = -1.6;

function hash(i: number, j: number) {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x: number, z: number) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j;
  const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  const a = hash(i, j), b = hash(i + 1, j), c = hash(i, j + 1), d = hash(i + 1, j + 1);
  return (a * (1 - su) + b * su) * (1 - sv) + (c * (1 - su) + d * su) * sv;
}

/** Built-up precinct: flat. Rectangle in world coords covering the excavated area plus a margin. */
const SITE = { x0: -120, x1: 210, z0: -580, z1: 60 };

/** Signed distance (metres, negative inside) to a pond's rectangle. */
function pondDist(p: Pond, x: number, z: number) {
  const dx = Math.abs(x - p.x) - p.w / 2, dz = Math.abs(z - p.z) - p.d / 2;
  return Math.max(dx, dz);
}

export function pondAt(x: number, z: number) {
  return PONDS.find((p) => pondDist(p, x, z) < 0);
}

/** Ground height at (x, z). */
export function terrain(x: number, z: number) {
  // distance outside the flat precinct, for a smooth rise into the fields
  const ox = Math.max(SITE.x0 - x, 0, x - SITE.x1), oz = Math.max(SITE.z0 - z, 0, z - SITE.z1);
  const out = Math.hypot(ox, oz);
  const fade = THREE.MathUtils.smoothstep(out, 0, 60);
  // real relief from SRTM outside the precinct (clamped: villages and tree canopy read as bumps), plus fine noise
  const real = THREE.MathUtils.clamp(demAt(x, z) - DEM_REF, -4, 6);
  let h = fade * (real * 0.9 + 0.5 * (vnoise(x / 23, z / 23) - 0.5));
  // tanks: stepped banks (ghats) 3 m wide down to the floor
  for (const p of PONDS) {
    const d = pondDist(p, x, z);
    if (d < 4) {
      const t = THREE.MathUtils.clamp(-d / 4, 0, 1); // 0 at the rim, 1 at 4 m inside
      const stepped = Math.floor(t * 5) / 5; // five steps down
      h = THREE.MathUtils.lerp(Math.min(h, 0.1), POND_FLOOR, stepped);
      if (d < 0) h = Math.min(h, THREE.MathUtils.lerp(0.1, POND_FLOOR, stepped));
    }
  }
  return h;
}

/** A polyline down the middle of the passage between the monastery row and the temple row. */
export function avenue(structures: Structure[]): [number, number][] {
  const east = structures
    .filter((s) => /monastery-(1|4|5|6|7|8|9|10|11|12)$/.test(s.id))
    .sort((a, b) => b.z - a.z);
  // the monastery west fronts (entrance halls) stand ~42 m west of each centre; the passage centre ~14 m beyond
  const pts = east.map((s) => [s.x - 56, s.z] as [number, number]);
  if (pts.length) pts.unshift([pts[0][0] - 4, pts[0][1] + 40]);
  return pts;
}

/** Distance from (x, z) to a polyline. */
export function distToLine(pts: [number, number][], x: number, z: number) {
  let best = Infinity;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const vx = bx - ax, vz = bz - az, t = THREE.MathUtils.clamp(((x - ax) * vx + (z - az) * vz) / (vx * vx + vz * vz), 0, 1);
    best = Math.min(best, Math.hypot(x - ax - vx * t, z - az - vz * t));
  }
  return best;
}

/** Footprints of the structures (world-space oriented boxes) for keeping grass and trees off them. */
export function footprints(structures: Structure[], margin = 1.5) {
  return structures.map((s) => {
    const bb = new THREE.Box3();
    for (const m of s.states.standing) {
      m.geometry.computeBoundingBox();
      bb.union(m.geometry.boundingBox!);
    }
    const r = (s.rot * Math.PI) / 180;
    return { s, bb, c: Math.cos(r), sn: Math.sin(r), margin };
  });
}
export type Footprint = ReturnType<typeof footprints>[number];

export function insideFootprint(fp: Footprint[], x: number, z: number) {
  for (const f of fp) {
    const dx = x - f.s.x, dz = z - f.s.z;
    // world → local (three.js rotation about +y by r)
    const lx = dx * f.c - dz * f.sn, lz = dx * f.sn + dz * f.c;
    if (lx > f.bb.min.x - f.margin && lx < f.bb.max.x + f.margin && lz > f.bb.min.z - f.margin && lz < f.bb.max.z + f.margin) return true;
  }
  return false;
}
