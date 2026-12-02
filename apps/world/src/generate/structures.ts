/**
 * Procedural structures generated from claims.
 *
 * Every dimension is read from the evidence database through `resolve()`. When a building
 * has no claim for a dimension, the value comes from the measured monasteries (certainty
 * "analogy") or is a stated guess ("conjecture"). Each part carries the certainty of the
 * claim it came from, which the Evidence view colours.
 *
 * Spike note: the architecture plans a Blender/bpy generator for the final assets; this
 * TypeScript generator is the fast first version and uses the same rules.
 */
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { kit, RUN } from "./kit";
import { BUILT, DEFAULT_BUILT, type Built } from "./chronology";
import type { Certainty } from "@nalanda/schema";
import { resolve, toMetres, presence } from "@nalanda/timeline";
import { db, firstModernYear } from "../content";

export type Kind = "brick" | "floor" | "timber" | "roof" | "stone" | "earth" | "stucco" | "paving" | "pillar" | "tile" | "paint";
export type State = "absent" | "rising" | "standing" | "ruin" | "mound";
interface Part { kind: Kind; certainty: Certainty; geo: THREE.BufferGeometry; group?: number }
export interface Mesh { kind: Kind; certainty: Certainty; geometry: THREE.BufferGeometry }
export interface Structure {
  id: string;
  name: string;
  x: number;
  z: number;
  rot: number;
  excavatedIn?: number;
  built: Built;
  /** Walkable layout of a monastery in its own frame (for people); absent for temples. */
  plan?: MonasteryPlan;
  usedClaims: string[];
  states: Record<"standing" | "ruin" | "mound", Mesh[]>;
}

export interface MonasteryPlan {
  hx: number; hz: number; L0: number; COURT: number;
  /** verandah centre-line ring half-sizes */
  ring: { x: number; z: number };
  court: { x: number; z: number };
  /** point outside the entrance steps (west, −x) */
  front: number;
  /** shrine image position (east) */
  shrineX: number;
  doors: { x: number; z: number; nx: number; nz: number; w: number }[];
  /** floor levels of the cell storeys, cell depth, hearth positions */
  floors: number[]; cellDepth: number; hearths: { x: number; z: number }[];
  /** the court well (local), if any */
  well: { x: number; z: number } | null;
}

/* ───────────── helpers ───────────── */

const FT = 0.3048;
/**
 * A block with chamfered (slightly rounded) arrises: brick and plaster edges are never razor-sharp, and the
 * narrow bevel catches the light the way worn masonry does.
 */
const box = (w: number, h: number, d: number, x: number, y: number, z: number) => {
  w = Math.max(w, 0.01); h = Math.max(h, 0.01); d = Math.max(d, 0.01);
  const r = Math.min(0.045, Math.min(w, h, d) * 0.2);
  return (r < 0.008 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 1, r)).translate(x, y + h / 2, z);
};
const cyl = (rTop: number, rBot: number, h: number, x: number, y: number, z: number, seg = 12) =>
  new THREE.CylinderGeometry(rTop, rBot, h, seg).translate(x, y + h / 2, z);
const dome = (r: number, x: number, y: number, z: number) =>
  new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, y, z);
const mound = (rx: number, ry: number, rz: number) =>
  new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(rx, ry, rz);

/**
 * A solid from 8 corners (bottom 4 then top 4, counter-clockwise seen from above) — for battered (slanted) walls,
 * stair side walls whose top follows the slope, and tapering tiers.
 */
function hexa(c: [number, number, number][]) {
  const quads = [[3, 2, 1, 0], [4, 5, 6, 7], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
  const pos: number[] = [];
  for (const [a, b, cc, d] of quads) for (const i of [a, b, cc, a, cc, d]) pos.push(...c[i]);
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

/** Battered tier: w × d at the base, sides leaning in by `batter` metres over its height h. */
const frustum = (w: number, d: number, h: number, batter: number, x = 0, y = 0, z = 0) => {
  const a = w / 2, b = d / 2, ta = a - batter, tb = b - batter;
  return hexa([
    [x - a, y, z - b], [x + a, y, z - b], [x + a, y, z + b], [x - a, y, z + b],
    [x - ta, y + h, z - tb], [x + ta, y + h, z - tb], [x + ta, y + h, z + tb], [x - ta, y + h, z + tb],
  ]);
};

/**
 * Wall running along z from z0 to z1 at x (thickness t), bottom at y=0, top sloping from h0 to h1 — a stair's side wall.
 */
const slopeWall = (x: number, t: number, z0: number, z1: number, h0: number, h1: number) =>
  hexa([
    [x - t / 2, 0, z0], [x + t / 2, 0, z0], [x + t / 2, 0, z1], [x - t / 2, 0, z1],
    [x - t / 2, h0, z0], [x + t / 2, h0, z0], [x + t / 2, h1, z1], [x - t / 2, h1, z1],
  ]);

/** Metres from the many value shapes the claims use. */
function metres(v: unknown, unit?: string): number | undefined {
  const direct = toMetres(v, unit);
  if (direct !== undefined) return direct;
  if (v && typeof v === "object") {
    const o = v as Record<string, any>;
    if (o.approx !== undefined) return metres(o.approx, unit);
    if (o.min !== undefined && o.max !== undefined) {
      const a = metres(o.min, unit), b = metres(o.max, unit);
      if (a !== undefined && b !== undefined) return (a + b) / 2;
    }
    const nums = Object.values(o).filter((x) => typeof x === "number") as number[];
    if (nums.length) return metres(nums.reduce((s, n) => s + n, 0) / nums.length, unit ?? "ft");
  }
  return undefined;
}

function count(v: unknown): number | undefined {
  if (typeof v === "number") return v;
  if (v && typeof v === "object") {
    const o = v as Record<string, any>;
    for (const k of ["numbered", "value", "count", "min"]) if (typeof o[k] === "number") return o[k];
  }
  return undefined;
}

interface Dim { value: number; certainty: Certainty; claim?: string }

function makeReader(subject: string, used: string[]) {
  return (property: string, parse: (v: unknown, unit?: string) => number | undefined, fallback: Dim): Dim => {
    const r = resolve(db.claimIndex, subject, property);
    const candidates = r ? [r.claim, ...r.others] : [];
    for (const c of candidates) {
      const v = parse(c.value, c.unit);
      if (v !== undefined && Number.isFinite(v) && v > 0) {
        used.push(c.id);
        return { value: v, certainty: c.certainty, claim: c.id };
      }
    }
    return fallback;
  };
}

const text = (subject: string, property: string) =>
  JSON.stringify(resolve(db.claimIndex, subject, property)?.value ?? "").toLowerCase();

const has = (subject: string, property: string) => !!resolve(db.claimIndex, subject, property);

function mergeParts(parts: Part[]): Mesh[] {
  const groups = new Map<string, Part[]>();
  for (const p of parts) {
    const k = `${p.kind}|${p.certainty}`;
    (groups.get(k) ?? groups.set(k, []).get(k)!).push(p);
  }
  return [...groups.values()].map((g) => ({
    kind: g[0].kind,
    certainty: g[0].certainty,
    geometry: metreUVs(mergeGeometries(g.map((p) => plain(p.geo)), false)!),
  }));
}

/** Non-indexed, position + normal only, so kit pieces and primitives merge together. */
function plain(g: THREE.BufferGeometry) {
  const n = g.index ? g.toNonIndexed() : g;
  for (const k of Object.keys(n.attributes)) if (k !== "position" && k !== "normal") n.deleteAttribute(k);
  return n;
}

/* ───────────── kit placement ───────────── */

const Y = new THREE.Vector3(0, 1, 0);
const mat4 = (x: number, y: number, z: number, ry = 0, sx = 1, sy = 1, sz = 1) =>
  new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), new THREE.Quaternion().setFromAxisAngle(Y, ry), new THREE.Vector3(sx, sy, sz));

/** Put one kit piece; `kind` overrides the piece's own surface (e.g. a brick-built version of a stucco form). */
let pieceId = 0;
function put(out: Part[], piece: string, certainty: Certainty, m: THREE.Matrix4, kind?: Kind) {
  const group = ++pieceId; // the parts of one kit piece stand or fall together
  for (const p of kit.get(piece) ?? []) out.push({ kind: kind ?? p.kind, certainty, geo: p.geo.clone().applyMatrix4(m), group });
}

/** Facing angle so the piece's +z points along the outward normal (nx, nz). */
const facing = (nx: number, nz: number) => Math.atan2(nx, nz);

/** Repeat a 4 m run piece along a straight wall face from a to b (y = base height, sy = vertical stretch). */
function runAlong(out: Part[], piece: string, certainty: Certainty, a: [number, number], b: [number, number], n: [number, number], y: number, sy = 1, kind?: Kind) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (len < 0.5) return;
  const k = Math.max(1, Math.round(len / RUN));
  const ry = facing(n[0], n[1]);
  for (let i = 0; i < k; i++) {
    const t = (i + 0.5) / k;
    put(out, piece, certainty, mat4(a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t, ry, len / k / RUN, sy, 1), kind);
  }
}

/** Space single pieces (pilasters, niches) evenly along a wall face. */
function spaced(out: Part[], piece: string, certainty: Certainty, a: [number, number], b: [number, number], n: [number, number],
  y: number, every: number, scale: [number, number, number] = [1, 1, 1], kind?: Kind) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const k = Math.max(1, Math.floor(len / every));
  const ry = facing(n[0], n[1]);
  for (let i = 0; i < k; i++) {
    const t = (i + 0.5) / k;
    put(out, piece, certainty, mat4(a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t, ry, ...scale), kind);
  }
}

/** The four outer faces of an axis-aligned block of half-sizes hx, hz centred at (cx, cz). */
function faces(hx: number, hz: number, cx = 0, cz = 0) {
  return [
    { a: [cx - hx, cz - hz] as [number, number], b: [cx + hx, cz - hz] as [number, number], n: [0, -1] as [number, number] },
    { a: [cx + hx, cz + hz] as [number, number], b: [cx - hx, cz + hz] as [number, number], n: [0, 1] as [number, number] },
    { a: [cx + hx, cz - hz] as [number, number], b: [cx + hx, cz + hz] as [number, number], n: [1, 0] as [number, number] },
    { a: [cx - hx, cz + hz] as [number, number], b: [cx - hx, cz - hz] as [number, number], n: [-1, 0] as [number, number] },
  ];
}

/** A plain (unbevelled) block, for small repeated details where bevels would cost too many vertices. */
const blk = (w: number, h: number, d: number, x: number, y: number, z: number) => new THREE.BoxGeometry(w, h, d).translate(x, y + h / 2, z);

/**
 * Relief on a long outer wall face from a to b (normal n): shallow offsets (projecting piers) at the ends and at
 * regular intervals, and a dentil course under the crowning cornice. Brick walls of the period are articulated this
 * way (offsets: Monastery 1 entrance, AR 1926-27 Pl. VII e; dentilled cornice: Temple 3 stair, Pl. VII b) — applied
 * to the monastery outer walls by analogy.
 */
