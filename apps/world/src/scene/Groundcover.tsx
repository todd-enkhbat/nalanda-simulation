import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useFrame } from "@react-three/fiber";
import type { Structure } from "../generate/structures";
import { stateAt } from "../generate/structures";
import { buildPaths, pathEdge, walkOf, toWorld } from "../sim/paths";
import { footprints, insideFootprint, pondAt, meshHeight, PONDS } from "./terrain";
import { useStore } from "../store";

/**
 * What grows between the buildings and along the ways, in February:
 *  - palāśa (Butea monosperma, 'flame of the forest'), leafless now and covered in orange-red flowers — Huili's
 *    "kanaka flowers of deep red colour" by the pools, which Beal identifies as Butea (attested);
 *  - clumps of kuśa grass (Desmostachya), the coarse sacred grass cut for seats and mats (analogy);
 *  - scrub of ākanda (Calotropis), oleander (karavīra) and jasmine (mallikā) along walls and paths — flowers for
 *    the daily offerings (Yijing: "incense and flowers"; the species are native and in use then; placing is atmosphere);
 *  - small kitchen gardens behind the monasteries, worked by the lay servants (Takakusu on Yijing: the 'pure men'
 *    cultivate for the saṅgha; the gardens' place is reconstruction).
 */
const rng = (seed: number) => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
function vnoise(x: number, z: number) {
  const h = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  return (h(i, j) * (1 - su) + h(i + 1, j) * su) * (1 - sv) + (h(i, j + 1) * (1 - su) + h(i + 1, j + 1) * su) * sv;
}
const flat = (g: THREE.BufferGeometry) => (g.index ? g.toNonIndexed() : g);
function paint(g: THREE.BufferGeometry, f: (x: number, y: number, z: number) => [number, number, number]) {
  const p = g.attributes.position, c = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) c.set(f(p.getX(i), p.getY(i), p.getZ(i)), i * 3);
  g.setAttribute("color", new THREE.BufferAttribute(c, 3));
  return g;
}

/** A shrub: a few lumpy blobs of leaves, normals pointing out from the middle (soft foliage shading), optional flowers. */
function shrubGeo(seed: number, leaf: [number, number, number], flower: [number, number, number] | null, nFlowers = 26) {
  const r = rng(seed), parts: THREE.BufferGeometry[] = [];
  const centre = new THREE.Vector3(0, 0.45, 0);
  for (let k = 0; k < 6; k++) {
    const g = flat(new THREE.IcosahedronGeometry(0.32 + r() * 0.22, 1));
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const s = 0.8 + 0.4 * Math.sin(p.getX(i) * 13 + p.getY(i) * 7 + k); p.setXYZ(i, p.getX(i) * s, p.getY(i) * s * 0.8, p.getZ(i) * s); }
    g.translate((r() - 0.5) * 0.7, 0.3 + r() * 0.45, (r() - 0.5) * 0.7);
    parts.push(g);
  }
  const leaves = mergeGeometries(parts)!;
  const n = new Float32Array(leaves.attributes.position.count * 3), v = new THREE.Vector3();
  for (let i = 0; i < leaves.attributes.position.count; i++) { v.fromBufferAttribute(leaves.attributes.position, i).sub(centre).normalize(); n.set([v.x, v.y, v.z], i * 3); }
  leaves.setAttribute("normal", new THREE.BufferAttribute(n, 3));
  // darker inside and below, lighter on top; clumps of leaves catch the light unevenly
  paint(leaves, (x, y, z) => {
    const n = Math.sin(x * 23.1 + z * 17.3) * Math.sin(y * 19.7 + x * 7.1), k = (0.5 + 0.6 * Math.min(1, y / 0.9)) * (0.78 + 0.32 * n);
    return [leaf[0] * k, leaf[1] * k * (1 + 0.06 * n), leaf[2] * k];
  });
  if (!flower) return leaves;
  const fl: THREE.BufferGeometry[] = [];
  for (let k = 0; k < nFlowers; k++) {
    const a = r() * Math.PI * 2, el = r() * 1.2, rad = 0.55 + r() * 0.15;
    const g = flat(new THREE.OctahedronGeometry(0.05 + r() * 0.03)).translate(Math.cos(a) * Math.cos(el) * rad, 0.5 + Math.sin(el) * rad * 0.7, Math.sin(a) * Math.cos(el) * rad);
    g.deleteAttribute("uv");
    fl.push(paint(g, () => flower));
  }
  leaves.deleteAttribute("uv");
  return mergeGeometries([leaves, ...fl])!;
}

