import { nearestBank } from "../scene/mapOutlines";
import type { Dating } from "../generate/chronology";
import * as THREE from "three";
import { stateAt, type Structure } from "../generate/structures";
import { PONDS, VILLAGES, avenue, footprints, insideFootprint, type Footprint } from "../scene/terrain";

/**
 * The ways people walk: the passage between the monastery row and the temple row (the avenue), a beaten spur from
 * every entrance and shrine front to it, tracks down to the bathing tanks and out to the villages that supplied the
 * monastery, and quiet walking-paths (caṅkrama) behind the monasteries.
 *
 * Evidence: "In India both priests and laymen are generally in the habit of taking walks, going backwards and forwards
 * along a path … they avoid noisy places … They either go away from their monasteries, or stroll quietly along the
 * corridors" (Yijing ch. XXIII); "more than ten great pools … every morning a ghaṇṭī is sounded" (Yijing ch. XX);
 * revenues of 100 (Xuanzang) or 200+ (Yijing) villages. The lines of the tracks are reconstruction: people take the
 * short way, and a path wears where they do.
 */
export type PathKind = "avenue" | "spur" | "tank" | "village" | "walk";
export interface PathLine { kind: PathKind; pts: [number, number][]; w: number }

/** Local (structure frame) → world. */
export function toWorld(s: Structure, lx: number, lz: number) {
  const r = (s.rot * Math.PI) / 180;
  return new THREE.Vector2(s.x + lx * Math.cos(r) + lz * Math.sin(r), s.z - lx * Math.sin(r) + lz * Math.cos(r));
}

/** The ground just outside a structure's entrance. */
export function frontOf(s: Structure): THREE.Vector2 {
  if (s.plan) return toWorld(s, s.plan.front, 0);
  const bb = new THREE.Box3();
  for (const m of s.states.standing) { m.geometry.computeBoundingBox(); bb.union(m.geometry.boundingBox!); }
  if (/temple-1[234]$/.test(s.id)) return toWorld(s, bb.max.x + 2, 0);
  if (/temple-3$/.test(s.id)) return toWorld(s, 0, bb.min.z - 2);
  return toWorld(s, bb.min.x - 3, 0);
}

/** Nearest point on a polyline: the point, the distance along the line, and the distance to it. */
export function project(pts: [number, number][], x: number, z: number) {
  let best = { x: pts[0][0], z: pts[0][1], s: 0, d: Infinity };
  let acc = 0;
  for (let i = 0; i < pts.length - 1; i++) {
    const [ax, az] = pts[i], [bx, bz] = pts[i + 1];
    const vx = bx - ax, vz = bz - az, L = Math.hypot(vx, vz) || 1e-6;
    const t = THREE.MathUtils.clamp(((x - ax) * vx + (z - az) * vz) / (L * L), 0, 1);
    const px = ax + vx * t, pz = az + vz * t, d = Math.hypot(x - px, z - pz);
    if (d < best.d) best = { x: px, z: pz, s: acc + t * L, d };
    acc += L;
  }
  return best;
}
/** The stretch of a polyline between two distances along it (either direction). */
export function between(pts: [number, number][], s0: number, s1: number): [number, number][] {
  const out: [number, number][] = [];
  const at = (s: number): [number, number] => {
    let acc = 0;
    for (let i = 0; i < pts.length - 1; i++) {
      const L = Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]);
      if (s <= acc + L || i === pts.length - 2) { const t = L ? THREE.MathUtils.clamp((s - acc) / L, 0, 1) : 0; return [pts[i][0] + (pts[i + 1][0] - pts[i][0]) * t, pts[i][1] + (pts[i + 1][1] - pts[i][1]) * t]; }
      acc += L;
    }
    return pts[pts.length - 1];
  };
  out.push(at(s0));
  let acc = 0;
  const verts: { s: number; p: [number, number] }[] = [];
  for (let i = 0; i < pts.length; i++) { verts.push({ s: acc, p: pts[i] }); if (i < pts.length - 1) acc += Math.hypot(pts[i + 1][0] - pts[i][0], pts[i + 1][1] - pts[i][1]); }
  const lo = Math.min(s0, s1), hi = Math.max(s0, s1);
  const inner = verts.filter((v) => v.s > lo && v.s < hi).map((v) => v.p);
  out.push(...(s0 <= s1 ? inner : inner.reverse()));
  out.push(at(s1));
  return out;
}

