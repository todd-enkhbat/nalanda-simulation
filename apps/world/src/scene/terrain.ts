import { tanks, villageCore, bounds, signedDistance, type Point } from "./mapOutlines";
import * as THREE from "three";
import { buildStructures, type Structure } from "../generate/structures";
import { farSurface } from "./farTerrain";
import { demAt, DEM_REF } from "./dem";

/**
 * The land around the precinct: a flat built area, gently undulating fields beyond it, the tanks (ponds),
 * and a beaten-earth avenue along the passage between the monastery row and the temple row.
 *
 * Evidence: "more than 10 great pools near the monastery, used for daily bathing" with blue lotus
 * (Xuanzang/Huili, attested); a pond west of Temple 3 (ASI, attested); mango groves (attested).
 * Positions and sizes of the pools other than the western one are conjecture — they are atmosphere.
 */

export interface Pond { outline?: Point[]; x: number; z: number; w: number; d: number; certainty: "attested" | "conjecture"; note: string }
// An illustrative bank around the existing west-pool anchor. The eastern straight
// reach preserves the landing. These vertices are design coordinates in metres.
const westernBank: Point[] = [[-125,-38],[-125,22],[-128,34],[-134,43],[-139,51],
  [-150,57],[-162,60],[-171,59],[-180,55],[-184,48],[-194,42],[-200,34],
  [-204,20],[-202,7],[-205,-4],[-204,-17],[-199,-29],[-198,-39],[-188,-47],
  [-178,-55],[-164,-60],[-151,-58],[-142,-54],[-132,-51],[-127,-44]];
export const PONDS: Pond[] = [
  { ...bounds(westernBank), outline: westernBank, certainty: "attested", note: "A pond west of Temple 3 (ASI); its extent is conjecture." },
  ...["115310970", "115310937", "115310991", "115310964", "115310910"].map(id => {
    const outline = tanks.get("way/"+id)!;
    return { ...bounds(outline), outline, certainty: "conjecture" as const,
      note: "Modern OSM water outline (way/"+id+"). Its extent in the inhabited period is conjectural." };
  }),
];
export const WATER_Y = -0.5;
/** Illustrative seasonal stage relative to the dry landing, in metres. */
export function waterStage(day:number) {
  return WATER_Y + .30 * Math.exp(-(((day-235)/62)**2));
}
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

/** Built-up precinct (world coords covering the excavated area plus a margin). Outside it: real relief and fields. */
const SITE = { x0: -120, x1: 210, z0: -580, z1: 60 };

/** Signed distance (metres, negative inside) to the modelled bank. */
export function pondDist(p: Pond, x: number, z: number) {
  const dx = Math.abs(x - p.x) - p.w / 2, dz = Math.abs(z - p.z) - p.d / 2;
  return p.outline ? signedDistance(p.outline,x,z) : Math.max(dx,dz);
}

export function nearPond(p: Pond, x: number, z: number, margin: number) {
  return Math.abs(x-p.x) <= p.w/2+margin && Math.abs(z-p.z) <= p.d/2+margin;
}
export function pondRing(p: Pond): Point[] {
  return p.outline ?? [[p.x-p.w/2,p.z-p.d/2],[p.x+p.w/2,p.z-p.d/2],[p.x+p.w/2,p.z+p.d/2],[p.x-p.w/2,p.z+p.d/2]];
}
export function pondAt(x: number, z: number) {
  return PONDS.find((p) => nearPond(p,x,z,0) && pondDist(p, x, z) < 0);
}