function wallRelief(out: Part[], a: [number, number], b: [number, number], n: [number, number], wallH: number, avoid?: [number, number]) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (len < 3) return;
  const tx = (b[0] - a[0]) / len, tz = (b[1] - a[1]) / len;
  const at = (u: number, out_: number): [number, number] => [a[0] + tx * u + n[0] * out_, a[1] + tz * u + n[1] * out_];
  const along = Math.abs(tx) > 0.5; // face runs along x
  const pier = (u: number, w: number, p: number, cert: Certainty) => {
    const [x, z] = at(u, p / 2);
    if (avoid && Math.hypot(x - avoid[0], z - avoid[1]) < w / 2 + 1.2) return; // keep the stair window clear
    const h = wallH - 0.75;
    out.push({ kind: "brick", certainty: cert, geo: along ? box(w, h, p, x, 0.6, z) : box(p, h, w, x, 0.6, z) });
  };
  pier(0.8, 1.6, 0.18, "analogy"); pier(len - 0.8, 1.6, 0.18, "analogy");
  const k = Math.max(1, Math.round(len / 8.5));
  for (let i = 1; i < k; i++) pier((i / k) * len, 1.0, 0.11, "analogy");
  // dentils under the crowning cornice
  const y = wallH - 0.72, step = 0.3;
  for (let u = 0.25; u < len - 0.2; u += step) {
    const [x, z] = at(u, 0.07);
    out.push({ kind: "brick", certainty: "analogy", geo: along ? blk(0.14, 0.12, 0.14, x, y, z) : blk(0.14, 0.12, 0.14, x, y, z) });
  }
}

/**
 * A framed, recessed panel with a dentil band beneath it, as on the wall beside Monastery 1's west entrance
 * (AR 1926-27 Pl. VII e). Centred at u along the face, bottom at y.
 */
function panel(out: Part[], a: [number, number], b: [number, number], n: [number, number], u: number, y: number, w: number, h: number, cert: Certainty) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  const tx = (b[0] - a[0]) / len, tz = (b[1] - a[1]) / len, along = Math.abs(tx) > 0.5;
  const P = (uu: number, o: number): [number, number] => [a[0] + tx * uu + n[0] * o, a[1] + tz * uu + n[1] * o];
  const fw = 0.16, fp = 0.09;
  const piece = (uu: number, yy: number, ww: number, hh: number, pp: number) => {
    const [x, z] = P(uu, pp / 2);
    out.push({ kind: "brick", certainty: cert, geo: along ? box(ww, hh, pp, x, yy, z) : box(pp, hh, ww, x, yy, z) });
  };
  piece(u, y, w, fw, fp); piece(u, y + h - fw, w, fw, fp); // top and bottom rails
  piece(u - w / 2 + fw / 2, y, fw, h, fp); piece(u + w / 2 - fw / 2, y, fw, h, fp); // stiles
  // dentil band below
  for (let uu = u - w / 2 + 0.1; uu < u + w / 2 - 0.05; uu += 0.26) {
    const [x, z] = P(uu, 0.06);
    out.push({ kind: "brick", certainty: cert, geo: blk(0.12, 0.11, 0.12, x, y - 0.2, z) });
  }
  piece(u, y - 0.32, w + 0.2, 0.1, 0.12); // a projecting course under the dentils
}