function hash(i: number) { const s = Math.sin(i * 127.1) * 43758.5453; return s - Math.floor(s); }

/** A track that wanders a little, as worn tracks do (a few metres either side of the straight line). */
function wander(a: [number, number], b: [number, number], seed: number, amp = 6, step = 14): [number, number][] {
  const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / step));
  const nx = -(b[1] - a[1]) / L, nz = (b[0] - a[0]) / L;
  const out: [number, number][] = [];
  for (let i = 0; i <= n; i++) {
    const t = i / n, env = Math.sin(t * Math.PI);
    const off = amp * env * (Math.sin(t * 5.3 + seed) * 0.6 + Math.sin(t * 11.7 + seed * 2.1) * 0.4);
    out.push([a[0] + (b[0] - a[0]) * t + nx * off, a[1] + (b[1] - a[1]) * t + nz * off]);
  }
  return out;
}

/** Where a tank's bathing steps are, nearest a point (the middle of the side that faces it). */
export function landing(p: (typeof PONDS)[number], x: number, z: number): [number, number] {
  if (p.outline) {
    const b=nearestBank(p.outline,x,z); return [b.x-1.5*b.nx,b.z-1.5*b.nz];
  }
  const sx = Math.sign(x - p.x) || 1, sz = Math.sign(z - p.z) || 1;
  const facesX = Math.abs(x - p.x) / p.w > Math.abs(z - p.z) / p.d;
  return facesX
    ? [p.x + sx * (p.w / 2 + 1.5), THREE.MathUtils.clamp(z, p.z - p.d / 2 + 8, p.z + p.d / 2 - 8)]
    : [THREE.MathUtils.clamp(x, p.x - p.w / 2 + 8, p.x + p.w / 2 - 8), p.z + sz * (p.d / 2 + 1.5)];
}

/**
 * A walkable way from a to b round the buildings: A* on a 3 m grid (cells inside any footprint + 2.5 m are blocked),
 * then pulled taut (corners kept only where a straight line would hit a building).
 */
export function navPath(a: [number, number], b: [number, number], fp: Footprint[]): [number, number][] {
  const blocked = (x: number, z: number) => insideFootprint(fp, x, z);
  const clearLine = (p: [number, number], q: [number, number]) => {
    const L = Math.hypot(q[0] - p[0], q[1] - p[1]);
    for (let d = 0; d <= L; d += 1) { const t = L ? d / L : 0; if (blocked(p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t)) return false; }
    return true;
  };
  if (clearLine(a, b)) return [a, b];
  const C = 3, pad = 120;
  const x0 = Math.min(a[0], b[0]) - pad, z0 = Math.min(a[1], b[1]) - pad;
  const nx = Math.ceil((Math.max(a[0], b[0]) + pad - x0) / C), nz = Math.ceil((Math.max(a[1], b[1]) + pad - z0) / C);
  const cx = (x: number) => Math.round((x - x0) / C), cz = (z: number) => Math.round((z - z0) / C);
  const wx = (i: number) => x0 + i * C, wz = (j: number) => z0 + j * C;
  const N = nx * nz, g = new Float32Array(N).fill(Infinity), from = new Int32Array(N).fill(-1), closed = new Uint8Array(N);
  const bl = new Int8Array(N).fill(-1);
  const isBlocked = (k: number) => { if (bl[k] < 0) bl[k] = blocked(wx(k % nx), wz(Math.floor(k / nx))) ? 1 : 0; return bl[k] === 1; };
  const start = cz(a[1]) * nx + cx(a[0]), goal = cz(b[1]) * nx + cx(b[0]);
  const h = (k: number) => Math.hypot(k % nx - goal % nx, Math.floor(k / nx) - Math.floor(goal / nx));
  // binary heap on f = g + h
  const heap: number[] = [], f = new Float32Array(N).fill(Infinity);
  const push = (k: number) => { heap.push(k); let i = heap.length - 1; while (i > 0) { const p = (i - 1) >> 1; if (f[heap[p]] <= f[heap[i]]) break; [heap[p], heap[i]] = [heap[i], heap[p]]; i = p; } };
  const pop = () => { const top = heap[0], end = heap.pop()!; if (heap.length) { heap[0] = end; let i = 0; for (;;) { const l = 2 * i + 1, r = l + 1; let m = i; if (l < heap.length && f[heap[l]] < f[heap[m]]) m = l; if (r < heap.length && f[heap[r]] < f[heap[m]]) m = r; if (m === i) break; [heap[m], heap[i]] = [heap[i], heap[m]]; i = m; } } return top; };
  g[start] = 0; f[start] = h(start); push(start);
  const D = [[1, 0, 1], [-1, 0, 1], [0, 1, 1], [0, -1, 1], [1, 1, Math.SQRT2], [1, -1, Math.SQRT2], [-1, 1, Math.SQRT2], [-1, -1, Math.SQRT2]];
  let found = false;
  while (heap.length) {
    const k = pop();
    if (k === goal) { found = true; break; }
    if (closed[k]) continue;
    closed[k] = 1;
    const i = k % nx, j = Math.floor(k / nx);
    for (const [di, dj, c] of D) {
      const ii = i + di, jj = j + dj;
      if (ii < 0 || jj < 0 || ii >= nx || jj >= nz) continue;
      const q = jj * nx + ii;
      if (closed[q] || (q !== goal && isBlocked(q))) continue;
      const ng = g[k] + c;
      if (ng < g[q]) { g[q] = ng; from[q] = k; f[q] = ng + h(q); push(q); }
    }
  }
  if (!found) return [a, b];
  const cells: [number, number][] = [];
  for (let k = goal; k >= 0; k = from[k]) cells.push([wx(k % nx), wz(Math.floor(k / nx))]);
  cells.reverse();
  cells[0] = a; cells[cells.length - 1] = b;
  // pull taut
  const out: [number, number][] = [a];
  let i = 0;
  while (i < cells.length - 1) {
    let j = cells.length - 1;
    while (j > i + 1 && !clearLine(cells[i], cells[j])) j--;
    out.push(cells[j]);
    i = j;
  }
  return out;
}