/* Building pads: the ground is levelled round every structure and along the avenue; relief only further off. */
interface Pad { x: number; z: number; c: number; sn: number; x0: number; x1: number; z0: number; z1: number }
let PADS: Pad[] | null = null;
let AV: [number, number][] = [];
function pads() {
  if (PADS) return PADS;
  const ss = buildStructures();
  AV = avenue(ss);
  PADS = ss.map((s) => {
    const bb = new THREE.Box3();
    for (const m of s.states.standing) { m.geometry.computeBoundingBox(); bb.union(m.geometry.boundingBox!); }
    const r = (s.rot * Math.PI) / 180;
    return { x: s.x, z: s.z, c: Math.cos(r), sn: Math.sin(r), x0: bb.min.x, x1: bb.max.x, z0: bb.min.z, z1: bb.max.z };
  });
  return PADS;
}
/** Distance (m) from (x, z) to the nearest levelled area (0 inside a footprint or on the avenue). */
export function padDist(x: number, z: number) {
  let best = Infinity;
  for (const f of pads()) {
    const dx = x - f.x, dz = z - f.z;
    const lx = dx * f.c - dz * f.sn, lz = dx * f.sn + dz * f.c;
    const ox = Math.max(f.x0 - lx, 0, lx - f.x1), oz = Math.max(f.z0 - lz, 0, lz - f.z1);
    best = Math.min(best, Math.hypot(ox, oz));
    if (best === 0) return 0;
  }
  return Math.min(best, distToLine(AV, x, z) - 4);
}

/** Field parcels outside the precinct: id, a stable random value, and distance to the parcel edge (the bund). */
export function parcelAt(x: number, z: number) {
  // parcels run roughly with the cardinal directions, slightly skewed, 28–55 m
  const u = x * 0.996 + z * 0.087, v = -x * 0.087 + z * 0.996;
  const row = Math.floor(v / 38);
  const shift = hash(row, 7) * 40;
  const w = 30 + hash(row, 3) * 25;
  const col = Math.floor((u + shift) / w);
  const fu = (u + shift) / w - col, fv = v / 38 - row;
  const edge = Math.min(fu * w, (1 - fu) * w, fv * 38, (1 - fv) * 38);
  return { id: col * 7919 + row, r: hash(col, row), edge };
}

/** How far (m) a point lies outside the precinct rectangle. */
export function outsideSite(x: number, z: number) {
  const ox = Math.max(SITE.x0 - x, 0, x - SITE.x1), oz = Math.max(SITE.z0 - z, 0, z - SITE.z1);
  return Math.hypot(ox, oz);
}

/** Ground height at (x, z). */
export function terrain(x: number, z: number) {
  const out = outsideSite(x, z);
  const fade = THREE.MathUtils.smoothstep(out, 0, 80);
  // Buildings share a local vertical datum. Keep a continuous alluvial surface across
  // the precinct so future building outlines do not sculpt terraces into earlier years.
  const level = THREE.MathUtils.smoothstep(out, 0, 32);
  const swell = 1.1 * (vnoise(x / 90, z / 90) - 0.5) + 0.35 * (vnoise(x / 23, z / 23) - 0.5);
  let h = swell * (0.6 + 0.4 * fade);
  // real relief from SRTM outside the precinct (villages and tree canopy read as bumps, so clamped)
  const real = THREE.MathUtils.clamp(demAt(x, z) - DEM_REF, -6, 9);
  h += fade * real;
  // fields: each parcel levelled a little differently, with a low earthen bund round it
  if (out > 60) {
    const f = parcelAt(x, z);
    const k = THREE.MathUtils.smoothstep(out, 60, 120);
    h += k * ((f.r - 0.5) * 0.35 + 0.32 * Math.max(0, 1 - f.edge / 1.1));
  }
  h *= level;
  // tanks: earth dug from each tank heaped in a low embankment round it, then stepped banks (ghats) down to the floor
  for (const p of PONDS) {
    if (!nearPond(p,x,z,30)) continue;
    const d = pondDist(p, x, z);
    if (d > 0 && d < 30) h += 1.8 * Math.exp(-(((d - 11) / 6) ** 2)) * THREE.MathUtils.smoothstep(padDist(x, z), 2, 12);
    if (d < 8) {
      // A level lip contains the water even where today's DEM descends below the tank.
      const bank = THREE.MathUtils.smoothstep(d, 0, 8);
      const stepped = Math.floor(THREE.MathUtils.clamp(-d / 4, 0, 1) * 5) / 5;
      h = THREE.MathUtils.lerp(THREE.MathUtils.lerp(0.1, POND_FLOOR, stepped), h, bank);
    }
  }
  return h;
}