/** Deterministic pseudo-random for ruin edges. */
function rand(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
let ruinSeed = 1;

/** A wall box as it survives: broken into 1–3 m stretches of uneven height, with a few fallen bricks at its foot. */
function ruinBox(w: number, h: number, d: number, x: number, y: number, z: number): THREE.BufferGeometry[] {
  const r = rand(ruinSeed++ * 7919);
  const alongX = w >= d, len = alongX ? w : d;
  const out: THREE.BufferGeometry[] = [];
  let p = -len / 2;
  while (p < len / 2 - 0.01) {
    const seg = Math.min(len / 2 - p, 1 + r() * 2);
    const hh = Math.max(0.3, h * (0.65 + r() * 0.45));
    const c = p + seg / 2;
    out.push(alongX ? box(seg, hh, d, x + c, y, z) : box(w, hh, seg, x, y, z + c));
    // a stepped broken course on top
    if (r() < 0.5 && seg > 0.8) {
      const s2 = seg * (0.3 + r() * 0.4);
      out.push(alongX ? box(s2, 0.25, d * 0.8, x + c + (r() - 0.5) * (seg - s2), y + hh, z)
        : box(w * 0.8, 0.25, s2, x, y + hh, z + c + (r() - 0.5) * (seg - s2)));
    }
    p += seg;
  }
  return out;
}

/** Box-project UVs in metres (1 texture tile = 1 m), so brick courses keep their real size on every wall. */
function metreUVs(geo: THREE.BufferGeometry) {
  const pos = geo.attributes.position, nor = geo.attributes.normal;
  const uv = new Float32Array(pos.count * 2);
  for (let i = 0; i < pos.count; i++) {
    const ax = Math.abs(nor.getX(i)), ay = Math.abs(nor.getY(i)), az = Math.abs(nor.getZ(i));
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (ay >= ax && ay >= az) { uv[i * 2] = x; uv[i * 2 + 1] = z; }
    else if (ax >= az) { uv[i * 2] = z; uv[i * 2 + 1] = y; }
    else { uv[i * 2] = x; uv[i * 2 + 1] = y; }
  }
  geo.setAttribute("uv", new THREE.BufferAttribute(uv, 2));
  return geo;
}

/* ───────────── monastery ───────────── */

/** Template from the measured monasteries (Monasteries 1, 7, 9, 10, 11 ≈ 61–65 × 51–54 m). */
const TEMPLATE = { length: 63, width: 52, wall: 2.3, cellDepth: 3.0, verandah: 3.2, storeyHeight: 3.35 };

function monastery(id: string, mapped?: [number, number]) {
  const used: string[] = [];
  const read = makeReader(id, used);
  const an = (value: number): Dim => ({ value, certainty: "analogy" });
  // No measured size in the reports: use the mapped outline (inferred) before the template (analogy).
  const size = (i: 0 | 1, t: number): Dim => (mapped ? { value: mapped[i], certainty: "inferred" } : an(t));

  const L = read("footprintLength", metres, size(0, TEMPLATE.length));
  const W = read("footprintWidth", metres, size(1, TEMPLATE.width));
  const t = read("wallThickness", metres, an(TEMPLATE.wall));
  const cd = read("cellLength", metres, an(TEMPLATE.cellDepth));
  const vw = read("verandahWidth", metres, an(TEMPLATE.verandah));
  const cells = read("cellsPerLevel", count, an(34));
  const cw = read("cellWidth", metres, an(10 * FT)); // cell width; the rest of each bay is party wall
  const storeys = read("storeys", count, an(2));
  // Room height is attested only in Monastery 4 (11 ft from beam holes): analogy elsewhere.
  const m4 = resolve(db.claimIndex, "place:monastery-4", "height");
  const sh: Dim = id === "place:monastery-4" && m4
    ? { value: metres(m4.value, m4.claim.unit) ?? TEMPLATE.storeyHeight, certainty: m4.claim.certainty }
    : an(TEMPLATE.storeyHeight);

  const small = L.value < 40;
  const hx = L.value / 2, hz = W.value / 2;
  const T = Math.min(Math.max(t.value, 1.2), 3.2);
  const depth = small ? 2.6 : cd.value;
  const V = small ? 2.2 : vw.value;
  const n = Math.max(1, Math.round(storeys.value));
  /** Floor of cells and verandahs, raised on the plinth; the court is sunk below it (analogy: excavated levels). */
  const L0 = 1.0, COURT = 0.5;
  const lvl = (f: number) => L0 + f * sh.value;
  const wallH = lvl(n);
  const cellH = n * sh.value;
  const inner = { x: hx - T - depth, z: hz - T - depth }; // inner face line of the cell ranges
  const PW = 0.55; // verandah parapet width ("low rounded parapet" with pillar bases)
  const court = { x: inner.x - 0.9 - V, z: inner.z - 0.9 - V }; // court-side face of the parapet
  const post = { x: court.x + PW / 2, z: court.z + PW / 2 }; // column line, on the parapet
  const dimCert = worst([L.certainty, W.certainty]);
  const standing: Part[] = [];
  const ruin: Part[] = [];
  const RUIN_H = Math.min(wallH, 3.6); // ruins today stand ~3–4 m; ASI-rebuilt tops are modern
  const gate = 4.2;
  const doors: MonasteryPlan["doors"] = [];
  const inPassage = (a: number, b: number) => b > -gate / 2 && a < gate / 2;

  // ── plinth fill: cell ranges + verandahs at L0, sunk court at COURT ──
  const ringFill = (top: number, out: Part[], kind: Kind, cert: Certainty) => {
    const ox = hx - T, oz = hz - T, ix = court.x, iz = court.z;
    out.push({ kind, certainty: cert, geo: box(2 * ox, top, oz - iz, 0, 0, -(oz + iz) / 2) });
    out.push({ kind, certainty: cert, geo: box(2 * ox, top, oz - iz, 0, 0, (oz + iz) / 2) });
    out.push({ kind, certainty: cert, geo: box(ox - ix, top, 2 * iz, (ox + ix) / 2, 0, 0) });
    out.push({ kind, certainty: cert, geo: box(ox - ix, top, 2 * iz, -(ox + ix) / 2, 0, 0) });
  };
  // concrete floors in cells and verandahs (attested, Monastery 6); brick-paved court (attested, Monasteries 6, 10)
  ringFill(L0, standing, "floor", "analogy");
  ringFill(L0, ruin, "floor", "analogy");
  const courtFloor = box(2 * court.x, COURT, 2 * court.z, 0, 0, 0);
  standing.push({ kind: "paving", certainty: "inferred", geo: courtFloor });
  ruin.push({ kind: "paving", certainty: "inferred", geo: courtFloor.clone() });

  // ── outer walls: west wall has the entrance, east wall opens into the shrine ──
  // the corner stair's window: "3' 7" wide, in the west wall", its sill "steeply inclined" up through the wall to an
  // opening high in the outer facade (attested, Monasteries 4, 9, 11); cells themselves have no windows (Monastery 9)
  const winCert: Certainty = /monastery-(4|9|11)$/.test(id) ? "attested" : "analogy";
  const winW = 3.58 * FT, winZ = Math.min(inner.z + depth / 2, hz - T - 0.8), winY0 = L0 + 2.3, winY1 = Math.min(winY0 + 1.5, wallH - 1.2);
  const outer = (h: number, out: Part[]) => {
    out.push({ kind: "brick", certainty: dimCert, geo: box(L.value, h, T, 0, 0, -hz + T / 2) });
    out.push({ kind: "brick", certainty: dimCert, geo: box(L.value, h, T, 0, 0, hz - T / 2) });
    const seg = (W.value - gate) / 2;
    for (const sx of [-1, 1]) {
      out.push({ kind: "brick", certainty: dimCert, geo: box(T, h, seg, sx * (hx - T / 2), 0, -hz + seg / 2) });
      if (sx === -1 && h > winY1 + 0.5) {
        // south-west segment, opened for the stair window
        const z0 = gate / 2, z1 = hz, w0 = winZ - winW / 2, w1 = winZ + winW / 2, x = -(hx - T / 2);
        out.push({ kind: "brick", certainty: dimCert, geo: box(T, h, w0 - z0, x, 0, (z0 + w0) / 2) });
        out.push({ kind: "brick", certainty: dimCert, geo: box(T, h, z1 - w1, x, 0, (w1 + z1) / 2) });
        out.push({ kind: "brick", certainty: dimCert, geo: box(T, winY0, winW, x, 0, winZ) });
        out.push({ kind: "brick", certainty: dimCert, geo: box(T, h - winY1, winW, x, winY1, winZ) });
        // the inclined sill, rising from the stair landing inside to the outer opening
        out.push({ kind: "stone", certainty: winCert, geo: hexa([
          [-hx, winY0, winZ - winW / 2], [-hx + T, winY0 - 1.1, winZ - winW / 2], [-hx + T, winY0 - 1.1, winZ + winW / 2], [-hx, winY0, winZ + winW / 2],
          [-hx, winY0 + 0.08, winZ - winW / 2], [-hx + T, winY0 - 1.02, winZ - winW / 2], [-hx + T, winY0 - 1.02, winZ + winW / 2], [-hx, winY0 + 0.08, winZ + winW / 2],
        ].map(([a, b, c]) => [a, b, c] as [number, number, number])) });
        // a timber lintel over the opening
        out.push({ kind: "timber", certainty: "conjecture", geo: box(0.3, 0.22, winW + 0.6, -hx + 0.15, winY1, winZ) });
      } else out.push({ kind: "brick", certainty: dimCert, geo: box(T, h, seg, sx * (hx - T / 2), 0, hz - seg / 2) });
    }
    // over the two openings, the wall continues above the door head
    for (const sx of [-1, 1]) out.push({ kind: "brick", certainty: dimCert, geo: box(T, h - (L0 + 3.0), gate, sx * (hx - T / 2), L0 + 3.0, 0) });
  };
  outer(wallH, standing);
  {
    const rr: Part[] = [];
    outer(RUIN_H, rr);
    for (const p of rr.slice(0, 6)) {
      p.geo.computeBoundingBox();
      const bb = p.geo.boundingBox!, sz = bb.getSize(new THREE.Vector3()), c = bb.getCenter(new THREE.Vector3());
      for (const g of ruinBox(sz.x, sz.y, sz.z, c.x, 0, c.z)) ruin.push({ kind: p.kind, certainty: p.certainty, geo: g });
    }
  }
  // moulded plinth and crowning cornice on the outer faces (kit; profiles by analogy)
  for (const f of faces(hx, hz)) {
    const gap = f.n[0] === -1 ? Math.min(W.value * 0.36, /broad|grand|projecting/.test(text(id, "stairLocation")) ? 15 : 13) / 2 : gate / 2; // west: the entrance bay; east: the shrine
    const segs: [[number, number], [number, number]][] = f.n[0] !== 0
      ? [[f.a, [f.a[0], -f.n[0] * gap]], [[f.a[0], f.n[0] * gap], f.b]]
      : [[f.a, f.b]];
    for (const [a, b] of segs) {
      runAlong(standing, "plinth_4m", "analogy", a, b, f.n, 0);
      runAlong(ruin, "plinth_4m", "analogy", a, b, f.n, 0);
      runAlong(standing, "cornice_4m", "analogy", a, b, f.n, wallH - 0.5);
      for (let fl = 1; fl < n; fl++) runAlong(standing, "cornice_4m", "conjecture", a, b, f.n, lvl(fl) + 0.3, 0.35);
      wallRelief(standing, a, b, f.n, wallH, f.n[0] === -1 ? [-hx, winZ] : undefined);
    }
  }

  // ── cells ──
  const cellCert = worst([cells.certainty, cd.certainty]);
  const perimeter = 2 * (2 * inner.x) + 2 * (2 * inner.z);
  const total = Math.max(4, Math.round(cells.value));
  const sides = [
    { axis: "x" as const, len: 2 * inner.x, fixed: -inner.z - depth / 2, sign: -1 }, // north range
    { axis: "x" as const, len: 2 * inner.x, fixed: inner.z + depth / 2, sign: 1 }, // south range
    { axis: "z" as const, len: 2 * inner.z, fixed: inner.x + depth / 2, sign: 1 }, // east range
    { axis: "z" as const, len: 2 * inner.z, fixed: -inner.x - depth / 2, sign: -1 }, // west range
  ];
  for (const [si, s] of sides.entries()) {
    const k = Math.max(1, Math.round((total * s.len) / perimeter));
    const w = s.len / k;
    // party walls between cells are thick — the plan of Monastery 1 (EC 1919-20 Pl. I) shows them ~40% of each bay
    const pt = THREE.MathUtils.clamp(w - Math.min(cw.value, w - 0.8), 0.8, 2.4);
    const passage = (a: number, b: number) => si >= 2 && inPassage(a, b);
    for (let i = 0; i <= k; i++) {
      const p = -s.len / 2 + i * w;
      if (passage(p - pt / 2, p + pt / 2)) continue;
      const part = (y: number, h: number) =>
        s.axis === "x" ? box(pt, h, depth, p, y, s.fixed) : box(depth, h, pt, s.fixed, y, p);
      standing.push({ kind: "brick", certainty: cellCert, geo: part(L0, cellH) });
      ruin.push({ kind: "brick", certainty: cellCert, geo: part(L0, RUIN_H * 0.8 - L0) });
    }
    const lineAt = s.axis === "x" ? (s.sign < 0 ? -inner.z : inner.z) : s.sign < 0 ? -inner.x : inner.x;
    const nrm: [number, number] = s.axis === "x" ? [0, -s.sign] : [-s.sign, 0]; // toward the court
    for (let i = 0; i < k; i++) {
      const c = -s.len / 2 + (i + 0.5) * w;
      if (passage(c - w / 2, c + w / 2)) {
        // the passage itself: side walls of the vestibule are the neighbouring cell walls; floor at L0
        continue;
      }
      const door = 1.1;
      const seg = (w - pt - door) / 2;
      if (seg > 0.05) for (const off of [-(door / 2 + seg / 2), door / 2 + seg / 2]) {
        const g = (y: number, h: number) =>
          s.axis === "x" ? box(seg, h, 0.9, c + off, y, lineAt) : box(0.9, h, seg, lineAt, y, c + off);
        standing.push({ kind: "brick", certainty: cellCert, geo: g(L0, cellH) });
        ruin.push({ kind: "brick", certainty: cellCert, geo: g(L0, RUIN_H * 0.8 - L0) });
      }
      // door frame with timber lintel and corbelling (kit), and the wall above it, on every floor
      const dx = s.axis === "x" ? c : lineAt + nrm[0] * 0.45, dz = s.axis === "x" ? lineAt + nrm[1] * 0.45 : c;
      doors.push({ x: dx + nrm[0] * 0.6, z: dz + nrm[1] * 0.6, nx: nrm[0], nz: nrm[1], w: w - pt });
      for (let f = 0; f < n; f++) {
        put(standing, "door", cellCert, mat4(dx, lvl(f), dz, facing(nrm[0], nrm[1])));
        const y = lvl(f) + 2.66, top = sh.value - 2.66;
        standing.push({ kind: "brick", certainty: cellCert, geo: s.axis === "x" ? box(door, top, 0.9, c, y, lineAt) : box(0.9, top, door, lineAt, y, c) });
      }
      put(ruin, "door", cellCert, mat4(dx, L0, dz, facing(nrm[0], nrm[1]), 1, 0.12, 1)); // only thresholds survive
      // bed recess platform against the back wall (attested type: "recessed concrete couches")
      const bedC: Certainty = has(id, "cellFittings") || has(id, "featureCellFittings") ? "attested" : "analogy";
      const back = s.axis === "x" ? s.fixed + s.sign * (depth / 2 - 0.45) : s.fixed + s.sign * (depth / 2 - 0.45);
      for (let f = 0; f < n; f++) {
        const bw = Math.min(w - pt - 0.3, 2.0);
        const g = s.axis === "x" ? box(bw, 0.45, 0.9, c, lvl(f), back) : box(0.9, 0.45, bw, back, lvl(f), c);
        standing.push({ kind: "floor", certainty: bedC, geo: g });
      }
    }
  }

  // ── upper floors / roofs over cells and verandahs (beams + 10 in concrete, attested Monastery 9) ──
  const slabCert: Certainty = has(id, "floorConstruction") ? "attested" : has(id, "verandahSupport") || has(id, "verandahColonnade") ? "inferred" : "analogy";
  // stairwell in the south-west corner of the west verandah (stairs in the SW corner: attested type)
  const stairCert: Certainty = /sw|south-west|southwest/.test(text(id, "stairLocation")) ? "attested" : "analogy";
  const vMid = -(inner.x + court.x) / 2 - 0.45; // centre line of the west verandah
  const nSt = Math.ceil(sh.value / 0.25), tread = 0.3, stairW = Math.min(2.2, V - 0.4);
  const stairZ1 = court.z - 0.2, stairZ0 = stairZ1 - nSt * tread; // rises southward
  for (let f = 1; f <= n; f++) {
    // the top roof is laid over the wall heads (not flush with them), out to the outer faces
    const top = f === n;
    const y = top ? lvl(f) + 0.02 : lvl(f) - 0.3;
    const ox = top ? hx : hx - T, oz = top ? hz : hz - T, ix = court.x - 0.6, iz = court.z - 0.6; // slab overhangs the column line
    standing.push({ kind: "roof", certainty: slabCert, geo: box(2 * ox, 0.3, oz - iz, 0, y, -(oz + iz) / 2) });
    standing.push({ kind: "roof", certainty: slabCert, geo: box(2 * ox, 0.3, oz - iz, 0, y, (oz + iz) / 2) });
    standing.push({ kind: "roof", certainty: slabCert, geo: box(ox - ix, 0.3, 2 * iz, (ox + ix) / 2, y, 0) });
    if (f === 1) {
      // west range slab with the stairwell left open
      const x0 = -ox, x1 = -ix, sx0 = vMid - stairW / 2 - 0.1, sx1 = vMid + stairW / 2 + 0.1;
      standing.push({ kind: "roof", certainty: slabCert, geo: box(sx0 - x0, 0.3, 2 * iz, (x0 + sx0) / 2, y, 0) });
      standing.push({ kind: "roof", certainty: slabCert, geo: box(x1 - sx1, 0.3, 2 * iz, (sx1 + x1) / 2, y, 0) });
      standing.push({ kind: "roof", certainty: slabCert, geo: box(sx1 - sx0, 0.3, stairZ0 + iz, vMid, y, (-iz + stairZ0) / 2) });
    } else standing.push({ kind: "roof", certainty: slabCert, geo: box(ox - ix, 0.3, 2 * iz, -(ox + ix) / 2, y, 0) });
  }
  // a low parapet round the flat roof terrace (analogy: flat-roofed brick monasteries elsewhere in eastern India)
  for (const f of faces(hx, hz)) {
    const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]), cx = (f.a[0] + f.b[0]) / 2 - f.n[0] * 0.25, cz = (f.a[1] + f.b[1]) / 2 - f.n[1] * 0.25;
    standing.push({ kind: "brick", certainty: "analogy", geo: f.n[0] ? box(0.5, 0.75, L, cx, lvl(n) + 0.32, cz) : box(L, 0.75, 0.5, cx, lvl(n) + 0.32, cz) });
  }
  for (let i = 0; i < nSt; i++) {
    const h = ((i + 1) / nSt) * sh.value;
    standing.push({ kind: "brick", certainty: stairCert, geo: box(stairW, h, tread, vMid, L0, stairZ0 + (i + 0.5) * tread) });
  }

  // ── verandah ceilings: timber joists under each floor slab, from the cell fronts to the column line. The verandah
  //    walls carry rows of beam holes for them (Monastery 1, AR 1925-26 Pl. VIII b; "beam holes in verandah walls",
  //    Monastery 11), and the floors were "beams and 10 in. of concrete" (Monastery 9) ──
  {
    const jc: Certainty = has(id, "floorConstruction") ? "attested" : "inferred";
    const a0 = inner.x - 0.45, z0 = inner.z - 0.45, cxe = court.x - 0.55, cze = court.z - 0.55;
    for (let f = 1; f <= n; f++) {
      const y = lvl(f) - (f === n ? -0.02 : 0.3) - 0.24;
      // north and south verandahs: joists run north–south
      for (let x = -cxe + 0.4; x < cxe - 0.3; x += 0.8)
        for (const sz of [-1, 1]) standing.push({ kind: "timber", certainty: jc, geo: blk(0.18, 0.24, z0 - cze, x, y, sz * (z0 + cze) / 2) });
      // east and west verandahs: joists run east–west (left open over the stairwell)
      for (let z = -cze + 0.4; z < cze - 0.3; z += 0.8)
        for (const sx of [-1, 1]) {
          if (f === 1 && sx < 0 && z > stairZ0 - 0.2) continue;
          standing.push({ kind: "timber", certainty: jc, geo: blk(a0 - cxe, 0.24, 0.18, sx * (a0 + cxe) / 2, y, z) });
        }
    }
  }

  // ── verandah parapet with column bases, columns, upper parapets ──
  const postCert: Certainty = has(id, "verandahColonnade") || has(id, "verandahSupport") ? "attested" : "analogy";
  const parH = 0.45; // above the verandah floor
  const parapetRing = (y0: number, h: number, out: Part[], kind: Kind, cert: Certainty) => {
    const cx = court.x + PW, cz = court.z + PW;
    for (const sz of [-1, 1]) out.push({ kind, certainty: cert, geo: box(2 * cx, h, PW, 0, y0, sz * (court.z + PW / 2)) });
    for (const sx of [-1, 1]) {
      // gaps in line with the entrance (west) and the shrine passage (east)
      const seg = court.z - gate / 2;
      out.push({ kind, certainty: cert, geo: box(PW, h, seg, sx * (court.x + PW / 2), y0, -(gate / 2 + seg / 2)) });
      out.push({ kind, certainty: cert, geo: box(PW, h, seg, sx * (court.x + PW / 2), y0, gate / 2 + seg / 2) });
    }
    void cz;
  };
  // ground floor: parapet rises from the court to just above the verandah floor
  parapetRing(0, L0 + parH, standing, "stucco", postCert);
  parapetRing(0, L0 + parH, ruin, "stucco", postCert);
  // steps down from the verandah into the court at both openings
  for (const sx of [-1, 1])
    for (let i = 0; i < 2; i++) {
      const g = box(0.35, ((L0 - COURT) * (2 - i)) / 3, gate - 0.2, sx * (court.x - 0.175 - i * 0.35), COURT, 0);
      standing.push({ kind: "brick", certainty: "analogy", geo: g });
      ruin.push({ kind: "brick", certainty: "analogy", geo: g.clone() });
    }
  // upper galleries: carved balustrade along the column line ("balustrades richly adorned": inferred)
  const sq = (hx2: number, hz2: number) => faces(hx2, hz2).map((f) => ({ ...f, n: [-f.n[0], -f.n[1]] as [number, number] }));
  for (let f = 1; f < n; f++)
    for (const e of sq(post.x, post.z)) runAlong(standing, "balustrade_4m", "inferred", e.b, e.a, e.n, lvl(f));
  // tiled pent-roof eaves at each slab edge, sloping into the court ("soaring eaves", "roofs covered with tiles")
  for (let f = 1; f <= n; f++)
    for (const e of sq(court.x - 0.6, court.z - 0.6)) runAlong(standing, "eave_4m", "inferred", e.b, e.a, e.n, lvl(f) - 1.0);
  // corner turrets "like pointed hill-tops" (Huili): small solid spires on the corners of the flat roof terrace,
  // standing on a square base (form by analogy with Pāla shrine spires; place conjecture)
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const cx = sx * (hx - 1.6), cz = sz * (hz - 1.6);
    standing.push({ kind: "brick", certainty: "conjecture", geo: box(1.8, 0.8, 1.8, cx, lvl(n) + 0.32, cz) });
    put(standing, "shikhara", "conjecture", mat4(cx, lvl(n) + 1.12, cz, 0, 0.3, 0.34, 0.3), "brick");
  }
  const posts = (len: number) => Math.max(2, Math.round(len / 3.2));
  const ring: [number, number][] = [];
  const nx = posts(2 * post.x), nz = posts(2 * post.z);
  for (let i = 0; i <= nx; i++) { const x = -post.x + (i * 2 * post.x) / nx; ring.push([x, -post.z], [x, post.z]); }
  for (let i = 1; i < nz; i++) {
    const z = -post.z + (i * 2 * post.z) / nz;
    if (Math.abs(z) < gate / 2 + 0.4) continue; // open bays at the entrance and shrine axis
    ring.push([-post.x, z], [post.x, z]);
  }
  for (const [x, z] of ring) {
    for (let f = 0; f < n; f++) {
      const base = f === 0 ? L0 + parH : lvl(f) + 0.75;
      standing.push({ kind: "stone", certainty: postCert, geo: box(0.5, 0.25, 0.5, x, base, z) });
      put(standing, "column", postCert, mat4(x, base + 0.25, z, 0, 1, lvl(f + 1) - 0.3 - (base + 0.25), 1), "pillar");
    }
    ruin.push({ kind: "stone", certainty: postCert, geo: box(0.5, 0.25, 0.5, x, L0 + parH, z) });
  }

  // ── entrance hall: the west front "breaks forward at regular intervals round wide projecting entrance halls"
  //    (attested, site layout); a full-height bay with a columned porch ("side niches and columnar porch", Monastery 1/4)
  const broad = /broad|grand|projecting/.test(text(id, "stairLocation"));
  const porchCert: Certainty = "inferred";
  const hallW = Math.min(W.value * 0.36, broad ? 15 : 13), hallD = 5.5, wallT = 2.0;
  const hx0 = -hx - hallD; // front face of the bay
  const doorW = gate, doorH = 3.6;
  for (const out of [standing, ruin]) {
    const hh = out === standing ? wallH : RUIN_H;
    out.push({ kind: "floor", certainty: porchCert, geo: box(hallD, L0, hallW, -hx - hallD / 2, 0, 0) });
    for (const sz of [-1, 1]) out.push({ kind: "brick", certainty: porchCert, geo: box(hallD, hh, wallT, -hx - hallD / 2, 0, sz * (hallW / 2 - wallT / 2)) });
    // front wall with the doorway
    const seg = (hallW - 2 * wallT - doorW) / 2;
    for (const sz of [-1, 1]) out.push({ kind: "brick", certainty: porchCert, geo: box(wallT, hh, seg, hx0 + wallT / 2, 0, sz * (doorW / 2 + seg / 2)) });
    if (out === standing) out.push({ kind: "brick", certainty: porchCert, geo: box(wallT, hh - (L0 + doorH), doorW, hx0 + wallT / 2, L0 + doorH, 0) });
  }
  standing.push({ kind: "roof", certainty: porchCert, geo: box(hallD + 0.1, 0.3, hallW, -hx - hallD / 2 - 0.05, wallH + 0.02, 0) });
  // the bay's own plinth, cornice and string course; side niches flanking the door (attested type)
  for (const f of faces(hallD / 2, hallW / 2, -hx - hallD / 2, 0)) {
    if (f.n[0] === 1) continue; // joins the main wall
    const segs: [[number, number], [number, number]][] = f.n[0] === -1 ? [[f.a, [f.a[0], doorW / 2]], [[f.a[0], -doorW / 2], f.b]] : [[f.a, f.b]];
    for (const [a2, b2] of segs) {
      runAlong(standing, "plinth_4m", "analogy", a2, b2, f.n, 0);
      runAlong(ruin, "plinth_4m", "analogy", a2, b2, f.n, 0);
      runAlong(standing, "cornice_4m", "analogy", a2, b2, f.n, wallH - 0.5);
      for (let fl = 1; fl < n; fl++) runAlong(standing, "cornice_4m", "conjecture", a2, b2, f.n, lvl(fl) + 0.3, 0.35);
    }
  }
  // framed panels with dentil bands on the side faces of the entrance bay (Pl. VII e: Monastery 1)
  const panelCert: Certainty = id === "place:monastery-1" ? "attested" : "analogy";
  for (const sz of [-1, 1]) {
    const a: [number, number] = [hx0, sz * hallW / 2], b: [number, number] = [-hx, sz * hallW / 2];
    for (let fl = 0; fl < n; fl++) panel(standing, a, b, [0, sz], hallD / 2, lvl(fl) + 0.9, Math.min(3.4, hallD - 1.4), Math.min(2.0, sh.value - 1.6), panelCert);
  }
  for (const sz of [-1, 1]) {
    put(standing, "niche", "inferred", mat4(hx0, L0 + 0.2, sz * (doorW / 2 + 1.6), facing(-1, 0), 0.9, 1.0, 0.9));
    put(standing, "pilaster", "analogy", mat4(hx0, 0.95, sz * (doorW / 2 + 0.45), facing(-1, 0), 0.8, wallH - 1.45, 1));
    put(standing, "pilaster", "analogy", mat4(hx0, 0.95, sz * (hallW / 2 - 0.4), facing(-1, 0), 0.8, wallH - 1.45, 1));
    // columnar porch in the doorway
    const zc = sz * (doorW / 2 - 0.45);
    standing.push({ kind: "stone", certainty: porchCert, geo: box(0.5, 0.25, 0.5, hx0 + wallT / 2, L0, zc) });
    put(standing, "column", porchCert, mat4(hx0 + wallT / 2, L0 + 0.25, zc, Math.PI / 2, 1.1, doorH - 0.25, 1.1), "pillar");
  }
  // a low parapet round the flat roof terrace of the entrance bay (analogy)
  for (const f of faces(hallD / 2, hallW / 2, -hx - hallD / 2, 0)) if (f.n[0] !== 1) {
    const L = Math.hypot(f.b[0] - f.a[0], f.b[1] - f.a[1]), cx = (f.a[0] + f.b[0]) / 2 - f.n[0] * 0.2, cz = (f.a[1] + f.b[1]) / 2 - f.n[1] * 0.2;
    standing.push({ kind: "brick", certainty: "analogy", geo: f.n[0] ? box(0.4, 0.7, L, cx, wallH + 0.32, cz) : box(L, 0.7, 0.4, cx, wallH + 0.32, cz) });
  }
  // steps up to the hall
  const nPs = Math.ceil(L0 / 0.2);
  for (let i = 0; i < nPs; i++) {
    const h = ((i + 1) / nPs) * L0;
    const g = box(0.32, h, doorW + 2.4, hx0 - (nPs - i - 0.5) * 0.32, 0, 0);
    standing.push({ kind: "brick", certainty: porchCert, geo: g });
    ruin.push({ kind: "brick", certainty: porchCert, geo: g.clone() });
  }
  // massive flat-topped side walls flanking the external stair (AR 1926-27 Pl. VII c–d, Monastery 1 main entrance)
  for (const sz of [-1, 1]) {
    const len = nPs * 0.32 + 0.6, zc = sz * ((doorW + 2.4) / 2 + 0.6);
    for (const out of [standing, ruin]) out.push({ kind: "brick", certainty: "attested", geo: box(len, L0 + 0.75, 1.2, hx0 - len / 2 + 0.6, 0, zc) });
    runAlong(standing, "cornice_4m", "analogy", [hx0 - len + 0.6, zc + sz * 0.6], [hx0 + 0.6, zc + sz * 0.6], [0, sz], L0 + 0.4, 0.35);
  }

  // ── shrine in the bay projecting from the east wall (shrine on the east: attested type), with a corbel-headed
  //    passage running round the sanctum ("corbel-headed passage around east sanctum", Monastery 4, AR 1927-28
  //    Pl. VII a–b; "passage" round the main shrine, Monastery 7 plan, AR 1928-29 Pl. XXXIV) ──
  const shrineCert: Certainty = has(id, "shrineLocation") ? "attested" : "analogy";
  let shrineFront = hx + 2.5;
  if (!small) {
    const scs = resolve(db.claimIndex, "place:monastery-9", "shrineChamberSize");
    const cl = 19.4 * FT, cb = 14 * FT; // Monastery 9: 19 ft 5 in × 14 ft (analogy elsewhere)
    if (scs && id === "place:monastery-9") used.push(scs.claim.id);
    const passCert: Certainty = /monastery-(4|7)$/.test(id) ? "attested" : "analogy";
    const WT = 1.5, P = 1.05, WO = 1.2;
    const x0s = hx + P, x1s = x0s + WT + cb + WT, zs = cl / 2 + WT; // sanctum block
    const xo = x1s + P + WO, zo = zs + P + WO; // outer extent of the bay
    const sh2 = wallH + 1.5, pH = L0 + 2.6, steps = 5, stepH = 0.21, closeY = pH + steps * stepH, outerH = closeY + 0.35;
    standing.push({ kind: "floor", certainty: shrineCert, geo: box(xo - hx, L0, 2 * zo, (hx + xo) / 2, 0, 0) });
    // sanctum: side and back walls rise as a tower; the west wall has the door
    const doorW2 = 2.2, dH = 3.2;
    for (const sz of [-1, 1]) {
      standing.push({ kind: "brick", certainty: shrineCert, geo: box(x1s - x0s, sh2, WT, (x0s + x1s) / 2, 0, sz * (zs - WT / 2)) });
      ruin.push({ kind: "brick", certainty: shrineCert, geo: box(x1s - x0s, RUIN_H, WT, (x0s + x1s) / 2, 0, sz * (zs - WT / 2)) });
      const seg = cl / 2 - doorW2 / 2;
      standing.push({ kind: "brick", certainty: shrineCert, geo: box(WT, sh2, seg, x0s + WT / 2, 0, sz * (doorW2 / 2 + seg / 2)) });
      ruin.push({ kind: "brick", certainty: shrineCert, geo: box(WT, RUIN_H, seg, x0s + WT / 2, 0, sz * (doorW2 / 2 + seg / 2)) });
    }
    standing.push({ kind: "brick", certainty: shrineCert, geo: box(WT, sh2 - (L0 + dH), doorW2, x0s + WT / 2, L0 + dH, 0) });
    standing.push({ kind: "brick", certainty: shrineCert, geo: box(WT, sh2, 2 * zs, x1s - WT / 2, 0, 0) });
    ruin.push({ kind: "brick", certainty: shrineCert, geo: box(WT, RUIN_H, 2 * zs, x1s - WT / 2, 0, 0) });
    standing.push({ kind: "roof", certainty: "conjecture", geo: box(x1s - x0s, 0.4, 2 * zs, (x0s + x1s) / 2, sh2 - 0.4, 0) });
    put(standing, "door", shrineCert, mat4(x0s + WT / 2, L0, 0, facing(-1, 0)));
    // outer walls of the passage
    for (const sz of [-1, 1]) {
      standing.push({ kind: "brick", certainty: passCert, geo: box(xo - hx, outerH, WO, (hx + xo) / 2, 0, sz * (zo - WO / 2)) });
      ruin.push({ kind: "brick", certainty: passCert, geo: box(xo - hx, Math.min(outerH, RUIN_H), WO, (hx + xo) / 2, 0, sz * (zo - WO / 2)) });
    }
    standing.push({ kind: "brick", certainty: passCert, geo: box(WO, outerH, 2 * zo, xo - WO / 2, 0, 0) });
    ruin.push({ kind: "brick", certainty: passCert, geo: box(WO, Math.min(outerH, RUIN_H), 2 * zo, xo - WO / 2, 0, 0) });
    // the corbelled head: brick courses stepping in from both sides until they meet over the passage
    const corbel = (out: Part[], alongX: boolean, c0: number, c1: number, fixedA: number, fixedB: number) => {
      // fixedA/fixedB: the two wall faces bounding the passage (A < B), measured across it
      for (let k = 0; k < steps; k++) {
        const pr = (k + 1) * (P / 2 / steps), y = pH + k * stepH, len = c1 - c0, mid = (c0 + c1) / 2;
        for (const [face, dir] of [[fixedA, 1], [fixedB, -1]] as const) {
          const cAcross = face + (dir * pr) / 2;
          out.push({ kind: "brick", certainty: passCert, geo: alongX ? box(len, stepH, pr, mid, y, cAcross) : box(pr, stepH, len, cAcross, y, mid) });
        }
      }
    };
    for (const sz of [-1, 1]) {
      const A = sz < 0 ? -(zo - WO) : zs, B = sz < 0 ? -zs : zo - WO;
      corbel(standing, true, hx, xo - WO, A, B); // north and south passages
    }
    corbel(standing, false, -(zo - WO), zo - WO, x1s, xo - WO); // east passage
    standing.push({ kind: "roof", certainty: "conjecture", geo: box(xo - hx, 0.35, 2 * zo, (hx + xo) / 2, closeY, 0) });
    for (const f of faces((xo - hx) / 2, zo, (hx + xo) / 2, 0))
      if (f.n[0] !== -1) {
        runAlong(standing, "plinth_4m", "analogy", f.a, f.b, f.n, 0);
        runAlong(standing, "cornice_4m", "analogy", f.a, f.b, f.n, outerH - 0.5);
      }
    for (const f of faces((x1s - x0s) / 2, zs, (x0s + x1s) / 2, 0))
      if (f.n[0] !== -1) runAlong(standing, "cornice_4m", "analogy", f.a, f.b, f.n, sh2 - 0.5);
    // the image on its pedestal against the back wall, facing west down the axis (form conjectural)
    const px = x1s - WT - 0.9;
    shrineFront = px - 0.8;
    standing.push({ kind: "stucco", certainty: "conjecture", geo: box(1.6, 0.9, 2.6, px, L0, 0) });
    put(standing, "niche", "conjecture", mat4(px + 0.3, L0 + 0.9, 0, facing(-1, 0), 1.6, 1.6, 1.6));
  }

  // ── court features ──
  const wellText = text(id, "wellCount");
  const wells = count(resolve(db.claimIndex, id, "wellCount")?.value) ?? (small ? 0 : 1);
  let wellAt: { x: number; z: number } | null = null;
  if (wells > 0) {
    const centre = /centre|center/.test(wellText);
    const wx = centre ? 0 : -court.x * 0.55, wz = centre ? 0 : -court.z * 0.55; // NW quadrant (attested, Monastery 1)
    const wc: Certainty = has(id, "wellCount") ? "attested" : "analogy";
    wellAt = { x: wx, z: wz };
    for (const out of [standing, ruin]) out.push({ kind: "brick", certainty: wc, geo: cyl(1.3, 1.4, 0.8, wx, COURT, wz, 12) });
    standing.push({ kind: "timber", certainty: "conjecture", geo: box(0.15, 2.0, 0.15, wx - 1.1, COURT, wz) });
    standing.push({ kind: "timber", certainty: "conjecture", geo: box(0.15, 2.0, 0.15, wx + 1.1, COURT, wz) });
    standing.push({ kind: "timber", certainty: "conjecture", geo: box(2.35, 0.15, 0.15, wx, COURT + 1.8, wz) });
  }
  // long cooking hearths (chulhas) set into the court pavement towards the middle (attested in several)
  const ovens = count(resolve(db.claimIndex, id, "ovenCount")?.value) ?? (has(id, "ovenCount") ? 2 : 0);
  for (let i = 0; i < Math.min(ovens, 4); i++) {
    const g = box(4.0, 0.45, 0.9, court.x * 0.35, COURT, -3 + i * 2.2);
    standing.push({ kind: "brick", certainty: "attested", geo: g });
    ruin.push({ kind: "brick", certainty: "attested", geo: g.clone() });
  }

  if (id === "place:monastery-1") {
    // central chaitya in the court (attested: "central chaitya", three integuments) — form of the top conjectural
    for (const out of [standing, ruin]) {
      const hh = out === standing ? 1.6 : 1.2;
      out.push({ kind: "brick", certainty: "attested", geo: frustum(10, 10, hh, 0.2, 2, COURT, 0) });
    }
    for (const f of faces(5, 5, 2, 0)) runAlong(standing, "plinth_4m", "analogy", f.a, f.b, f.n, COURT, 0.8);
    put(standing, "votive", "conjecture", mat4(2, COURT + 1.6, 0, 0, 1.7, 1.7, 1.7));
    // two vaulted brick chambers built out from the north side of the court (attested; "true brick vaults")
    for (const vx of [-6, -1]) {
      const z0 = -court.z + 2.2;
      for (const out of [standing, ruin]) {
        const hh = out === standing ? 2.2 : 1.6;
        out.push({ kind: "brick", certainty: "attested", geo: box(4.4, hh, 0.7, vx, COURT, z0 - 1.6) });
        out.push({ kind: "brick", certainty: "attested", geo: box(0.7, hh, 3.9, vx - 1.85, COURT, z0 + 0.15) });
        out.push({ kind: "brick", certainty: "attested", geo: box(0.7, hh, 3.9, vx + 1.85, COURT, z0 + 0.15) });
      }
      // barrel vault spanning the two side walls
      const vault = new THREE.CylinderGeometry(2.2, 2.2, 3.9, 16, 1, false, Math.PI / 2, Math.PI).rotateX(Math.PI / 2).translate(vx, COURT + 2.2, z0 + 0.15);
      standing.push({ kind: "brick", certainty: "attested", geo: vault });
    }
  }

  const moundParts: Part[] = [{ kind: "earth", certainty: "inferred", geo: mound(hx * 1.15, 6.5, hz * 1.15) }];
  const plan: MonasteryPlan = {
    hx, hz, L0, COURT,
    ring: { x: (inner.x + court.x + PW) / 2, z: (inner.z + court.z + PW) / 2 },
    court, front: -hx - 5.5 - 2.2 - 1.5, shrineX: small ? court.x : shrineFront, doors,
    floors: Array.from({ length: n }, (_, f) => lvl(f)), cellDepth: depth,
    hearths: Array.from({ length: Math.min(ovens, 4) }, (_, i) => ({ x: court.x * 0.35, z: -3 + i * 2.2 })),
    well: wellAt,
  };
  return { used, standing, ruin, mound: moundParts, plan };
}