/** Wander a route a little, segment by segment, where that keeps clear of the buildings. */
function wanderRoute(route: [number, number][], seed: number, amp: number, fp: Footprint[]) {
  const out: [number, number][] = [route[0]];
  for (let i = 0; i < route.length - 1; i++) {
    const seg = wander(route[i], route[i + 1], seed + i, Math.hypot(route[i + 1][0] - route[i][0], route[i + 1][1] - route[i][1]) > 40 ? amp : 0);
    const ok = seg.every(([x, z]) => !insideFootprint(fp, x, z));
    out.push(...(ok ? seg.slice(1) : [route[i + 1]]));
  }
  return out;
}

const cache = new WeakMap<Structure[], Map<string, PathLine[]>>();
export function buildPaths(structures: Structure[], year: number, dating: Dating = "earliest"): PathLine[] {
  let layouts = cache.get(structures);
  if (!layouts) {
    layouts = new Map<string, PathLine[]>();
    cache.set(structures, layouts);
  }
  const states = structures.map((s) => stateAt(s, year, dating).state);
  const key = states.join(",");
  const hit = layouts.get(key);
  if (hit) return hit;
  const lines: PathLine[] = [];
  const standing = structures.filter((_, i) => states[i] === "standing");
  // The pilgrim bathing and provisioning journeys belong to an occupied monastery.
  if (!standing.length) { layouts.set(key, lines); return lines; }
  const av = avenue(standing);
  // Before the north–south row exists, a short approach ends at the first occupied entrance.
  if (!av.length) {
    const s = standing.find(s => s.plan) ?? standing[0];
    const f = frontOf(s), outward = f.clone().sub(new THREE.Vector2(s.x, s.z)).normalize();
    av.push([f.x + outward.x * 3, f.y + outward.y * 3], [f.x + outward.x * 12, f.y + outward.y * 12]);
  }
  if (av.length < 2) { layouts.set(key, lines); return lines; }
  lines.push({ kind: "avenue", pts: av, w: 7 });
  const fp = footprints(standing, 2.5);
  // spurs: every entrance and shrine front to the avenue (the short way)
  for (const s of standing) {
    const f = frontOf(s), p = project(av, f.x, f.y);
    if (p.d < 3) continue;
    lines.push({ kind: "spur", pts: navPath([f.x,f.y],[p.x,p.z],fp.filter(obstacle=>obstacle.s!==s)), w: s.plan ? 3.6 : 2.6 });
  }
  // tanks: from the avenue to the bathing steps of the two near tanks, round any building in the way
  const north = av[av.length - 1], south = av[0];
  PONDS.slice(0, 2).forEach((pd, k) => {
    const from = project(av, pd.x, pd.z);
    const to = landing(pd, from.x, from.z);
    lines.push({ kind: "tank", pts: wanderRoute(navPath([from.x, from.z], to, fp), 3 + k, 4, fp), w: 3.0 });
  });
  // villages: Baragaon to the north, Kapatia to the south; the carts and porters bringing grain and oil
  const bar = VILLAGES.find((v) => v.name === "Baragaon"), kap = VILLAGES.find((v) => v.name === "Kapatia");
  if (bar) lines.push({ kind: "village", pts: wanderRoute(navPath(north, [bar.x, bar.z], fp), 11, 9, fp), w: 2.6 });
  if (kap) lines.push({ kind: "village", pts: wanderRoute(navPath(south, [kap.x, kap.z], fp), 17, 9, fp), w: 2.6 });
  // walking paths behind each monastery (east, away from the noise of the avenue), parallel to its long side,
  // where the ground there is clear
  for (const s of standing) {
    const w = walkOf(structures, s, fp);
    if (w) lines.push({ kind: "walk", pts: [[w[0].x, w[0].y], [w[1].x, w[1].y]], w: 1.4 });
  }
  layouts.set(key, lines);
  return lines;
}

