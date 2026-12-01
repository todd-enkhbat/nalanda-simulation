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
import type { Certainty } from "@nalanda/schema";
import { resolve, toMetres, presence } from "@nalanda/timeline";
import { db, firstModernYear } from "../content";

export type Kind = "brick" | "floor" | "timber" | "roof" | "stone" | "earth" | "stucco";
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
    geometry: metreUVs(mergeGeometries(g.map((p) => p.geo), false)!),
  }));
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
  const wallH = n * sh.value + 1.0;
  const cellH = n * sh.value;
  const inner = { x: hx - T - depth, z: hz - T - depth };
  const court = { x: inner.x - 0.9 - V, z: inner.z - 0.9 - V };
  const dimCert = worst([L.certainty, W.certainty]);
  const standing: Part[] = [];
  const ruin: Part[] = [];
  const RUIN_H = Math.min(wallH, 3.6); // ruins today stand ~3–4 m; ASI-rebuilt tops are modern

  // Outer walls (west wall has the entrance gap, east wall the shrine bay)
  const gate = 4.2;
  const outer = (h: number, out: Part[]) => {
    out.push({ kind: "brick", certainty: dimCert, geo: box(L.value, h, T, 0, 0, -hz + T / 2) });
    out.push({ kind: "brick", certainty: dimCert, geo: box(L.value, h, T, 0, 0, hz - T / 2) });
    out.push({ kind: "brick", certainty: dimCert, geo: box(T, h, W.value, hx - T / 2, 0, 0) });
    const seg = (W.value - gate) / 2;
    out.push({ kind: "brick", certainty: dimCert, geo: box(T, h, seg, -hx + T / 2, 0, -hz + seg / 2) });
    out.push({ kind: "brick", certainty: dimCert, geo: box(T, h, seg, -hx + T / 2, 0, hz - seg / 2) });
  };
  outer(wallH, standing);
  outer(RUIN_H, ruin);

  // Cells: distribute the attested count around four ranges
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
    for (let i = 0; i <= k; i++) {
      const p = -s.len / 2 + i * w;
      const part = (h: number) =>
        s.axis === "x" ? box(0.8, h, depth, p, 0, s.fixed) : box(depth, h, 0.8, s.fixed, 0, p);
      standing.push({ kind: "brick", certainty: cellCert, geo: part(cellH) });
      ruin.push({ kind: "brick", certainty: cellCert, geo: part(RUIN_H * 0.8) });
    }
    // Inner cell wall with a door per cell (skip the entrance cell on the west, shrine cell on the east)
    for (let i = 0; i < k; i++) {
      const c = -s.len / 2 + (i + 0.5) * w;
      const isMiddle = i === Math.floor(k / 2);
      if (isMiddle && si >= 2) continue; // passage through east/west ranges
      const door = 1.1;
      const seg = (w - door) / 2;
      for (const off of [-(door / 2 + seg / 2), door / 2 + seg / 2]) {
        const lineAt = s.axis === "x" ? (s.sign < 0 ? -inner.z : inner.z) : s.sign < 0 ? -inner.x : inner.x;
        const g = (h: number) =>
          s.axis === "x" ? box(seg, h, 0.9, c + off, 0, lineAt) : box(0.9, h, seg, lineAt, 0, c + off);
        standing.push({ kind: "brick", certainty: cellCert, geo: g(cellH) });
        ruin.push({ kind: "brick", certainty: cellCert, geo: g(RUIN_H * 0.8) });
      }
      // lintel over the door (timber lintels attested in Monastery 8)
      const lineAt = s.axis === "x" ? (s.sign < 0 ? -inner.z : inner.z) : s.sign < 0 ? -inner.x : inner.x;
      for (let f = 0; f < n; f++) {
        const y = f * sh.value + 2.0;
        const top = sh.value - 2.0;
        standing.push({
          kind: "brick", certainty: cellCert,
          geo: s.axis === "x" ? box(door, top, 0.9, c, y, lineAt) : box(0.9, top, door, lineAt, y, c),
        });
      }
    }
  }

  // Floors / roofs over the cell ranges and verandah (beams + concrete floors attested in Monastery 9)
  const slabCert: Certainty = has(id, "verandahSupport") || has(id, "verandahColonnade") ? "inferred" : "analogy";
  for (let f = 1; f <= n; f++) {
    const y = f * sh.value - 0.3;
    const ox = hx - T, oz = hz - T, ix = court.x, iz = court.z;
    standing.push({ kind: "roof", certainty: slabCert, geo: box(2 * ox, 0.3, oz - iz, 0, y, -(oz + iz) / 2) });
    standing.push({ kind: "roof", certainty: slabCert, geo: box(2 * ox, 0.3, oz - iz, 0, y, (oz + iz) / 2) });
    standing.push({ kind: "roof", certainty: slabCert, geo: box(ox - ix, 0.3, 2 * iz, (ox + ix) / 2, y, 0) });
    standing.push({ kind: "roof", certainty: slabCert, geo: box(ox - ix, 0.3, 2 * iz, -(ox + ix) / 2, y, 0) });
  }

  // Verandah posts: timber on stone bases, ~3 m apart (attested type; spacing by analogy)
  const postCert: Certainty = has(id, "verandahColonnade") || has(id, "verandahSupport") ? "inferred" : "analogy";
  const posts = (len: number) => Math.max(2, Math.round(len / 3.2));
  const ring: [number, number][] = [];
  const nx = posts(2 * court.x), nz = posts(2 * court.z);
  for (let i = 0; i <= nx; i++) { const x = -court.x + (i * 2 * court.x) / nx; ring.push([x, -court.z], [x, court.z]); }
  for (let i = 1; i < nz; i++) { const z = -court.z + (i * 2 * court.z) / nz; ring.push([-court.x, z], [court.x, z]); }
  for (const [x, z] of ring) {
    standing.push({ kind: "stone", certainty: postCert, geo: box(0.6, 0.45, 0.6, x, 0, z) });
    ruin.push({ kind: "stone", certainty: postCert, geo: box(0.6, 0.45, 0.6, x, 0, z) });
    for (let f = 0; f < n; f++)
      standing.push({ kind: "timber", certainty: postCert, geo: box(0.3, sh.value - 0.75, 0.3, x, f * sh.value + 0.45, z) });
  }
  // Upper-storey verandah balustrade
  for (let f = 1; f < n; f++) {
    const y = f * sh.value;
    standing.push({ kind: "timber", certainty: "conjecture", geo: box(2 * court.x, 0.9, 0.15, 0, y, -court.z) });
    standing.push({ kind: "timber", certainty: "conjecture", geo: box(2 * court.x, 0.9, 0.15, 0, y, court.z) });
    standing.push({ kind: "timber", certainty: "conjecture", geo: box(0.15, 0.9, 2 * court.z, -court.x, y, 0) });
    standing.push({ kind: "timber", certainty: "conjecture", geo: box(0.15, 0.9, 2 * court.z, court.x, y, 0) });
  }

  // Courtyard paving + verandah floor
  const pave = box(2 * (hx - T), 0.25, 2 * (hz - T), 0, 0, 0);
  standing.push({ kind: "floor", certainty: dimCert, geo: pave });
  ruin.push({ kind: "floor", certainty: dimCert, geo: pave.clone() });

  // Shrine bay projecting from the centre of the east wall
  const shrineCert: Certainty = has(id, "shrineLocation") ? "attested" : "analogy";
  if (!small) {
    const sw = 9, sd = 6;
    standing.push({ kind: "brick", certainty: shrineCert, geo: box(sd, wallH + 1.5, sw, hx + sd / 2 - 0.5, 0, 0) });
    ruin.push({ kind: "brick", certainty: shrineCert, geo: box(sd, RUIN_H, sw, hx + sd / 2 - 0.5, 0, 0) });
    standing.push({ kind: "stucco", certainty: "conjecture", geo: box(1.2, 2.6, 2.2, hx - T - 0.6, 0.25, 0) });
  }

  // Entrance porch on the west (grand stair where attested)
  const broad = /broad|grand|projecting/.test(text(id, "stairLocation"));
  const pw = broad ? 9.75 : 6, pd = broad ? 11.6 : 5;
  const porchCert: Certainty = broad ? "attested" : "analogy";
  const steps = 6;
  for (let i = 0; i < steps; i++) {
    const h = ((i + 1) / steps) * 1.8;
    const g = box(pd / steps, h, pw, -hx - pd + (i + 0.5) * (pd / steps), 0, 0);
    standing.push({ kind: "brick", certainty: porchCert, geo: g });
    ruin.push({ kind: "brick", certainty: porchCert, geo: g.clone() });
  }

  // SW corner stair block (attested type across monasteries)
  const stairCert: Certainty = /sw|south-west|southwest/.test(text(id, "stairLocation")) ? "attested" : "analogy";
  for (let i = 0; i < 8; i++) {
    const h = ((i + 1) / 8) * sh.value * Math.min(n, 2);
    standing.push({ kind: "brick", certainty: stairCert, geo: box(2.2, h, 1.0, -court.x + 1.5, 0, court.z - 1.2 - i * 1.0) });
  }

  // Well (attested position where stated)
  const wellText = text(id, "wellCount");
  const wells = count(resolve(db.claimIndex, id, "wellCount")?.value) ?? (small ? 0 : 1);
  if (wells > 0) {
    const centre = /centre|center/.test(wellText);
    const wx = centre ? 0 : -court.x * 0.55, wz = centre ? 0 : -court.z * 0.55;
    const wc: Certainty = has(id, "wellCount") ? "attested" : "analogy";
    standing.push({ kind: "brick", certainty: wc, geo: cyl(1.4, 1.4, 0.9, wx, 0, wz, 8) });
    ruin.push({ kind: "brick", certainty: wc, geo: cyl(1.4, 1.4, 0.9, wx, 0, wz, 8) });
  }

  // Ovens / hearths in the courtyard (attested in several monasteries)
  const ovens = count(resolve(db.claimIndex, id, "ovenCount")?.value) ?? 0;
  for (let i = 0; i < Math.min(ovens, 6); i++) {
    const g = box(1.6, 0.6, 1.0, court.x * 0.5, 0, -court.z * 0.6 + i * 3.5);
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
        const cx = (sx * tr.s) / 2, cz = (sz * tr.s) / 2;
        standing.push({ kind: "stucco", certainty: "attested", geo: box(3.2, 5, 3.2, cx, y + h, cz) });
        standing.push({ kind: "stucco", certainty: "conjecture", geo: dome(1.6, cx, y + h + 5, cz) });
        if (i === 1) ruin.push({ kind: "stucco", certainty: "attested", geo: box(3.2, 3, 3.2, cx, y + h, cz) });
      }
    }
    y += h;
  }
  // summit shrine (7th stupa: colonnade and shrine on the summit)
  standing.push({ kind: "brick", certainty: "inferred", geo: box(7, 5, 7, 0, y, 0) });
  standing.push({ kind: "brick", certainty: "conjecture", geo: cyl(0.6, 3.4, 7, 0, y + 5, 0, 4).rotateY(Math.PI / 4) });
  // great north stair (attested for the 5th and 6th stupas)
  const run = 22, rise = y - tiers[3].h * scale;
  for (let i = 0; i < 14; i++) {
    const h = ((i + 1) / 14) * rise;
    const g = box(7, h, run / 14, 0, 0, -tiers[0].s / 2 - run + (i + 0.5) * (run / 14));
    standing.push({ kind: "brick", certainty: "attested", geo: g });
    ruin.push({ kind: "brick", certainty: "attested", geo: g.clone() });
  }
  // votive stupas on the south and west (about fifty attested)
  for (let i = 0; i < 26; i++) {
    const side = i % 2;
    const a = -18 + (i >> 1) * 3;
    const x = side ? -tiers[0].s / 2 - 5 - (i % 3) * 3 : a;
    const z = side ? a : tiers[0].s / 2 + 5 + (i % 3) * 3;
    const g1 = cyl(1, 1.1, 1.4, x, 0, z, 10), g2 = dome(1, x, 1.4, z);
    standing.push({ kind: "stucco", certainty: "attested", geo: g1 }, { kind: "stucco", certainty: "conjecture", geo: g2 });
    ruin.push({ kind: "brick", certainty: "attested", geo: g1.clone() });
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
  standing.push({
    kind: "brick", certainty: id === "place:temple-13" ? "inferred" : "conjecture",
    geo: cyl(1.2, ch / 1.5, 16, 0, h + 7, 0, 4).rotateY(Math.PI / 4),
  });
  standing.push({ kind: "stucco", certainty: "conjecture", geo: cyl(1.6, 1.6, 1, 0, h + 23, 0, 16) });
  if (opts.corner) {
    for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      const g = box(4, 5, 4, (sx * side) / 2.6, h, (sz * side) / 2.6);
      standing.push({ kind: "brick", certainty: "attested", geo: g });
      ruin.push({ kind: "brick", certainty: "attested", geo: box(4, 2, 4, (sx * side) / 2.6, h * 0.8, (sz * side) / 2.6) });
    }
  }
  // east stair (attested for Temples 12 and 13)
  for (let i = 0; i < 10; i++) {
    const g = box(14 / 10, ((i + 1) / 10) * h, 7, side / 2 + 14 - (i + 0.5) * (14 / 10), 0, 0);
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
  return { used: [], standing, ruin, mound: [{ kind: "earth" as Kind, certainty: "inferred" as Certainty, geo: mound(14, 4, 11) }] };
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