/* ───────────── temples ───────────── */

/**
 * Temple 3, the Main Stūpa, as drawn on EC 1919-20 Pl. II (plan of Main Stupa with subsidiary stupas):
 * walled enclosure ~123 × 140 ft; battered terraces ~98 × 117 ft and ~76 × 96 ft (longer N–S); square corner towers
 * with round interiors in the corners of the second terrace; a ~53 × 51 ft upper terrace and ~36 ft core carrying a
 * round drum ~22 ft across; a walled, brick-paved forecourt and the great stair on the north; round and square votive
 * stūpas on the south and west; a cruciform shrine to the south-east. Heights are scaled to the attested ~50 ft mound.
 * Local frame: north = −z.
 */
function temple3() {
  const used: string[] = [];
  const read = makeReader("place:temple-3", used);
  const H = read("height", metres, { value: 15.2, certainty: "conjecture" });
  const standing: Part[] = [];
  const ruin: Part[] = [];
  const P: Certainty = "inferred"; // dimensions scaled from the plate
  const B = 0.35; // batter of each terrace face
  // terraces [E–W, N–S, height]
  const k = Math.min(1.25, Math.max(0.75, H.value / 15.2));
  const T = [
    { w: 98 * FT, d: 117 * FT, h: 3.2 * k },
    { w: 76 * FT, d: 96 * FT, h: 3.4 * k },
    { w: 53 * FT, d: 51 * FT, h: 2.8 * k },
    { w: 36 * FT, d: 36 * FT, h: 1.6 * k },
  ];
  let y = 0;
  const tops: number[] = [];
  for (const [i, t] of T.entries()) {
    standing.push({ kind: "brick", certainty: P, geo: frustum(t.w, t.d, t.h, B, 0, y, 0) });
    if (i < 2) ruin.push({ kind: "brick", certainty: P, geo: frustum(t.w, t.d, t.h * (i === 1 ? 0.8 : 1), B, 0, y, 0) });
    const hw = t.w / 2, hd = t.d / 2;
    for (const f of faces(hw, hd)) {
      runAlong(standing, "plinth_4m", "analogy", f.a, f.b, f.n, y, Math.min(1, t.h / 3.5));
      // a second, lighter base moulding above the first: the facade rises from stacked mouldings (Pl. XLII)
      if (i < 2) runAlong(standing, "cornice_4m", "attested", f.a, f.b, f.n, y + Math.min(1, t.h / 3.5) * 0.95, 0.28, "stucco");
      runAlong(standing, "cornice_4m", "analogy", f.a, f.b, f.n, y + t.h - 0.55, 0.55);
      if (i < 2) runAlong(ruin, "plinth_4m", "analogy", f.a, f.b, f.n, y, Math.min(1, t.h / 3.5));
      // stucco façade of pilasters and image niches on the 2nd and 3rd terraces (5th stūpa façade, attested)
      if (i === 1 || i === 2) {
        const inset = (pt: [number, number], q: [number, number], d: number): [number, number] => {
          const L = Math.hypot(q[0] - pt[0], q[1] - pt[1]);
          return [pt[0] + ((q[0] - pt[0]) * d) / L, pt[1] + ((q[1] - pt[1]) * d) / L];
        };
        const a2 = inset(f.a, f.b, i === 1 ? 4.2 : 1.2), b2 = inset(f.b, f.a, i === 1 ? 4.2 : 1.2);
        const nOff: [number, number] = [f.n[0] * -B * 0.5, f.n[1] * -B * 0.5]; // follow the batter
        const A: [number, number] = [a2[0] + nOff[0], a2[1] + nOff[1]], Bp: [number, number] = [b2[0] + nOff[0], b2[1] + nOff[1]];
        spaced(standing, "pilaster", "attested", A, Bp, f.n, y + 0.75, 2.6, [0.9, t.h - 1.35, 1], "stucco");
        const half = 1.3;
        const A2 = inset(A, Bp, half), B2 = inset(Bp, A, half);
        if (i === 1) {
          // east elevation (AR 1925-26 Pl. XLII): image niches alternate with panels of standing figures
          spaced(standing, "niche", "attested", A2, B2, f.n, y + 0.8, 5.2, [0.7, Math.min(1, (t.h - 1.4) / 2.1), 0.7]);
          const A3 = inset(A2, B2, 2.6);
          spaced(standing, "standing", "attested", A3, B2, f.n, y + 0.8, 5.2, [0.62, (t.h - 1.5) / 2.7, 0.62], "stucco");
        } else spaced(standing, "niche", "attested", A2, B2, f.n, y + 0.8, 2.6, [0.7, Math.min(1, (t.h - 1.4) / 2.1), 0.7]);
        if (i === 1) spaced(ruin, "niche", "attested", A2, B2, f.n, y + 0.8, 2.6, [0.7, Math.min(0.8, (t.h - 1.4) / 2.1), 0.7]);
      }
    }
    y += t.h;
    tops.push(y);
  }
  // the crowning shrine: Xuanzang saw at Nālandā "a great vihāra, in height about 300 feet, built by Bālāditya-rāja
  // … it resembles the great vihāra built under the Bodhi tree" (Beal II p. 173–174). Which ruin it was is debated;
  // here Site 3 is given the Mahābodhi form — a sanctum on the top terrace under a tall, slightly curved pyramidal
  // spire of niche-bearing stages, an āmalaka and a stūpa finial, with four smaller corner spires.
  // Identification: conjecture. Form: analogy (Mahābodhi). Height kept below the 300 ft of the text.
  const spireCert: Certainty = "conjecture";
  const B0 = T[3].w; // base of the sanctum = top terrace core
  standing.push({ kind: "stucco", certainty: spireCert, geo: box(B0, 3.4, B0, 0, y, 0) });
  for (const f of faces(B0 / 2, B0 / 2)) runAlong(standing, "cornice_4m", "analogy", f.a, f.b, f.n, y + 2.9, 0.5, "stucco");
  put(standing, "door", spireCert, mat4(0, y, -B0 / 2 + 0.6, facing(0, -1), 1.4, 1.3, 1)); // the sanctum opens north, to the stair
  const stages = 14, stageH = 2.35, topW = B0 * 0.3;
  let yy = y + 3.4;
  for (let i = 0; i < stages; i++) {
    const t0 = i / stages, t1 = (i + 1) / stages;
    // a gently convex taper (curvilinear spire)
    const w0 = B0 * 0.86 - (B0 * 0.86 - topW) * Math.pow(t0, 1.35), w1 = B0 * 0.86 - (B0 * 0.86 - topW) * Math.pow(t1, 1.35);
    standing.push({ kind: "stucco", certainty: spireCert, geo: frustum(w0, w0, stageH, (w0 - w1) / 2, 0, yy, 0) });
    // a band of image niches on every face: a central niche and, lower down, two flanking ones
    for (const f of faces(w0 / 2, w0 / 2)) {
      runAlong(standing, "cornice_4m", "analogy", f.a, f.b, f.n, yy + stageH - 0.36, 0.32, "stucco");
      const mid: [number, number] = [(f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2];
      put(standing, "niche", spireCert, mat4(mid[0], yy + 0.35, mid[1], facing(f.n[0], f.n[1]), 0.5, (stageH - 0.8) / 2.1, 0.5), "stucco");
      if (i < 8) for (const sgn of [-0.3, 0.3]) {
        const px = mid[0] + (f.b[0] - f.a[0]) * sgn, pz = mid[1] + (f.b[1] - f.a[1]) * sgn;
        put(standing, "niche", spireCert, mat4(px, yy + 0.35, pz, facing(f.n[0], f.n[1]), 0.4, (stageH - 0.9) / 2.1, 0.4), "stucco");
      }
    }
    yy += stageH;
  }
  // āmalaka (ribbed crowning disc), neck, and a small stūpa finial with a spire of parasols
  standing.push({ kind: "stucco", certainty: spireCert, geo: cyl(topW * 0.42, topW * 0.42, 0.4, 0, yy, 0, 24) });
  standing.push({ kind: "stucco", certainty: spireCert, geo: new THREE.SphereGeometry(topW * 0.62, 32, 10).scale(1, 0.36, 1).translate(0, yy + 0.4 + topW * 0.22, 0) });
  const yf = yy + 0.4 + topW * 0.44;
  standing.push({ kind: "stucco", certainty: spireCert, geo: cyl(topW * 0.28, topW * 0.34, 0.5, 0, yf, 0, 20) });
  standing.push({ kind: "stucco", certainty: spireCert, geo: dome(topW * 0.3, 0, yf + 0.5, 0) });
  standing.push({ kind: "stucco", certainty: spireCert, geo: cyl(0.06, 0.09, 3.2, 0, yf + 0.5 + topW * 0.28, 0, 8) });
  for (const [j, r] of [0.55, 0.42, 0.3].entries())
    standing.push({ kind: "stucco", certainty: spireCert, geo: cyl(r, r * 0.8, 0.12, 0, yf + 1.4 + topW * 0.28 + j * 0.7, 0, 16) });
  // four smaller corner spires on the top terrace
  const cs = T[2].w / 2 - 2.4;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    let yc = tops[2]; // standing on the third terrace, at its corners
    const cx = sx * cs, cz = sz * cs;
    standing.push({ kind: "stucco", certainty: spireCert, geo: box(3.2, 2.2, 3.2, cx, yc, cz) });
    yc += 2.2;
    for (let i = 0; i < 5; i++) {
      const w0 = 2.8 - i * 0.42, w1 = 2.8 - (i + 1) * 0.42;
      standing.push({ kind: "stucco", certainty: spireCert, geo: frustum(w0, w0, 1.2, (w0 - w1) / 2, cx, yc, cz) });
      yc += 1.2;
    }
    standing.push({ kind: "stucco", certainty: spireCert, geo: new THREE.SphereGeometry(0.55, 16, 6).scale(1, 0.4, 1).translate(cx, yc + 0.2, cz) });
    standing.push({ kind: "stucco", certainty: spireCert, geo: cyl(0.05, 0.07, 1.2, cx, yc + 0.35, cz, 6) });
  }

  // corner towers at the corners of the 2nd terrace (AR 1926-27 Pl. VI b, VII a): a square shaft with a projecting
  // central offset on each face, stacked registers of pilastered image niches between heavy moulded bands, a smaller
  // crowning stage, then the circular drum ("square for most of its height and topped by a circular drum": attested)
  const t2 = T[1], tw = 12 * FT;
  for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
    const cx = sx * (t2.w / 2 - tw / 2), cz = sz * (t2.d / 2 - tw / 2);
    const y0 = tops[0], reg = 2.0, nReg = 4, shaft = nReg * reg + 0.5;
    standing.push({ kind: "stucco", certainty: "attested", geo: box(tw, shaft, tw, cx, y0, cz) });
    ruin.push({ kind: "stucco", certainty: "attested", geo: box(tw, t2.h + 1.4, tw, cx, y0, cz) });
    // projecting central offsets (ratha) on all four faces
    const off = tw * 0.46, pr = 0.28;
    standing.push({ kind: "stucco", certainty: "attested", geo: box(off, shaft, tw + 2 * pr, cx, y0, cz) });
    standing.push({ kind: "stucco", certainty: "attested", geo: box(tw + 2 * pr, shaft, off, cx, y0, cz) });
    const ext = tw / 2 + pr;
    for (const f of faces(tw / 2, tw / 2, cx, cz)) runAlong(standing, "plinth_4m", "analogy", f.a, f.b, f.n, y0, 0.55, "stucco");
    for (let r = 0; r < nReg; r++) {
      const yb = y0 + 0.5 + r * reg;
      // moulded band at the top of each register, wrapping the offsets
      for (const f of faces(ext, ext, cx, cz)) runAlong(standing, "cornice_4m", "attested", f.a, f.b, f.n, yb + reg - 0.38, 0.38, "stucco");
      for (const f of faces(ext, ext, cx, cz)) {
        if (!(f.n[0] === sx || f.n[1] === sz)) continue; // the outward faces carry the images
        const mid: [number, number] = [(f.a[0] + f.b[0]) / 2, (f.a[1] + f.b[1]) / 2];
        put(standing, r % 2 ? "niche" : "standing", "attested", mat4(mid[0], yb, mid[1], facing(f.n[0], f.n[1]), 0.55, (reg - 0.45) / (r % 2 ? 2.1 : 2.7), 0.55));
        // pilasters at the corners of the recessed faces
        const ux = f.b[0] - f.a[0], uz = f.b[1] - f.a[1], L = Math.hypot(ux, uz);
        for (const t of [0.12, 0.88]) {
          const px = f.a[0] + ux * t - f.n[0] * pr, pz = f.a[1] + uz * t - f.n[1] * pr;
          put(standing, "pilaster", "attested", mat4(px, yb, pz, facing(f.n[0], f.n[1]), 0.6, reg - 0.4, 1), "stucco");
          void L;
        }
      }
    }
    // smaller crowning stage, then the drum crown
    const yt = y0 + shaft;
    standing.push({ kind: "stucco", certainty: "inferred", geo: box(tw * 0.78, 1.1, tw * 0.78, cx, yt, cz) });
    for (const f of faces(tw * 0.39, tw * 0.39, cx, cz)) runAlong(standing, "cornice_4m", "analogy", f.a, f.b, f.n, yt + 0.7, 0.4, "stucco");
    put(standing, "towertop", "inferred", mat4(cx, yt + 1.1, cz, 0, 0.8, 0.8, 0.8));
  }

  // the great stair on the north, from the forecourt to the top of the 2nd terrace, between stepped side walls
  const rise = tops[1], nSt = Math.ceil(rise / 0.22), tread = 0.32, run = nSt * tread, sw = 6.2;
  const zTop = -t2.d / 2 + 0.6, zBot = zTop - run;
  for (let i = 0; i < nSt; i++) {
    const g = box(sw, ((i + 1) / nSt) * rise, tread, 0, 0, zBot + (i + 0.5) * tread);
    standing.push({ kind: "brick", certainty: "attested", geo: g });
    ruin.push({ kind: "brick", certainty: "attested", geo: g.clone() });
  }
  for (const sx of [-1, 1]) {
    // stepped side wall (AR 1926-27 Pl. VI c–d, VII b): stages stepping down the flight; on the outer face a lower
    // register of standing Buddhas and Bodhisattvas in pilastered niches, a dentilled cornice, seated Buddhas above
    const x = sx * (sw / 2 + 0.7), th = 1.4, stages = 4;
    for (let j = 0; j < stages; j++) {
      const z0 = zBot - 0.4 + (j * (run + 0.4)) / stages, z1 = zBot - 0.4 + ((j + 1) * (run + 0.4)) / stages;
      const top = ((z1 - zBot) / run) * rise + 1.2;
      const g = box(th, top, z1 - z0, x, 0, (z0 + z1) / 2);
      standing.push({ kind: "brick", certainty: "attested", geo: g });
      ruin.push({ kind: "brick", certainty: "attested", geo: box(th, Math.min(top, 1.2 + j * 0.9), z1 - z0, x, 0, (z0 + z1) / 2) });
      const face: [number, number] = [sx, 0], xf = x + sx * th / 2;
      runAlong(standing, "plinth_4m", "analogy", [xf, z0], [xf, z1], face, 0, 0.7);
      runAlong(standing, "cornice_4m", "attested", [xf, z0], [xf, z1], face, top - 0.45, 0.45);
      // registers of images where the stage is tall enough
      const nFig = Math.max(1, Math.floor((z1 - z0) / 1.75));
      if (top > 3.6) {
        spaced(standing, "standing", "attested", [xf, z0], [xf, z1], face, top - 3.6, (z1 - z0) / nFig, [0.62, 0.78, 0.62]);
        runAlong(standing, "cornice_4m", "attested", [xf, z0], [xf, z1], face, top - 1.45, 0.3);
      }
      if (top > 1.9) spaced(standing, "niche", "attested", [xf, z0], [xf, z1], face, top - 1.2, (z1 - z0) / nFig, [0.42, 0.33, 0.42]);
    }
  }

  // enclosure wall with an opening into the north forecourt
  const ew = 123 * FT, ed = 140 * FT;
  const encl = (h: number, out: Part[]) => {
    out.push({ kind: "brick", certainty: P, geo: box(ew, h, 0.9, 0, 0, ed / 2) });
    for (const sx of [-1, 1]) out.push({ kind: "brick", certainty: P, geo: box(0.9, h, ed, sx * ew / 2, 0, 0) });
    const seg = (ew - 9) / 2;
    for (const sx of [-1, 1]) out.push({ kind: "brick", certainty: P, geo: box(seg, h, 0.9, sx * (9 / 2 + seg / 2), 0, -ed / 2) });
  };
  encl(1.8, standing);
  encl(1.0, ruin);
  // forecourt: walled and brick-paved (plan), about 30 × 60 ft
  const fw = 30 * FT, fd = 60 * FT, fz = -ed / 2 - fd / 2;
  for (const out of [standing, ruin]) out.push({ kind: "paving", certainty: P, geo: box(fw, 0.12, fd, 0, 0, fz) });
  for (const sx of [-1, 1]) {
    standing.push({ kind: "brick", certainty: P, geo: box(0.9, 2.4, fd, sx * fw / 2, 0, fz) });
    ruin.push({ kind: "brick", certainty: P, geo: box(0.9, 1.0, fd, sx * fw / 2, 0, fz) });
    runAlong(standing, "cornice_4m", "analogy", [sx * (fw / 2 + 0.45), fz - fd / 2], [sx * (fw / 2 + 0.45), fz + fd / 2], [sx, 0], 1.9, 0.5);
  }

  // votive stūpas, round and square, in rows on the south and west (about fifty attested; plan shows both kinds)
  let v = 0;
  const vot = (x: number, z: number) => {
    const round = (v * 7) % 3 !== 0, sc = 0.75 + ((v * 37) % 10) / 22;
    put(standing, round ? "votiveround" : "votive", "inferred", mat4(x, 0, z, 0, sc, sc, sc));
    ruin.push({ kind: "brick", certainty: "attested", geo: round ? cyl(1.0 * sc, 1.05 * sc, 0.8 * sc, x, 0, z, 16) : box(2.2 * sc, 0.8 * sc, 2.2 * sc, x, 0, z) });
    v++;
  };
  for (let i = 0; i < 12; i++) vot(-ew / 2 + 3 + i * 3.2, ed / 2 + 3.2);
  for (let i = 0; i < 10; i++) vot(-ew / 2 + 5 + i * 3.4, ed / 2 + 6.8);
  for (let i = 0; i < 12; i++) vot(-ew / 2 - 3.2, -ed / 2 + 10 + i * 3.2);
  for (let i = 0; i < 9; i++) vot(-ew / 2 - 6.6, -ed / 2 + 14 + i * 3.4);
  for (let i = 0; i < 6; i++) vot(-ew / 2 + 2.6, ed / 2 - 3 - i * 3.0); // inside the enclosure, south-west
  // cruciform shrine to the south-east (drawn on the plan)
  const cx0 = ew / 2 - 1, cz0 = ed / 2 + 8;
  for (const out of [standing, ruin]) {
    const hh = out === standing ? 3.6 : 1.2;
    out.push({ kind: "brick", certainty: P, geo: box(6.5, hh, 2.6, cx0, 0, cz0) });
    out.push({ kind: "brick", certainty: P, geo: box(2.6, hh, 6.5, cx0, 0, cz0) });
    out.push({ kind: "brick", certainty: P, geo: box(4.2, hh, 4.2, cx0, 0, cz0) });
  }
  put(standing, "shikhara", "conjecture", mat4(cx0, 3.6, cz0, 0, 0.42, 0.32, 0.42));

  return { used, standing, ruin, mound: [{ kind: "earth" as Kind, certainty: "inferred" as Certainty, geo: mound(24, 20, 26) }] };
}