/** A clump of coarse grass: a fan of tapered blades, dark at the root, straw at the tips. */
function tuftGeo(seed: number, dry: number) {
  const r = rng(seed), pos: number[] = [], col: number[] = [];
  const base = [0.2 + 0.3 * dry, 0.3 + 0.1 * dry, 0.1], tip = [0.55 + 0.25 * dry, 0.6 + 0.05 * dry, 0.3 + 0.1 * dry];
  for (let k = 0; k < 11; k++) {
    const a = r() * Math.PI * 2, lean = 0.15 + r() * 0.45, h = 0.55 + r() * 0.5, w = 0.025;
    const ox = (r() - 0.5) * 0.12, oz = (r() - 0.5) * 0.12, tx = ox + Math.cos(a) * lean * h, tz = oz + Math.sin(a) * lean * h;
    const px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    pos.push(ox - px, 0, oz - pz, ox + px, 0, oz + pz, tx, h, tz);
    col.push(...base, ...base, ...tip);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  const n = new Float32Array(pos.length).fill(0);
  for (let i = 0; i < n.length; i += 3) n[i + 1] = 1; // lit like the ground under them
  g.setAttribute("normal", new THREE.BufferAttribute(n, 3));
  return g;
}

/** Palāśa in flower: a crooked trunk, a few spreading limbs, no leaves, dense orange-red flower clusters at the tips. */
function palashGeo(seed: number) {
  const r = rng(seed), wood: THREE.BufferGeometry[] = [], fl: THREE.BufferGeometry[] = [];
  const limb = (a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number) => {
    const d = b.clone().sub(a), L = d.length();
    const g = new THREE.CylinderGeometry(r1, r0, L, 6, 1, true).translate(0, L / 2, 0);
    g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())).translate(a.x, a.y, a.z);
    g.deleteAttribute("uv");
    wood.push(flat(g));
  };
  const top = new THREE.Vector3((r() - 0.5) * 0.8, 3.2 + r() * 1.2, (r() - 0.5) * 0.8);
  limb(new THREE.Vector3(0, -0.2, 0), top, 0.2, 0.13);
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + r() * 0.6, L = 1.6 + r() * 1.6;
    const mid = top.clone().add(new THREE.Vector3(Math.cos(a) * L * 0.55, 0.7 + r() * 0.8, Math.sin(a) * L * 0.55));
    const tip = mid.clone().add(new THREE.Vector3(Math.cos(a + 0.3) * L * 0.5, 0.4 + r() * 0.9, Math.sin(a + 0.3) * L * 0.5));
    limb(top, mid, 0.11, 0.07);
    limb(mid, tip, 0.07, 0.03);
    // flower clusters along the outer limb and round the tip
    for (let q = 0; q < 26; q++) {
      const t = 0.3 + r() * 0.7, c = mid.clone().lerp(tip, t).add(new THREE.Vector3((r() - 0.5) * 0.7, (r() - 0.3) * 0.6, (r() - 0.5) * 0.7));
      const g = flat(new THREE.OctahedronGeometry(0.09 + r() * 0.06)).scale(1, 1.6, 1).translate(c.x, c.y, c.z);
      g.deleteAttribute("uv");
      const hue = r();
      fl.push(paint(g, () => (hue < 0.7 ? [0.95, 0.28 + 0.1 * r(), 0.04] : [0.85, 0.42, 0.08])));
    }
  }
  const w = mergeGeometries(wood)!;
  paint(w, () => [0.33, 0.27, 0.22]);
  return { wood: w, flowers: mergeGeometries(fl)! };
}

interface Spot { x: number; z: number; s: number; r: number; c?: THREE.Color }

function Inst({ geo, mat, spots, shadow = true, sink = 0 }: { geo: THREE.BufferGeometry; mat: THREE.Material; spots: Spot[]; shadow?: boolean; sink?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    spots.forEach((s, i) => {
      m.compose(v.set(s.x, meshHeight(s.x, s.z) - sink * s.s, s.z), q.setFromEuler(e.set(0, s.r, 0)), sc.set(s.s, s.s, s.s));
      ref.current.setMatrixAt(i, m);
      if (s.c) ref.current.setColorAt(i, s.c);
    });
    ref.current.count = spots.length;
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [spots]);
  return <instancedMesh ref={ref} args={[geo, mat, Math.max(1, spots.length)]} castShadow={shadow} receiveShadow />;
}