/** A monastery's walking path (caṅkrama): its two ends, or null if the ground behind it is not clear. */
export function walkOf(structures: Structure[], s: Structure, fp?: Footprint[]): [THREE.Vector2, THREE.Vector2] | null {
  if (!s.plan) return null;
  const p = s.plan, x = p.hx + 9;
  const a = toWorld(s, x, -p.hz * 0.7), b = toWorld(s, x, p.hz * 0.7);
  const others = (fp ?? footprints(structures, 2.5)).filter((f) => f.s !== s);
  for (let t = 0; t <= 1; t += 0.05) { const q = a.clone().lerp(b, t); if (insideFootprint(others, q.x, q.y)) return null; }
  return [a, b];
}

/* ── fast distance-to-path queries (grass, trees and shrubs keep off the paths) ── */
interface Seg { ax: number; az: number; bx: number; bz: number; w: number }
const CELL = 16;
const grids = new WeakMap<PathLine[], Map<number, Seg[]>>();
function grid(lines: PathLine[]) {
  let g = grids.get(lines);
  if (g) return g;
  g = new Map();
  for (const l of lines)
    for (let i = 0; i < l.pts.length - 1; i++) {
      const [ax, az] = l.pts[i], [bx, bz] = l.pts[i + 1], seg = { ax, az, bx, bz, w: l.w };
      const pad = l.w + 4;
      for (let cx = Math.floor((Math.min(ax, bx) - pad) / CELL); cx <= Math.floor((Math.max(ax, bx) + pad) / CELL); cx++)
        for (let cz = Math.floor((Math.min(az, bz) - pad) / CELL); cz <= Math.floor((Math.max(az, bz) + pad) / CELL); cz++) {
          const k = cx * 100003 + cz;
          (g.get(k) ?? g.set(k, []).get(k)!).push(seg);
        }
    }
  grids.set(lines, g);
  return g;
}
/** Distance from (x, z) to the nearest path edge (negative on the path), up to ~8 m; Infinity beyond. */
export function pathEdge(lines: PathLine[], x: number, z: number) {
  const segs = grid(lines).get(Math.floor(x / CELL) * 100003 + Math.floor(z / CELL));
  if (!segs) return Infinity;
  let best = Infinity;
  for (const s of segs) {
    const vx = s.bx - s.ax, vz = s.bz - s.az, L2 = vx * vx + vz * vz || 1e-6;
    const t = THREE.MathUtils.clamp(((x - s.ax) * vx + (z - s.az) * vz) / L2, 0, 1);
    const d = Math.hypot(x - s.ax - vx * t, z - s.az - vz * t) - s.w / 2;
    if (d < best) best = d;
  }
  return best;
}
export { hash as pathHash };