/**
 * Temples 12–14: brick shrines on a high battered platform with moulded base, pilastered and niched faces,
 * a stair on the east between sloping side walls, a hollow sanctum (21 ft square inside, attested for 12 and 13)
 * with an east doorway and image, under a curvilinear tower (inferred for Temple 13, conjecture elsewhere).
 */
function shrineTemple(id: string, opts: { platform: number; height: number; corner: boolean; forecourt?: [number, number] }) {
  const used: string[] = [];
  const read = makeReader(id, used);
  const Pd = read("baseDimensions", metres, { value: opts.platform, certainty: "conjecture" });
  const side = Pd.value > 10 && Pd.value < 60 ? Pd.value : opts.platform;
  const standing: Part[] = [];
  const ruin: Part[] = [];
  const h = opts.height, half = side / 2;
  standing.push({ kind: "brick", certainty: "inferred", geo: frustum(side, side, h, 0.35) });
  ruin.push({ kind: "brick", certainty: "inferred", geo: frustum(side, side, h * 0.85, 0.3) });
  for (const f of faces(half, half)) {
    const segs: [[number, number], [number, number]][] = f.n[0] === 1 ? [[f.a, [f.a[0], -4.4]], [[f.a[0], 4.4], f.b]] : [[f.a, f.b]];
    for (const [a, b] of segs) {
      runAlong(standing, "plinth_4m", "analogy", a, b, f.n, 0);
      runAlong(ruin, "plinth_4m", "analogy", a, b, f.n, 0);
      runAlong(standing, "cornice_4m", "analogy", a, b, f.n, h - 0.55, 0.55);
      // bays of pilasters with image niches on the platform faces (analogy with Temple 2's panelled plinth)
      const nOff: [number, number] = [f.n[0] * -0.17, f.n[1] * -0.17];
      const A: [number, number] = [a[0] + nOff[0], a[1] + nOff[1]], B2: [number, number] = [b[0] + nOff[0], b[1] + nOff[1]];
      spaced(standing, "pilaster", "analogy", A, B2, f.n, 0.95, 3.0, [0.9, h - 1.55, 1]);
      spaced(ruin, "pilaster", "analogy", A, B2, f.n, 0.95, 3.0, [0.9, Math.max(0.5, h * 0.85 - 1.55), 1]);
      const L = Math.hypot(B2[0] - A[0], B2[1] - A[1]);
      if (L > 4) {
        const t = 1.5 / L;
        const A3: [number, number] = [A[0] + (B2[0] - A[0]) * t, A[1] + (B2[1] - A[1]) * t];
        const B3: [number, number] = [B2[0] - (B2[0] - A[0]) * t, B2[1] - (B2[1] - A[1]) * t];
        spaced(standing, "niche", "analogy", A3, B3, f.n, 1.0, 3.0, [0.75, Math.min(1, (h - 1.7) / 2.1), 0.6]);
      }
    }
  }
  // hollow sanctum: 21 ft square inside, 2.5 m walls, doorway on the east
  const inner = 21 * FT, wt = 2.5, ch = inner + 2 * wt, sH = 7.2;
  const sanc = (hh: number, out: Part[], cert: Certainty, h = opts.height) => {
    out.push({ kind: "brick", certainty: cert, geo: box(ch, hh, wt, 0, h, -(inner / 2 + wt / 2)) });
    out.push({ kind: "brick", certainty: cert, geo: box(ch, hh, wt, 0, h, inner / 2 + wt / 2) });
    out.push({ kind: "brick", certainty: cert, geo: box(wt, hh, inner, -(inner / 2 + wt / 2), h, 0) });
    const seg = (inner - 2.0) / 2;
    for (const sz of [-1, 1]) out.push({ kind: "brick", certainty: cert, geo: box(wt, hh, seg, inner / 2 + wt / 2, h, sz * (1.0 + seg / 2)) });
    if (hh > 4) out.push({ kind: "brick", certainty: cert, geo: box(wt, hh - 3.4, 2.0, inner / 2 + wt / 2, h + 3.4, 0) });
  };
  sanc(sH, standing, "attested");
  sanc(2.6, ruin, "attested", h * 0.85); // stands on the broken platform
  standing.push({ kind: "roof", certainty: "conjecture", geo: box(ch, 0.5, ch, 0, h + sH, 0) });
  for (const f of faces(ch / 2, ch / 2)) {
    const segs: [[number, number], [number, number]][] = f.n[0] === 1 ? [[f.a, [f.a[0], -1.6]], [[f.a[0], 1.6], f.b]] : [[f.a, f.b]];
    for (const [a, b] of segs) {
      runAlong(standing, "plinth_4m", "analogy", a, b, f.n, h, 0.7);
      spaced(standing, "pilaster", "analogy", a, b, f.n, h + 0.65, 2.2, [0.8, sH - 1.3, 1]);
    }
    runAlong(standing, "cornice_4m", "analogy", f.a, f.b, f.n, h + sH - 0.5, 0.6);
  }
  put(standing, "door", "analogy", mat4(inner / 2 + wt / 2 + 0.45, h, 0, facing(1, 0), 1.6, 1.55, 1.0));
  // image on a pedestal against the west wall, facing the door
  standing.push({ kind: "stone", certainty: "analogy", geo: box(1.5, 0.9, 2.8, -inner / 2 + 0.75, h, 0) });
  put(standing, "niche", "conjecture", mat4(-inner / 2 + 0.5, h + 0.9, 0, facing(1, 0), 1.5, 1.5, 1.5), "stone");
  // curvilinear tower
  put(standing, "shikhara", id === "place:temple-13" ? "inferred" : "conjecture", mat4(0, h + sH + 0.5, 0, 0, ch / 10, 1.05, ch / 10));
  if (opts.corner) {
    // corner shrines on the platform (attested for Temple 12)
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const x = sx * (half - 3.4), z = sz * (half - 3.4);
      standing.push({ kind: "brick", certainty: "attested", geo: box(4.2, 3.4, 4.2, x, h, z) });
      ruin.push({ kind: "brick", certainty: "attested", geo: box(4.2, 1.6, 4.2, x, h * 0.85, z) });
      for (const f of faces(2.1, 2.1, x, z)) runAlong(standing, "cornice_4m", "analogy", f.a, f.b, f.n, h + 2.9, 0.5);
      put(standing, "shikhara", "conjecture", mat4(x, h + 3.4, z, 0, 0.42, 0.42, 0.42));
    }
  }
  // east stair between sloping side walls (attested for Temples 12 and 13)
  const ns = Math.ceil(h / 0.22), tread = 0.32, run = ns * tread, sw = 7;
  const x1 = half, x0 = half + run;
  for (let i = 0; i < ns; i++) {
    const g = box(tread, ((i + 1) / ns) * h, sw, x0 - (i + 0.5) * tread, 0, 0);
    standing.push({ kind: "brick", certainty: "attested", geo: g });
    ruin.push({ kind: "brick", certainty: "attested", geo: g.clone() });
  }
  for (const sz of [-1, 1]) {
    const z = sz * (sw / 2 + 0.55);
    // side wall along x: build with slopeWall in a rotated frame (swap axes)
    // built along z, then turned so its run lies along +x (rotateY(+90°): z → x, x → −z)
    const g = slopeWall(-z, 1.1, x1 - 0.2, x0 + 0.4, h + 1.0, 1.0).rotateY(Math.PI / 2);
    standing.push({ kind: "brick", certainty: "attested", geo: g });
    ruin.push({ kind: "brick", certainty: "attested", geo: g.clone() });
  }
  if (opts.forecourt) {
    const [fl, fw] = opts.forecourt;
    const g = box(fl, 0.4, fw, x0 + fl / 2, 0, 0);
    standing.push({ kind: "paving", certainty: "attested", geo: g });
    ruin.push({ kind: "paving", certainty: "attested", geo: g.clone() });
  }
  return { used, standing, ruin, mound: [{ kind: "earth" as Kind, certainty: "inferred" as Certainty, geo: mound(side * 0.8, h + 6, side * 0.8) }] };
}

