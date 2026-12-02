import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Structure } from "../generate/structures";
import { terrain, pondAt, avenue, distToLine, PONDS } from "./terrain";
import { buildPaths, pathEdge } from "../sim/paths";
import { SplatCrowns } from "./Splats";

/**
 * Scattered trees around (not inside) the precinct. Purely atmospheric — not evidence:
 * species mix is a generic Bihar plains guess (mango/peepal-like broad crowns, a few palms).
 */

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** Mango-like tree: short thick trunk, broad dense dome of a crown reaching low (Amra groves are attested). */
/** A tapered limb from a to b (for trunks and branches that show under the canopy). */
function limb(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number) {
  const d = b.clone().sub(a), L = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, L, 7).translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return g.translate(a.x, a.y, a.z).toNonIndexed();
}
/** Trunk with flared base, forking into 4–5 limbs that reach up into the crown; banyans add aerial prop-roots. */
function trunkGeo(seed: number, banyan = false) {
  const r = rng(seed * 31 + 7);
  const parts = [limb(new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(0, 3.0, 0), banyan ? 1.0 : 0.62, banyan ? 0.7 : 0.42)];
  const n = banyan ? 6 : 4 + Math.floor(r() * 2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.5, d = (banyan ? 6 : 2.6) + r() * 1.4;
    const tip = new THREE.Vector3(Math.cos(a) * d, (banyan ? 5.2 : 5.6) + r() * 1.2, Math.sin(a) * d);
    parts.push(limb(new THREE.Vector3(0, 2.8, 0), tip, banyan ? 0.42 : 0.3, 0.12));
    if (banyan) {
      // prop roots dropping from the spreading limbs to the ground
      for (const t of [0.55, 0.85]) {
        const p = new THREE.Vector3(0, 2.8, 0).lerp(tip, t);
        parts.push(limb(new THREE.Vector3(p.x, -0.2, p.z), p, 0.14, 0.08));
      }
    }
  }
  return mergeGeometries(parts)!;
}

function broadleaf(seed: number) {
  const r = rng(seed);
  const trunk = trunkGeo(seed, seed === 3);
  const blobs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 16; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 4.2;
    const g = new THREE.IcosahedronGeometry(1.8 + r() * 1.4, 1);
    // dome: lower and wider at the rim, higher in the middle
    g.scale(1, 0.8, 1).translate(Math.cos(a) * d, 4.2 + (4.2 - d) * 0.7 + r() * 0.8, Math.sin(a) * d);
    blobs.push(g);
  }
  const crown = mergeGeometries(blobs.map((b) => (b.index ? b.toNonIndexed() : b)))!;
  // jitter vertices so the crown is not a set of perfect polyhedra
  const p = crown.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + (r() - 0.5) * 0.5, p.getY(i) + (r() - 0.5) * 0.5, p.getZ(i) + (r() - 0.5) * 0.5);
  crown.computeVertexNormals();
  shadeCrown(crown, 3, 10);
  return { trunk, crown };
}

/** Baked shading: darker inside and underneath the crown, lighter at the outer top (cheap ambient occlusion). */
function shadeCrown(g: THREE.BufferGeometry, y0: number, y1: number) {
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const up = THREE.MathUtils.smoothstep(y, y0, y1), out = Math.min(1, Math.hypot(x, z) / 5);
    const k = 0.35 + 0.45 * up + 0.3 * out + (Math.random() - 0.5) * 0.12;
    col.set([k, k * (1.02 + Math.random() * 0.06), k], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
}

/** Small shrub (understorey, field margins). */
function shrub(seed: number) {
  const r = rng(seed);
  const blobs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.IcosahedronGeometry(0.6 + r() * 0.5, 1);
    g.translate((r() - 0.5) * 1.4, 0.5 + r() * 0.4, (r() - 0.5) * 1.4);
    blobs.push(g.toNonIndexed());
  }
  const g = mergeGeometries(blobs)!;
  g.computeVertexNormals();
  shadeCrown(g, 0, 1.4);
  return g;
}

function palm() {
  // palmyra: a straight trunk, slightly swollen, to the crown at ~10.5 m (the leaves themselves are splats near by)
  const trunk = new THREE.LatheGeometry([[0, 0], [0.34, 0], [0.3, 0.6], [0.24, 4], [0.27, 7.5], [0.22, 10.6], [0, 10.7]].map(([r, y]) => new THREE.Vector2(r, y)), 8);
  const fronds: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 12; i++) {
    const g = new THREE.CircleGeometry(1.2, 8, -Math.PI / 2, Math.PI).rotateY(Math.PI / 2).rotateZ(-0.5).translate(1.6, 10.6, 0).rotateY((i / 12) * Math.PI * 2);
    fronds.push(g.index ? g.toNonIndexed() : g);
  }
  return { trunk, crown: mergeGeometries(fronds)! };
}

