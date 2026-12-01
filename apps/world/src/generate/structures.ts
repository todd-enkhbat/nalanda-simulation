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
import { kit, RUN } from "./kit";
import type { Certainty } from "@nalanda/schema";
import { resolve, toMetres, presence } from "@nalanda/timeline";
import { db, firstModernYear } from "../content";

export type Kind = "brick" | "floor" | "timber" | "roof" | "stone" | "earth" | "stucco" | "paving" | "pillar";
export type State = "absent" | "rising" | "standing" | "ruin" | "mound";
interface Part { kind: Kind; certainty: Certainty; geo: THREE.BufferGeometry }
export interface Mesh { kind: Kind; certainty: Certainty; geometry: THREE.BufferGeometry }
export interface Structure {
  id: string;
  name: string;
  x: number;
  z: number;
  rot: number;
  excavatedIn?: number;
  usedClaims: string[];
  states: Record<"standing" | "ruin" | "mound", Mesh[]>;
}

/* ───────────── helpers ───────────── */

const FT = 0.3048;
const box = (w: number, h: number, d: number, x: number, y: number, z: number) =>
  new THREE.BoxGeometry(Math.max(w, 0.01), Math.max(h, 0.01), Math.max(d, 0.01)).translate(x, y + h / 2, z);
const cyl = (rTop: number, rBot: number, h: number, x: number, y: number, z: number, seg = 12) =>
  new THREE.CylinderGeometry(rTop, rBot, h, seg).translate(x, y + h / 2, z);
const dome = (r: number, x: number, y: number, z: number) =>
  new THREE.SphereGeometry(r, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2).translate(x, y, z);
const mound = (rx: number, ry: number, rz: number) =>
  new THREE.SphereGeometry(1, 28, 10, 0, Math.PI * 2, 0, Math.PI / 2).scale(rx, ry, rz);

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
function put(out: Part[], piece: string, certainty: Certainty, m: THREE.Matrix4, kind?: Kind) {
  for (const p of kit.get(piece) ?? []) out.push({ kind: kind ?? p.kind, certainty, geo: p.geo.clone().applyMatrix4(m) });
}

/** Facing angle so the piece's +z points along the outward normal (nx, nz). */
const facing = (nx: number, nz: number) => Math.atan2(nx, nz);