export function Groundcover({ structures }: { structures: Structure[] }) {
  const year = useStore((s) => s.year);
  const quality = useStore((s) => s.quality);
  const mode = useStore((s) => s.mode);
  const y5 = Math.round(year / 5);
  const geos = useMemo(() => ({
    oleander: shrubGeo(3, [0.2, 0.36, 0.14], [0.95, 0.35, 0.5]),
    jasmine: shrubGeo(5, [0.16, 0.34, 0.12], [1.0, 0.98, 0.9], 40),
    akanda: shrubGeo(7, [0.3, 0.36, 0.26], [0.7, 0.62, 0.82], 10),
    scrub: shrubGeo(9, [0.25, 0.33, 0.13], null),
    tuftGreen: tuftGeo(11, 0.2), tuftDry: tuftGeo(13, 0.85),
    palash: [palashGeo(21), palashGeo(23)],
    veg: shrubGeo(31, [0.22, 0.45, 0.14], null),
  }), []);
  const mats = useMemo(() => ({
    leaf: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }),
    grass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }),
    wood: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.95 }),
    flower: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6, emissive: new THREE.Color("#5a1400"), emissiveIntensity: 0.35 }),
    bed: new THREE.MeshStandardMaterial({ color: "#6b5038", roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
  }), []);
  // wind in the grass clumps and the shrubs
  const wind = useMemo(() => ({ uTime: { value: 0 } }), []);
  useMemo(() => {
    for (const m of [mats.grass, mats.leaf]) {
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = wind.uTime;
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime;").replace("#include <begin_vertex>", `#include <begin_vertex>
          vec4 wp0 = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float bend = max(position.y, 0.0) * max(position.y, 0.0);
          float gust = sin(uTime * 1.5 + wp0.x * 0.2 + wp0.z * 0.13) + 0.4 * sin(uTime * 3.3 + wp0.x * 0.7);
          transformed.x += bend * 0.07 * gust; transformed.z += bend * 0.03 * gust;`);
      };
    }
  }, [mats, wind]);
  useFrame((_, dt) => { wind.uTime.value += dt; });

  const data = useMemo(() => {
    const standing = structures.filter((s) => { const st = stateAt(s, y5 * 5).state; return st === "standing" || st === "rising"; });
    const notMound = structures.filter((s) => stateAt(s, y5 * 5).state !== "mound");
    const lines = buildPaths(structures, y5 * 5);
    const fpIn = footprints(notMound, 0.8), fpNear = footprints(standing, 5), fpWide = footprints(standing, 14);
    const k = quality === "low" ? 0.4 : quality === "medium" ? 0.7 : 1;
    const r = rng(4242);
    const free = (x: number, z: number, onPath = 0.6) => !insideFootprint(fpIn, x, z) && pathEdge(lines, x, z) > onPath && !pondAt(x, z) && !pondAt(x + 2, z) && !pondAt(x - 2, z) && !pondAt(x, z + 2) && !pondAt(x, z - 2);
    const X0 = -260, X1 = 320, Z0 = -660, Z1 = 160;
    const shrubs: Record<"oleander" | "jasmine" | "akanda" | "scrub", Spot[]> = { oleander: [], jasmine: [], akanda: [], scrub: [] };
    const tufts: { g: Spot[]; d: Spot[] } = { g: [], d: [] };
    const tint = (c: number) => new THREE.Color().setHSL(0.25 + (c - 0.5) * 0.05, 0.5, 0.42 + (c - 0.5) * 0.2).multiplyScalar(2.2);
    // shrubs: thick along the foot of walls and the edges of paths, scattered elsewhere
    for (let n = 0; n < 40000 * k; n++) {
      const x = X0 + r() * (X1 - X0), z = Z0 + r() * (Z1 - Z0);
      if (!free(x, z)) continue;
      const pe = pathEdge(lines, x, z), nearWall = insideFootprint(fpNear, x, z), patch = vnoise(x / 30, z / 30);
      const p = nearWall ? 0.75 : pe < 3.5 ? 0.45 : 0.03 + 0.25 * Math.max(0, patch - 0.5);
      if (r() > p) continue;
      const kind = nearWall ? (r() < 0.45 ? "jasmine" : r() < 0.6 ? "oleander" : "scrub") : pe < 3.5 ? (r() < 0.5 ? "akanda" : r() < 0.7 ? "oleander" : "scrub") : r() < 0.6 ? "scrub" : "akanda";
      shrubs[kind].push({ x, z, s: 0.6 + r() * 0.8, r: r() * 6.28, c: new THREE.Color(1, 1, 1).multiplyScalar(0.85 + r() * 0.3) });
    }
    // kuśa and other coarse grass in patches out in the open (the near lawn is drawn blade by blade in Landscape)
    for (let n = 0; n < 60000 * k; n++) {
      const x = X0 + r() * (X1 - X0), z = Z0 + r() * (Z1 - Z0);
      const patch = vnoise(x / 14, z / 14) * 0.7 + vnoise(x / 4, z / 4) * 0.3;
      if (patch < 0.5 || !free(x, z, 0.3) || (insideFootprint(fpWide, x, z) && r() < 0.7)) continue;
      const dry = patch > 0.68 || r() < 0.3;
      (dry ? tufts.d : tufts.g).push({ x, z, s: 0.6 + r() * 0.9 * patch, r: r() * 6.28, c: new THREE.Color(1, 1, 1).multiplyScalar(0.8 + r() * 0.4) });
    }
    // palāśa in flower: by the tanks, along the tracks, and a few by the temples
    const palash: Spot[][] = [[], []];
    for (let n = 0, tries = 0; n < 90 && tries < 9000; tries++) {
      const pd = PONDS[Math.floor(r() * 2)];
      let x: number, z: number;
      if (r() < 0.55) { const side = Math.floor(r() * 4), u = r() - 0.5; x = pd.x + (side < 2 ? u * pd.w : (side === 2 ? -1 : 1) * (pd.w / 2 + 5 + r() * 12)); z = pd.z + (side >= 2 ? u * pd.d : (side === 0 ? -1 : 1) * (pd.d / 2 + 5 + r() * 12)); }
      else { x = X0 + r() * (X1 - X0); z = Z0 + r() * (Z1 - Z0); const pe = pathEdge(lines, x, z); if (!(pe > 3 && pe < 12) && r() < 0.8) continue; }
      if (!free(x, z, 3) || insideFootprint(fpNear, x, z)) continue;
      palash[n % 2].push({ x, z, s: 0.8 + r() * 0.5, r: r() * 6.28 });
      n++;
    }
    // kitchen gardens behind the monasteries: beds of vegetables in rows
    const beds: { x: number; z: number; w: number; d: number; rot: number }[] = [];
    const veg: Spot[] = [];
    for (const s of standing) {
      if (!s.plan || !walkOf(structures, s, footprints(notMound, 2.5))) continue;
      const p = s.plan;
      for (let b = 0; b < 3; b++) {
        const lx = p.hx + 24 + (b % 2) * 11, lz = (b - 1) * p.hz * 0.45;
        const c = toWorld(s, lx, lz);
        if (!free(c.x, c.y, 2) || insideFootprint(fpNear, c.x, c.y)) continue;
        beds.push({ x: c.x, z: c.y, w: 9, d: 7, rot: (s.rot * Math.PI) / 180 });
        for (let row = 0; row < 5; row++) for (let q = 0; q < 8; q++) {
          const w = toWorld(s, lx - 4 + q * 1.15, lz - 2.8 + row * 1.4);
          veg.push({ x: w.x, z: w.y, s: 0.35 + r() * 0.12, r: r() * 6.28, c: new THREE.Color(1, 1, 1).multiplyScalar(0.9 + r() * 0.2) });
        }
      }
    }
    void tint;
    return { shrubs, tufts, palash, beds, veg };
  }, [structures, y5, quality]);

  const bedGeo = useMemo(() => {
    const parts = data.beds.map((b) => {
      const g = new THREE.PlaneGeometry(b.w, b.d, 6, 5).rotateX(-Math.PI / 2).rotateY(b.rot).translate(b.x, 0, b.z);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, meshHeight(p.getX(i), p.getZ(i)) + 0.04);
      g.computeVertexNormals();
      return g;
    });
    return parts.length ? mergeGeometries(parts)! : new THREE.BufferGeometry();
  }, [data.beds]);

  const gone = year > 1250 && year < 1900; // the abandoned site reverted to scrub; these are the living campus's
  if (mode === "plan") return null;
  return (
    <group>
      <Inst geo={geos.oleander} mat={mats.leaf} spots={data.shrubs.oleander} sink={0.12} />
      <Inst geo={geos.jasmine} mat={mats.leaf} spots={data.shrubs.jasmine} sink={0.12} />
      <Inst geo={geos.akanda} mat={mats.leaf} spots={data.shrubs.akanda} sink={0.12} />
      <Inst geo={geos.scrub} mat={mats.leaf} spots={data.shrubs.scrub} sink={0.12} />
      <Inst geo={geos.tuftGreen} mat={mats.grass} spots={data.tufts.g} shadow={false} sink={0.02} />
      <Inst geo={geos.tuftDry} mat={mats.grass} spots={data.tufts.d} shadow={false} sink={0.02} />
      {geos.palash.map((p, i) => (
        <group key={i}>
          <Inst geo={p.wood} mat={mats.wood} spots={data.palash[i]} />
          <Inst geo={p.flowers} mat={mats.flower} spots={data.palash[i]} />
        </group>
      ))}
      {!gone && <mesh geometry={bedGeo} material={mats.bed} receiveShadow />}
      {!gone && <Inst geo={geos.veg} mat={mats.leaf} spots={data.veg} sink={0.05} />}
    </group>
  );
}