/** The ground mesh (Landscape: 2400 m square, 600 cells, centred on (40, −260)) samples terrain() at 4 m; things laid
 *  flat on the ground (paths) follow the mesh's own triangles so they neither sink into it nor float above it. */
export const GROUND = { x0: 40 - 1200, z0: -260 - 1200, cell: 4, n: 600 };
const groundVertices = new Float32Array((GROUND.n + 1) ** 2).fill(NaN);
export function groundVertex(ix: number, iz: number) {
  const k = iz * (GROUND.n + 1) + ix;
  if (Number.isNaN(groundVertices[k])) groundVertices[k] = terrain(GROUND.x0 + ix * GROUND.cell, GROUND.z0 + iz * GROUND.cell);
  return groundVertices[k];
}

export function meshHeight(x: number, z: number) {
  const u = (x - GROUND.x0) / GROUND.cell, v = (z - GROUND.z0) / GROUND.cell;
  const far = farSurface(x, z);
  if (u < 0 || v < 0 || u > GROUND.n || v > GROUND.n) return far ?? terrain(x, z);
  const ix = Math.min(Math.floor(u), GROUND.n - 1), iz = Math.min(Math.floor(v), GROUND.n - 1);
  const fu = u - ix, fv = v - iz;
  const b = groundVertex(ix, iz + 1), d = groundVertex(ix + 1, iz);
  const h = fu + fv <= 1
    ? (1 - fu - fv) * groundVertex(ix, iz) + fu * d + fv * b
    : (fu + fv - 1) * groundVertex(ix + 1, iz + 1) + (1 - fu) * b + (1 - fv) * d;
  return Math.max(h, far ?? -Infinity);
}

/** A polyline down the middle of the passage between the monastery row and the temple row. */
export function avenue(structures: Structure[]): [number, number][] {
  const east = structures
    .filter((s) => /monastery-(1|4|6|7|8|9|10|11|12)$/.test(s.id))
    .sort((a, b) => b.z - a.z);
  // the monastery west fronts (entrance halls) stand ~42 m west of each centre; the passage centre ~14 m beyond
  const pts = east.map(s => {
    const front=(s.plan?.front ?? -42)-14;
    const r=s.rot*Math.PI/180;
    return [s.x+front*Math.cos(r),s.z-front*Math.sin(r)] as [number,number];
  });
  // the south end stops short of Monastery 1A's entrance steps (its front lies ~35 m north of its centre)
  if (pts.length) pts.unshift([pts[0][0] - 4, pts[0][1] + 7]);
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

/** Villages round the monastery (OpenStreetMap place nodes, local metres). Xuanzang: the king remitted the revenues
 *  of about 100 villages for its upkeep; Yijing: more than 200 villages. The villages' sites are today's. */
export const VILLAGES: { name: string; x: number; z: number; size: number; core?: Point[]; outline?: Point[] }[] = [
  { name: "Baragaon", ...villageCore("115310950",116,-760), size: 40 }, { name: "Bhagwanpur", x: -1243, z: -983, size: 28 }, { name: "Kapatia", ...villageCore("115311018",257,420), size: 26 },
  { name: "Nona", x: 328, z: 1420, size: 24 }, { name: "Saril Chak", x: 914, z: 122, size: 22 }, { name: "Madhopur", x: -1908, z: 2433, size: 24 },
  { name: "Gobindpur", x: -1660, z: 2801, size: 22 }, { name: "Paki", x: -1974, z: 3571, size: 22 }, { name: "", x: 118, z: 2815, size: 20 },
  { name: "", x: 457, z: -3734, size: 20 }, { name: "", x: -2068, z: -4049, size: 20 }, { name: "", x: -2295, z: 1483, size: 20 },
  { name: "", x: -3764, z: 494, size: 22 }, { name: "", x: -4338, z: -1783, size: 20 }, { name: "", x: -3238, z: -3053, size: 20 },
];