/** A clump of bamboo: 30–40 culms leaning out from a common root, nodes every ~0.4 m (leaves are splats). */
export function bambooClump(seed: number) {
  const r = rng(seed);
  const culms: THREE.BufferGeometry[] = [];
  const tips: { a: THREE.Vector3; b: THREE.Vector3 }[] = [];
  for (let i = 0; i < 34; i++) {
    const a = r() * 6.28, base = new THREE.Vector3(Math.cos(a) * r() * 1.2, 0, Math.sin(a) * r() * 1.2);
    const lean = 0.08 + r() * 0.3, H = 8 + r() * 5;
    const tip = base.clone().add(new THREE.Vector3(Math.cos(a) * lean * H, H, Math.sin(a) * lean * H));
    culms.push(limb(base, tip, 0.05, 0.025));
    tips.push({ a: base, b: tip });
  }
  return { geo: mergeGeometries(culms)!, tips };
}

interface Spot { x: number; z: number; s: number; r: number; kind?: number }

/**
 * Where trees stand: mango orchards planted in rows (Huili: "at intervals the Amra groves spread over all, their
 * shade"), lines of palmyra palms on the tank embankments (as on every old tank in Bihar), big banyans and peepals
 * by the tanks and the tracks, and lone trees scattered over the plain. Kinds: 0 mango, 1 peepal, 2 banyan, 3 palm.
 */
function scatter(structures: Structure[], n: number, seed: number): Spot[] {
  const r = rng(seed);
  const av = avenue(structures);
  const lines = buildPaths(structures, 700);
  // keep-out discs around every structure (bounding sphere of its standing state + margin)
  const keep = structures.map((s) => {
    const sph = new THREE.Box3();
    for (const m of s.states.standing) {
      m.geometry.computeBoundingBox();
      sph.union(m.geometry.boundingBox!);
    }
    const size = sph.getSize(new THREE.Vector3());
    return { x: s.x, z: s.z, r: Math.hypot(size.x, size.z) / 2 + 8 };
  });
  const ok = (x: number, z: number) =>
    !keep.some((k) => Math.hypot(x - k.x, z - k.z) < k.r) && !pondAt(x, z) && !pondAt(x + 6, z) && !pondAt(x - 6, z) && !pondAt(x, z + 6) && !pondAt(x, z - 6) &&
    distToLine(av, x, z) >= 14 && pathEdge(lines, x, z) > 3.5;
  const out: Spot[] = [];
  // orchards
  for (let g = 0; g < 16; g++) {
    const a = r() * Math.PI * 2, d = 150 + Math.pow(r(), 0.8) * 650;
    const cx = 20 + Math.cos(a) * d * 0.8, cz = -250 + Math.sin(a) * d;
    const rows = 4 + Math.floor(r() * 5), cols = 5 + Math.floor(r() * 6), sp = 9 + r() * 3, rot = (r() - 0.5) * 0.4;
    const c = Math.cos(rot), sn = Math.sin(rot);
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      if (r() < 0.08) continue; // a tree lost here and there
      const u = (i - rows / 2) * sp + (r() - 0.5) * 1.6, v = (j - cols / 2) * sp + (r() - 0.5) * 1.6;
      const x = cx + u * c - v * sn, z = cz + u * sn + v * c;
      if (ok(x, z)) out.push({ x, z, s: 0.75 + r() * 0.35, r: r() * Math.PI * 2, kind: 0 });
    }
  }
  // palmyras along the tank embankments; big trees at the tank corners
  for (const pd of PONDS.slice(0, 2)) {
    const ring = [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]].map(([sx, sz]) => [pd.x + sx * (pd.w / 2 + 11), pd.z + sz * (pd.d / 2 + 11)]);
    for (let e = 0; e < 4; e++) {
      const [ax, az] = ring[e], [bx, bz] = ring[e + 1], L = Math.hypot(bx - ax, bz - az);
      for (let d = 6; d < L - 6; d += 9 + r() * 10) {
        if (r() < 0.25) continue;
        const x = ax + ((bx - ax) * d) / L + (r() - 0.5) * 2, z = az + ((bz - az) * d) / L + (r() - 0.5) * 2;
        if (ok(x, z)) out.push({ x, z, s: 0.85 + r() * 0.35, r: r() * 6.28, kind: 3 });
      }
      const [x, z] = ring[e];
      if (ok(x + 4, z + 4)) out.push({ x: x + 4, z: z + 4, s: 1.1 + r() * 0.4, r: r() * 6.28, kind: r() < 0.5 ? 2 : 1 });
    }
  }
  // lone trees over the plain
  let tries = 0;
  while (out.length < n && tries++ < n * 30) {
    const a = r() * Math.PI * 2;
    const d = 60 + Math.pow(r(), 0.7) * 900;
    const x = 20 + Math.cos(a) * d * 0.7, z = -250 + Math.sin(a) * d;
    if (!ok(x, z)) continue;
    const q = r(), kind = q < 0.4 ? 0 : q < 0.68 ? 1 : q < 0.82 ? 2 : 3;
    out.push({ x, z, s: 0.7 + r() * 0.7, r: r() * Math.PI * 2, kind });
    if (kind !== 3 && r() < 0.35)
      for (let j = 0; j < 2; j++) {
        const nx = x + (r() - 0.5) * 18, nz = z + (r() - 0.5) * 18;
        if (ok(nx, nz)) out.push({ x: nx, z: nz, s: 0.6 + r() * 0.6, r: r() * 6.3, kind: r() < 0.6 ? kind : 0 });
      }
  }
  return out;
}