/** Repeat a 4 m run piece along a straight wall face from a to b (y = base height, sy = vertical stretch). */
function runAlong(out: Part[], piece: string, certainty: Certainty, a: [number, number], b: [number, number], n: [number, number], y: number, sy = 1) {
  const len = Math.hypot(b[0] - a[0], b[1] - a[1]);
  if (len < 0.5) return;
  const k = Math.max(1, Math.round(len / RUN));
  const ry = facing(n[0], n[1]);
  for (let i = 0; i < k; i++) {
    const t = (i + 0.5) / k;
    put(out, piece, certainty, mat4(a[0] + (b[0] - a[0]) * t, y, a[1] + (b[1] - a[1]) * t, ry, len / k / RUN, sy, 1));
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
  const outer = (h: number, out: Part[]) => {
    out.push({ kind: "brick", certainty: dimCert, geo: box(L.value, h, T, 0, 0, -hz + T / 2) });
    out.push({ kind: "brick", certainty: dimCert, geo: box(L.value, h, T, 0, 0, hz - T / 2) });
    const seg = (W.value - gate) / 2;
    for (const sx of [-1, 1]) {
      out.push({ kind: "brick", certainty: dimCert, geo: box(T, h, seg, sx * (hx - T / 2), 0, -hz + seg / 2) });
      out.push({ kind: "brick", certainty: dimCert, geo: box(T, h, seg, sx * (hx - T / 2), 0, hz - seg / 2) });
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
    const segs: [[number, number], [number, number]][] = f.n[0] !== 0
      ? [[f.a, [f.a[0], -f.n[0] * gate / 2]], [[f.a[0], f.n[0] * gate / 2], f.b]]
      : [[f.a, f.b]];
    for (const [a, b] of segs) {
      runAlong(standing, "plinth_4m", "analogy", a, b, f.n, 0);
      runAlong(ruin, "plinth_4m", "analogy", a, b, f.n, 0);
      runAlong(standing, "cornice_4m", "analogy", a, b, f.n, wallH - 0.5);
      for (let fl = 1; fl < n; fl++) runAlong(standing, "cornice_4m", "conjecture", a, b, f.n, lvl(fl) + 0.3, 0.35);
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
    const passage = (a: number, b: number) => si >= 2 && inPassage(a, b);
    for (let i = 0; i <= k; i++) {
      const p = -s.len / 2 + i * w;
      if (passage(p - 0.4, p + 0.4)) continue;
      const part = (y: number, h: number) =>
        s.axis === "x" ? box(0.8, h, depth, p, y, s.fixed) : box(depth, h, 0.8, s.fixed, y, p);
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
      const seg = (w - door) / 2;
      for (const off of [-(door / 2 + seg / 2), door / 2 + seg / 2]) {
        const g = (y: number, h: number) =>
          s.axis === "x" ? box(seg, h, 0.9, c + off, y, lineAt) : box(0.9, h, seg, lineAt, y, c + off);
        standing.push({ kind: "brick", certainty: cellCert, geo: g(L0, cellH) });
        ruin.push({ kind: "brick", certainty: cellCert, geo: g(L0, RUIN_H * 0.8 - L0) });
      }
      // door frame with timber lintel and corbelling (kit), and the wall above it, on every floor
      const dx = s.axis === "x" ? c : lineAt + nrm[0] * 0.45, dz = s.axis === "x" ? lineAt + nrm[1] * 0.45 : c;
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
        const g = s.axis === "x" ? box(Math.min(w - 1.2, 2.0), 0.45, 0.9, c, lvl(f), back) : box(0.9, 0.45, Math.min(w - 1.2, 2.0), back, lvl(f), c);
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
    const y = lvl(f) - 0.3;
    const ox = hx - T, oz = hz - T, ix = court.x - 0.6, iz = court.z - 0.6; // slab overhangs the column line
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
  for (let i = 0; i < nSt; i++) {
    const h = ((i + 1) / nSt) * sh.value;
    standing.push({ kind: "brick", certainty: stairCert, geo: box(stairW, h, tread, vMid, L0, stairZ0 + (i + 0.5) * tread) });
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
  // upper floors: low parapet on the slab edge
  for (let f = 1; f < n; f++) parapetRing(lvl(f), 0.75, standing, "stucco", "conjecture");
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

  // ── entrance hall projecting from the west front ("wide projecting entrance halls", "columnar porch") ──
  const broad = /broad|grand|projecting/.test(text(id, "stairLocation"));
  const porchCert: Certainty = broad || has(id, "entranceFacing") ? "inferred" : "analogy";
  const hallW = broad ? 9.75 : 7.5, hallD = 4.5;
  const hx0 = -hx - hallD;
  standing.push({ kind: "floor", certainty: porchCert, geo: box(hallD, L0, hallW, -hx - hallD / 2, 0, 0) });
  ruin.push({ kind: "floor", certainty: porchCert, geo: box(hallD, L0, hallW, -hx - hallD / 2, 0, 0) });
  for (const sz of [-1, 1]) {
    standing.push({ kind: "brick", certainty: porchCert, geo: box(hallD, L0 + 3.6, 1.0, -hx - hallD / 2, 0, sz * (hallW / 2 - 0.5)) });
    ruin.push({ kind: "brick", certainty: porchCert, geo: box(hallD, Math.min(RUIN_H, 2.4), 1.0, -hx - hallD / 2, 0, sz * (hallW / 2 - 0.5)) });
    // two columns at the front of the hall
    const zc = sz * (gate / 2 - 0.2);
    standing.push({ kind: "stone", certainty: porchCert, geo: box(0.55, 0.3, 0.55, hx0 + 0.5, L0, zc) });
    put(standing, "column", porchCert, mat4(hx0 + 0.5, L0 + 0.3, zc, Math.PI / 2, 1.2, 3.3 - 0.3, 1.2), "pillar");
  }
  standing.push({ kind: "roof", certainty: porchCert, geo: box(hallD + 0.4, 0.35, hallW, -hx - hallD / 2 - 0.2, L0 + 3.6, 0) });
  runAlong(standing, "cornice_4m", "analogy", [hx0 - 0.4, hallW / 2], [hx0 - 0.4, -hallW / 2], [-1, 0], L0 + 3.4, 0.6);
  // steps up to the hall
  const nPs = Math.ceil(L0 / 0.2);
  for (let i = 0; i < nPs; i++) {
    const h = ((i + 1) / nPs) * L0;
    const g = box(0.32, h, Math.min(hallW, gate + 1.5), hx0 - (nPs - i - 0.5) * 0.32, 0, 0);
    standing.push({ kind: "brick", certainty: porchCert, geo: g });
    ruin.push({ kind: "brick", certainty: porchCert, geo: g.clone() });
  }

  // ── shrine chamber in the bay projecting from the east wall (shrine on the east: attested type) ──
  const shrineCert: Certainty = has(id, "shrineLocation") ? "attested" : "analogy";
  if (!small) {
    const scs = resolve(db.claimIndex, "place:monastery-9", "shrineChamberSize");
    const cl = 19.4 * FT, cb = 14 * FT; // Monastery 9: 19 ft 5 in × 14 ft (analogy elsewhere)
    if (scs && id === "place:monastery-9") used.push(scs.claim.id);
    const WT = 1.5, bayD = cb + WT, bayW = cl + 2 * WT, bx0 = hx; // bay starts at the outer east face
    const sh2 = wallH + 1.5;
    standing.push({ kind: "floor", certainty: shrineCert, geo: box(bayD, L0, bayW, bx0 + bayD / 2, 0, 0) });
    for (const sz of [-1, 1]) {
      standing.push({ kind: "brick", certainty: shrineCert, geo: box(bayD, sh2, WT, bx0 + bayD / 2, 0, sz * (bayW / 2 - WT / 2)) });
      ruin.push({ kind: "brick", certainty: shrineCert, geo: box(bayD, RUIN_H, WT, bx0 + bayD / 2, 0, sz * (bayW / 2 - WT / 2)) });
    }
    standing.push({ kind: "brick", certainty: shrineCert, geo: box(WT, sh2, bayW, bx0 + bayD - WT / 2, 0, 0) });
    ruin.push({ kind: "brick", certainty: shrineCert, geo: box(WT, RUIN_H, bayW, bx0 + bayD - WT / 2, 0, 0) });
    standing.push({ kind: "roof", certainty: "conjecture", geo: box(bayD, 0.4, bayW, bx0 + bayD / 2, sh2 - 0.4, 0) });
    for (const f of faces(bayD / 2, bayW / 2, bx0 + bayD / 2, 0))
      if (f.n[0] !== -1) {
        runAlong(standing, "plinth_4m", "analogy", f.a, f.b, f.n, 0);
        runAlong(standing, "cornice_4m", "analogy", f.a, f.b, f.n, sh2 - 0.5);
      }
    // the image on its pedestal against the back wall, facing west down the axis (form conjectural)
    const px = bx0 + bayD - WT - 0.9;
    standing.push({ kind: "stucco", certainty: "conjecture", geo: box(1.6, 0.9, 2.6, px, L0, 0) });
    put(standing, "niche", "conjecture", mat4(px + 0.3, L0 + 0.9, 0, facing(-1, 0), 1.6, 1.6, 1.6));
  }

  // ── court features ──
  const wellText = text(id, "wellCount");
  const wells = count(resolve(db.claimIndex, id, "wellCount")?.value) ?? (small ? 0 : 1);
  if (wells > 0) {
    const centre = /centre|center/.test(wellText);
    const wx = centre ? 0 : -court.x * 0.55, wz = centre ? 0 : -court.z * 0.55; // NW quadrant (attested, Monastery 1)
    const wc: Certainty = has(id, "wellCount") ? "attested" : "analogy";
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

  const moundParts: Part[] = [{ kind: "earth", certainty: "inferred", geo: mound(hx * 1.15, 6.5, hz * 1.15) }];
  return { used, standing, ruin, mound: moundParts };
}

/* ───────────── temples ───────────── */

function temple3() {
  const used: string[] = [];
  const read = makeReader("place:temple-3", used);
  const H = read("height", metres, { value: 15.2, certainty: "conjecture" }); // mound ~50 ft
  const standing: Part[] = [];
  const ruin: Part[] = [];
  const tiers = [
    { s: 34, h: 4.5 },
    { s: 27, h: 4.5 },
    { s: 20, h: 4.0 },
    { s: 13, h: 3.5 },
  ];
  const scale = Math.min(1.25, Math.max(0.7, H.value / 16.5));
  let y = 0;
  for (const [i, tr] of tiers.entries()) {
    const h = tr.h * scale;
    const cert: Certainty = i === 0 ? "conjecture" : "inferred";
    standing.push({ kind: "brick", certainty: cert, geo: box(tr.s, h, tr.s, 0, y, 0) });
    if (i < 3) ruin.push({ kind: "brick", certainty: cert, geo: box(tr.s, h * (i === 2 ? 0.7 : 1), tr.s, 0, y, 0) });
    // corner towers on the 2nd and 3rd tiers (5th-stage stucco towers are attested)
    if (i === 1 || i === 2) {
      for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
        // inset so each tower stands wholly on the terrace (the next tier is 3.5 m smaller each side)
        const cx = sx * (tr.s / 2 - 1.65), cz = sz * (tr.s / 2 - 1.65);
        standing.push({ kind: "stucco", certainty: "attested", geo: box(3.2, 5, 3.2, cx, y + h, cz) });
        // "square for most of its height and topped by a circular drum (dome missing)"
        put(standing, "towertop", "inferred", mat4(cx, y + h + 5, cz));
        // tiers of niches with stucco figures on the outward faces
        for (const f of faces(1.6, 1.6, cx, cz))
          if (f.n[0] === sx || f.n[1] === sz)
            for (const ty of [0.4, 2.6]) spaced(standing, "niche", "attested", f.a, f.b, f.n, y + h + ty, 3, [0.7, 0.9, 0.7]);
        if (i === 1) ruin.push({ kind: "stucco", certainty: "attested", geo: box(3.2, 3, 3.2, cx, y + h, cz) });
      }
    }
    // moulded base and cornice on every tier; pilasters + image niches on the stucco-faced tiers
    for (const f of faces(tr.s / 2, tr.s / 2)) {
      runAlong(standing, "plinth_4m", "analogy", f.a, f.b, f.n, y, 0.8);
      runAlong(standing, "cornice_4m", "analogy", f.a, f.b, f.n, y + h - 0.6, 0.6);
      if (i < 3) runAlong(ruin, "plinth_4m", "analogy", f.a, f.b, f.n, y, 0.8);
      if (i === 1 || i === 2) {
        spaced(standing, "pilaster", "attested", f.a, f.b, f.n, y + 0.76, 3.2, [1, h - 1.4, 1], "stucco");
        const off = 1.6;
        const a2: [number, number] = [f.a[0] + (f.b[0] - f.a[0]) * (off / tr.s), f.a[1] + (f.b[1] - f.a[1]) * (off / tr.s)];
        const b2: [number, number] = [f.b[0] - (f.b[0] - f.a[0]) * (off / tr.s), f.b[1] - (f.b[1] - f.a[1]) * (off / tr.s)];
        spaced(standing, "niche", "attested", a2, b2, f.n, y + 0.8, 3.2, [0.8, Math.min(1, (h - 1.6) / 2.1), 0.8]);
        if (i === 1) spaced(ruin, "niche", "attested", a2, b2, f.n, y + 0.8, 3.2, [0.8, Math.min(1, (h - 1.6) / 2.1), 0.8]);
      }
    }
    y += h;
  }
  // summit shrine (7th stupa: colonnade and shrine on the summit)
  standing.push({ kind: "brick", certainty: "inferred", geo: box(7, 5, 7, 0, y, 0) });
  // "temple-like chamber on the top of the mound: sanctum to the south, vestibule to the north" (attested);
  // its tower roof is conjecture
  put(standing, "shikhara", "conjecture", mat4(0, y + 5, 0, 0, 0.7, 0.55, 0.7));
  runAlong(standing, "cornice_4m", "analogy", [-3.5, -3.5], [3.5, -3.5], [0, -1], y + 4.4, 0.6);
  standing.push({ kind: "timber", certainty: "conjecture", geo: box(1.4, 2.4, 0.3, 0, y, -3.45) }); // north doorway
  // great north stair (attested for the 5th and 6th stupas)
  const run = 22, rise = y - tiers[3].h * scale;
  const nSteps = Math.ceil(rise / 0.25); // walkable risers; the attested stair's riser height is not recorded
  const runLen = Math.max(run, nSteps * 0.3);
  for (let i = 0; i < nSteps; i++) {
    const h = ((i + 1) / nSteps) * rise;
    const g = box(7, h, runLen / nSteps, 0, 0, -tiers[0].s / 2 - runLen + (i + 0.5) * (runLen / nSteps));
    standing.push({ kind: "brick", certainty: "attested", geo: g });
    ruin.push({ kind: "brick", certainty: "attested", geo: g.clone() });
  }
  // votive stupas on the south and west (about fifty attested)
  for (let i = 0; i < 26; i++) {
    const side = i % 2;
    const a = -18 + (i >> 1) * 3;
    const x = side ? -tiers[0].s / 2 - 5 - (i % 3) * 3 : a;
    const z = side ? a : tiers[0].s / 2 + 5 + (i % 3) * 3;
    const sc = 0.75 + ((i * 37) % 10) / 25;
    put(standing, "votive", "inferred", mat4(x, 0, z, 0, sc, sc, sc));
    ruin.push({ kind: "brick", certainty: "attested", geo: box(2.2 * sc, 0.9 * sc, 2.2 * sc, x, 0, z) });
  }
  return { used, standing, ruin, mound: [{ kind: "earth" as Kind, certainty: "inferred" as Certainty, geo: mound(24, 20, 24) }] };
}

function shrineTemple(id: string, opts: { platform: number; height: number; corner: boolean; forecourt?: [number, number] }) {
  const used: string[] = [];
  const read = makeReader(id, used);
  const P = read("baseDimensions", metres, { value: opts.platform, certainty: "conjecture" });
  const side = P.value > 10 && P.value < 60 ? P.value : opts.platform;
  const standing: Part[] = [];
  const ruin: Part[] = [];
  const h = opts.height;
  standing.push({ kind: "brick", certainty: "inferred", geo: box(side, h, side, 0, 0, 0) });
  ruin.push({ kind: "brick", certainty: "inferred", geo: box(side, h * 0.8, side, 0, 0, 0) });
  // shrine chamber (21 ft square inside — attested for Temples 12 and 13)
  const ch = 21 * FT + 2 * 2.5;
  standing.push({ kind: "brick", certainty: "attested", geo: box(ch, 7, ch, 0, h, 0) });
  ruin.push({ kind: "brick", certainty: "attested", geo: box(ch, 3, ch, 0, h * 0.8, 0) });
  // curved tower roof: excavator's inference for Temple 13, conjecture elsewhere
  put(standing, "shikhara", id === "place:temple-13" ? "inferred" : "conjecture", mat4(0, h + 7, 0, 0, ch / 10, 1, ch / 10));
  // plinth mouldings and pilastered walls on the platform and the sanctum
  for (const f of faces(side / 2, side / 2)) {
    runAlong(standing, "plinth_4m", "analogy", f.a, f.b, f.n, 0);
    runAlong(ruin, "plinth_4m", "analogy", f.a, f.b, f.n, 0);
    runAlong(standing, "cornice_4m", "analogy", f.a, f.b, f.n, h - 0.6, 0.6);
  }
  for (const f of faces(ch / 2, ch / 2)) {
    spaced(standing, "pilaster", "analogy", f.a, f.b, f.n, h + 0.2, 2.4, [1, 6, 1]);
    runAlong(standing, "cornice_4m", "analogy", f.a, f.b, f.n, h + 6.4, 0.6);
  }
  if (opts.corner) {
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const g = box(4, 5, 4, (sx * side) / 2.6, h, (sz * side) / 2.6);
      standing.push({ kind: "brick", certainty: "attested", geo: g });
      ruin.push({ kind: "brick", certainty: "attested", geo: box(4, 2, 4, (sx * side) / 2.6, h * 0.8, (sz * side) / 2.6) });
    }
  }
  // east stair (attested for Temples 12 and 13)
  const ns = Math.ceil(h / 0.22);
  for (let i = 0; i < ns; i++) {
    const g = box(14 / ns, ((i + 1) / ns) * h, 7, side / 2 + 14 - (i + 0.5) * (14 / ns), 0, 0);
    standing.push({ kind: "brick", certainty: "attested", geo: g });
    ruin.push({ kind: "brick", certainty: "attested", geo: g.clone() });
  }
  if (opts.forecourt) {
    const [fl, fw] = opts.forecourt;
    const g = box(fl, 0.6, fw, side / 2 + 14 + fl / 2, 0, 0);
    standing.push({ kind: "floor", certainty: "attested", geo: g });
    ruin.push({ kind: "floor", certainty: "attested", geo: g.clone() });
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
      const thin = Math.min(size.x, size.z) < 1.3 || parts[i].kind === "roof";
      const touches = b.clone().expandByScalar(tol).intersectsBox(o) && ov(b.min.y, b.max.y, o.min.y, o.max.y) >= 0.5 * size.y;
      if (thin && touches) side = true;
      if (touches) abut++;
    });
    const need = parts[i].kind === "roof" || parts[i].kind === "floor" ? 0.08 : 0.4; // slabs span between walls
    if (!(bearing >= need * area || side || abut >= 2)) // abut >= 2: a lintel spanning between two walls
      out.push({ kind: parts[i].kind, min: b.min.toArray().map((v) => +v.toFixed(2)), max: b.max.toArray().map((v) => +v.toFixed(2)) });
  });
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
  const rise = presence({ start: SITE.founding }, year);
  if (rise <= 0) return { state: "absent", rise: 0 };
  if (year < SITE.founding.latest) return { state: "rising", rise };
  if (year < SITE.destruction.earliest) return { state: "standing", rise: 1 };
  if (year < SITE.destruction.latest) return { state: "ruin", rise: 1 };
  if (year < (s.excavatedIn ?? 1925)) return { state: "mound", rise: 1 };
  return { state: "ruin", rise: 1 };
}