function temple2() {
  const standing: Part[] = [
    { kind: "stone", certainty: "attested", geo: box(20, 1.8, 15, 0, 0, 0) },
    { kind: "earth", certainty: "inferred", geo: box(18, 2.5, 13, 0, 1.8, 0) },
    { kind: "brick", certainty: "conjecture", geo: box(8, 9, 8, 0, 4.3, 0) },
  ];
  const ruin: Part[] = [{ kind: "stone", certainty: "attested", geo: box(20, 1.8, 15, 0, 0, 0) }];
  // the plinth carries ~211 sculptured panels (all different): shown as a run of image panels
  for (const f of faces(10, 7.5)) {
    spaced(standing, "niche", "attested", f.a, f.b, f.n, 0.05, 1.3, [0.55, 0.8, 0.5], "stone");
    spaced(ruin, "niche", "attested", f.a, f.b, f.n, 0.05, 1.3, [0.55, 0.8, 0.5], "stone");
  }
  return { used: [], standing, ruin, mound: [{ kind: "earth" as Kind, certainty: "inferred" as Certainty, geo: mound(14, 4, 11) }] };
}

/* ───────────── support check (development) ───────────── */

/**
 * Parts that rest on nothing: neither on the ground, nor on top of another part, nor fixed to a wall face.
 * Used by scripted checks (window.__floating in dev) so "nothing hovers" is verified, not eyeballed.
 */
