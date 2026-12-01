import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import type { Structure } from "../generate/structures";
import { terrain, pondAt, avenue, distToLine } from "./terrain";

/**
 * Scattered trees around (not inside) the precinct. Purely atmospheric — not evidence:
 * species mix is a generic Bihar plains guess (mango/peepal-like broad crowns, a few palms).
 */

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** Mango-like tree: short thick trunk, broad dense dome of a crown reaching low (Amra groves are attested). */
function broadleaf(seed: number) {
  const r = rng(seed);
  const trunk = new THREE.CylinderGeometry(0.35, 0.6, 3.2, 7).translate(0, 1.6, 0);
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
  return { trunk, crown };
}

function palm() {
  const trunk = new THREE.CylinderGeometry(0.18, 0.28, 9, 6).translate(0, 4.5, 0);
  const fronds: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 9; i++) {
    const g = new THREE.ConeGeometry(0.6, 4.2, 3).rotateZ(Math.PI / 2.4).translate(2, 8.6, 0).rotateY((i / 9) * Math.PI * 2);
    fronds.push(g.index ? g.toNonIndexed() : g);
  }
  return { trunk, crown: mergeGeometries(fronds)! };
}

interface Spot { x: number; z: number; s: number; r: number }

function scatter(structures: Structure[], n: number, seed: number): Spot[] {
  const r = rng(seed);
  const av = avenue(structures);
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
  const out: Spot[] = [];
  let tries = 0;
  while (out.length < n && tries++ < n * 30) {
    // denser in rings around the precinct, sparse far away
    const a = r() * Math.PI * 2;
    const d = 60 + Math.pow(r(), 0.7) * 900;
    const x = 20 + Math.cos(a) * d * 0.7, z = -250 + Math.sin(a) * d;
    if (keep.some((k) => Math.hypot(x - k.x, z - k.z) < k.r)) continue;
    // keep the tanks and the central avenue clear
    if (pondAt(x, z) || pondAt(x + 6, z) || pondAt(x - 6, z) || distToLine(av, x, z) < 14) continue;
    // clump: sometimes add neighbours
    out.push({ x, z, s: 0.7 + r() * 0.7, r: r() * Math.PI * 2 });
    if (r() < 0.5)
      for (let j = 0; j < 3; j++) {
        const nx = x + (r() - 0.5) * 18, nz = z + (r() - 0.5) * 18;
        if (pondAt(nx, nz) || keep.some((k) => Math.hypot(nx - k.x, nz - k.z) < k.r) || distToLine(av, nx, nz) < 14) continue;
        out.push({ x: nx, z: nz, s: 0.6 + r() * 0.6, r: r() * 6.3 });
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
    const all = scatter(structures, 700, 5);
    const kinds = [broadleaf(1), broadleaf(2), broadleaf(3)];
    const p = palm();
    const groups = kinds.map((_, k) => all.filter((_, i) => i % 3 === k && i % 17 !== 4));
    const palms = all.filter((_, i) => i % 17 === 4);
    return { kinds, groups, p, palms };
  }, [structures]);
  const mats = useMemo(
    () => ({
      bark: new THREE.MeshStandardMaterial({ color: "#4a3a2c", roughness: 1 }),
      leaf: [
        new THREE.MeshStandardMaterial({ color: "#2f4a22", roughness: 0.95, flatShading: true }),
        new THREE.MeshStandardMaterial({ color: "#3a5726", roughness: 0.95, flatShading: true }),
        new THREE.MeshStandardMaterial({ color: "#28421f", roughness: 0.95, flatShading: true }),
      ],
      frond: new THREE.MeshStandardMaterial({ color: "#5a7034", roughness: 0.85, flatShading: true, side: THREE.DoubleSide }),
    }),
    [],
  );
  return (
    <>
      {data.kinds.map((k, i) => (
        <group key={i}>
          <Instanced geo={k.trunk} mat={mats.bark} spots={data.groups[i]} />
          <Instanced geo={k.crown} mat={mats.leaf[i]} spots={data.groups[i]} />
        </group>
      ))}
      <Instanced geo={data.p.trunk} mat={mats.bark} spots={data.palms} />
      <Instanced geo={data.p.crown} mat={mats.frond} spots={data.palms} />
    </>
  );
}