function Instanced({ geo, mat, spots }: { geo: THREE.BufferGeometry; mat: THREE.Material; spots: Spot[] }) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    spots.forEach((s, i) => {
      q.setFromEuler(e.set(0, s.r, 0));
      m.compose(new THREE.Vector3(s.x, terrain(s.x, s.z) - 0.1, s.z), q, new THREE.Vector3(s.s, s.s, s.s));
      ref.current.setMatrixAt(i, m);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [spots]);
  return <instancedMesh ref={ref} args={[geo, mat, spots.length]} castShadow receiveShadow />;
}

export function Vegetation({ structures }: { structures: Structure[] }) {
  const data = useMemo(() => {
    const all = scatter(structures, 1700, 5);
    const kinds = [broadleaf(1), broadleaf(2), broadleaf(3)];
    const p = palm();
    const groups = kinds.map((_, k) => all.filter((t) => t.kind === k));
    const palms = all.filter((t) => t.kind === 3);
    // shrubs round the trees and along field margins
    const rr = rng(77);
    const shrubs = all.flatMap((t) => (rr() < 0.6 ? [{ x: t.x + (rr() - 0.5) * 12, z: t.z + (rr() - 0.5) * 12, s: 0.6 + rr() * 0.9, r: rr() * 6 }] : []))
      .filter((q) => !pondAt(q.x, q.z));
    // near the precinct the canopies are Gaussian splats; the polygon crowns there only cast shadows
    const near = (t: Spot) => Math.hypot(t.x - 40, t.z + 260) < 480;
    const crowns = groups.flatMap((g, k) => g.filter(near).map((t) => ({ ...t, kind: k })));
    // bamboo clumps along the tank banks near the precinct
    const bam = bambooClump(5);
    const rb = rng(88);
    const bamboo: Spot[] = [];
    for (const pd of PONDS.slice(0, 2)) for (let k = 0; k < 14; k++) {
      const side = Math.floor(rb() * 4), u = rb() - 0.5;
      const x = pd.x + (side < 2 ? u * pd.w : (side === 2 ? -1 : 1) * (pd.w / 2 + 7 + rb() * 6));
      const z = pd.z + (side >= 2 ? u * pd.d : (side === 0 ? -1 : 1) * (pd.d / 2 + 7 + rb() * 6));
      if (!pondAt(x, z)) bamboo.push({ x, z, s: 0.8 + rb() * 0.5, r: rb() * 6.28 });
    }
    return { bam, bamboo, kinds, groups, p, palms, shrub: shrub(9), shrubs, crowns, nearG: groups.map((g) => g.filter(near)), nearPalms: palms.filter(near).map((t) => ({ ...t, kind: 0 })), farPalms: palms.filter((t) => !near(t)), farG: groups.map((g) => g.filter((t) => !near(t))) };
  }, [structures]);
  const mats = useMemo(
    () => ({
      bark: new THREE.MeshStandardMaterial({ color: "#4a3a2c", roughness: 1 }),
      leaf: [
        new THREE.MeshStandardMaterial({ color: "#3d5e2a", roughness: 0.9, vertexColors: true }),
        new THREE.MeshStandardMaterial({ color: "#4a6c2e", roughness: 0.9, vertexColors: true }),
        new THREE.MeshStandardMaterial({ color: "#33522a", roughness: 0.9, vertexColors: true }),
      ],
      culm: new THREE.MeshStandardMaterial({ color: "#7d8a3e", roughness: 0.6 }),
      shadowOnly: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
      frond: new THREE.MeshStandardMaterial({ color: "#5a7034", roughness: 0.85, flatShading: true, side: THREE.DoubleSide }),
    }),
    [],
  );
  return (
    <>
      {data.kinds.map((k, i) => (
        <group key={i}>
          <Instanced geo={k.trunk} mat={mats.bark} spots={data.groups[i]} />
          <Instanced geo={k.crown} mat={mats.leaf[i]} spots={data.farG[i]} />
          <Instanced geo={k.crown} mat={mats.shadowOnly} spots={data.nearG[i]} />
        </group>
      ))}
      <SplatCrowns crowns={data.crowns} palms={data.nearPalms} bamboo={data.bamboo} bambooTips={data.bam.tips} />
      <Instanced geo={data.bam.geo} mat={mats.culm} spots={data.bamboo} />
      <Instanced geo={data.p.trunk} mat={mats.bark} spots={data.palms} />
      <Instanced geo={data.p.crown} mat={mats.frond} spots={data.farPalms} />
      <Instanced geo={data.shrub} mat={mats.leaf[1]} spots={data.shrubs} />
    </>
  );
}