export function unsupported(parts: Part[], tol = 0.06) {
  const boxes = parts.map((p) => { p.geo.computeBoundingBox(); return p.geo.boundingBox!.clone(); });
  const out: { kind: Kind; min: number[]; max: number[] }[] = [];
  const okGroups = new Set<number>(), bad: number[] = [];
  const ov = (a0: number, a1: number, b0: number, b1: number) => Math.max(0, Math.min(a1, b1) - Math.max(a0, b0));
  boxes.forEach((b, i) => {
    if (b.min.y < tol) return;
    const size = b.getSize(new THREE.Vector3());
    const area = Math.max(1e-4, size.x * size.z);
    let bearing = 0, side = false, abut = 0;
    boxes.forEach((o, j) => {
      if (j === i) return;
      // bearing: o's top within tol of b's bottom, footprint overlap
      if (o.max.y >= b.min.y - tol && o.max.y <= b.min.y + tol + 0.3 && o.min.y < b.min.y)
        bearing += ov(b.min.x, b.max.x, o.min.x, o.max.x) * ov(b.min.z, b.max.z, o.min.z, o.max.z);
      // a thin façade piece fixed to o's side over at least half its height
      // (slabs count as held when walls pass through them)
      const thin = Math.min(size.x, size.z) < 1.3 || ["roof", "tile", "paint"].includes(parts[i].kind);
      const touches = b.clone().expandByScalar(tol).intersectsBox(o) && ov(b.min.y, b.max.y, o.min.y, o.max.y) >= 0.5 * size.y;
      if (thin && touches) side = true;
      if (["tile", "paint"].includes(parts[i].kind) && b.clone().expandByScalar(tol).intersectsBox(o)) side = true;
      if (touches) abut++;
      // threaded on a post that passes through it (parasols on a finial)
      const os = o.getSize(new THREE.Vector3());
      if (os.x < size.x && os.z < size.z && o.min.y < b.min.y && o.max.y > b.max.y &&
          o.min.x >= b.min.x && o.max.x <= b.max.x && o.min.z >= b.min.z && o.max.z <= b.max.z) side = true;
    });
    const need = parts[i].kind === "roof" || parts[i].kind === "floor" ? 0.08 : 0.4; // slabs span between walls
    const ok = bearing >= need * area || side || abut >= 2; // abut >= 2: a lintel spanning between two walls
    if (ok && parts[i].group) okGroups.add(parts[i].group!);
    if (!ok) bad.push(i);
  });
  for (const i of bad) {
    if (parts[i].group && okGroups.has(parts[i].group!)) continue;
    const b = boxes[i];
      out.push({ kind: parts[i].kind, min: b.min.toArray().map((v) => +v.toFixed(2)), max: b.max.toArray().map((v) => +v.toFixed(2)) });
  }
  return out;
}

/* ───────────── assemble ───────────── */

const CERT_ORDER: Certainty[] = ["conjecture", "analogy", "inferred", "attested"];
function worst(cs: Certainty[]): Certainty {
  return cs.reduce((a, b) => (CERT_ORDER.indexOf(a) <= CERT_ORDER.indexOf(b) ? a : b));
}

function excavationYear(id: string): number | undefined {
  const r = resolve(db.claimIndex, id, "excavationSeason");
  if (!r) return undefined;
  const years = [r.claim, ...r.others].map((c) => firstModernYear(c.value)).filter((y): y is number => !!y);
  return years.length ? Math.min(...years) : undefined;
}

let cache: Structure[] | undefined;
export function buildStructures(): Structure[] {
  return (cache ??= db.layout.structures.map((s) => {
    const place = db.places.get(s.id);
    let g;
    if (s.id === "place:temple-3") g = temple3();
    else if (s.id === "place:temple-12") g = shrineTemple(s.id, { platform: 30, height: 4.6, corner: true });
    else if (s.id === "place:temple-13") g = shrineTemple(s.id, { platform: 26, height: 5.5, corner: false, forecourt: [27, 55] });
    else if (s.id === "place:temple-14") g = shrineTemple(s.id, { platform: 26, height: 5, corner: false });
    else if (s.id === "place:temple-2") g = temple2();
    else {
      // OSM outlines over 70 m include the ~11.6 m west stair; strip it to get the quadrangle.
      const fp = s.footprint;
      const mapped: [number, number] | undefined = fp
        ? [fp.length > 70 ? fp.length - 11.6 : fp.length, fp.width]
        : s.fallbackSize;
      g = monastery(s.id, mapped);
    }
    if (import.meta.env.DEV) {
      const w = window as any;
      (w.__floating ??= {})[s.id] = { standing: unsupported(g.standing), ruin: unsupported(g.ruin) };
    }
    const unexcavated = s.id === "place:monastery-12";
    return {
      id: s.id,
      name: place?.names?.en ?? s.id,
      x: s.x,
      z: s.z,
      rot: s.rot,
      excavatedIn: unexcavated ? Infinity : excavationYear(s.id) ?? 1925,
      built: BUILT[s.id] ?? DEFAULT_BUILT,
      plan: (g as { plan?: MonasteryPlan }).plan,
      usedClaims: g.used,
      states: { standing: mergeParts(g.standing), ruin: mergeParts(g.ruin), mound: mergeParts(g.mound) },
    };
  }));
}

/* ───────────── site chronology (single site-wide span for now) ───────────── */

export const SITE = {
  founding: { earliest: 415, latest: 455 },
  destruction: { earliest: 1190, latest: 1235 },
};

/** Which state a structure is in at `year`, plus a 0..1 rise factor for construction. */
export function stateAt(s: Structure, year: number): { state: State; rise: number } {
  const b = s.built;
  if (year < b.from) return { state: "absent", rise: 0 };
  if (year < b.to) return { state: "rising", rise: Math.max(0.03, (year - b.from) / (b.to - b.from)) };
  if (year < SITE.destruction.earliest) return { state: "standing", rise: 1 };
  if (year < SITE.destruction.latest) return { state: "ruin", rise: 1 };
  if (year < (s.excavatedIn ?? 1925)) return { state: "mound", rise: 1 };
  return { state: "ruin", rise: 1 };
}
