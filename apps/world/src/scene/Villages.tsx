import { signedDistance, bounds, type Point } from "./mapOutlines";
import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { VILLAGES, pondAt, meshHeight } from "./terrain";
import { useStore } from "../store";

/**
 * The villages that fed the monastery, at the sites of today's villages (OpenStreetMap): clusters of mud-walled,
 * thatched houses round a small open ground, each ringed by its mango, palmyra and bamboo groves, with threshing
 * floors at the edge. House form by analogy with the rural houses of the Gangetic plain; atmosphere, not evidence.
 */
function rng(seed: number) { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); }

/** A house: mud walls with a doorway, a hipped thatch roof with eaves overhanging. */
function houseGeo() {
  const walls = new THREE.BoxGeometry(4.2, 2.2, 3.2).translate(0, 1.1, 0);
  const plinth = new THREE.BoxGeometry(4.6, 0.3, 3.6).translate(0, 0.15, 0);
  return { mud: mergeGeometries([walls, plinth].map((g) => g.toNonIndexed()))!, thatch: hipRoof(5.4, 4.4, 1.7).translate(0, 2.15, 0) };
}
function hipRoof(w: number, d: number, h: number) {
  const a = w / 2, b = d / 2, r = Math.max(0.1, a - b);
  const v = [[-a, 0, -b], [a, 0, -b], [a, 0, b], [-a, 0, b], [-r, h, 0], [r, h, 0]];
  const f = [[0, 1, 5, 4], [1, 2, 5], [2, 3, 4, 5], [3, 0, 4]];
  const pos: number[] = [];
  for (const q of f) { const t = q.length === 4 ? [[q[0], q[1], q[2]], [q[0], q[2], q[3]]] : [q]; for (const tri of t) for (const i of tri) pos.push(...v[i]); }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.computeVertexNormals();
  return g;
}

export function Villages() {
  const mode = useStore((s) => s.mode);
  const year = useStore((s) => s.year);
  const data = useMemo(() => {
    const houses: THREE.Matrix4[] = [], trees: THREE.Matrix4[] = [], palms: THREE.Matrix4[] = [], floors: THREE.Matrix4[] = [];
    const m = () => new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    VILLAGES.forEach((v, vi) => {
      const r = rng(vi * 977 + 3);
      const R = 18 + v.size * 1.6;
      const lanes = r() * Math.PI;
      const area=v.core && bounds(v.core), occupied: Point[]=[];
      for (let i = 0, tries=0; i < v.size && tries < v.size*80; tries++) {
        // houses face onto lanes: jittered positions along two crossing lanes
        const along = (r() - 0.5) * R * 2, off = (r() < 0.5 ? -1 : 1) * (5 + r() * 4);
        const lane = i % 2 ? lanes : lanes + Math.PI / 2;
        let x = v.x + Math.cos(lane) * along - Math.sin(lane) * off, z = v.z + Math.sin(lane) * along + Math.cos(lane) * off;
        if (v.core && v.outline && area) {
          x=area.x+(r()-0.5)*area.w; z=area.z+(r()-0.5)*area.d;
          if (Math.hypot(x-v.x,z-v.z)<9 || signedDistance(v.core,x,z)>-5 || signedDistance(v.outline,x,z)>-5) continue;
        }
        if (pondAt(x,z) || occupied.some(([px,pz])=>Math.hypot(x-px,z-pz)<8)) continue;
        occupied.push([x,z]);
        i++;
        const s = 0.8 + r() * 0.5;
        const angle = -lane + (off > 0 ? Math.PI : 0);
        // Seat the broad plinth at its lowest footprint contact on sloping ground.
        let baseY = meshHeight(x,z);
        for (const lx of [-2.3 * s, 0, 2.3 * s]) for (const lz of [-1.8 * s, 0, 1.8 * s]) {
          const sx = x + lx * Math.cos(angle) + lz * Math.sin(angle);
          const sz = z - lx * Math.sin(angle) + lz * Math.cos(angle);
          baseY = Math.min(baseY,meshHeight(sx,sz));
        }
        houses.push(m().compose(new THREE.Vector3(x, baseY - 0.04, z), q.setFromAxisAngle(Y, angle), new THREE.Vector3(s, 0.9 + r() * 0.2, s)));
      }
      // groves round the village
      for (let i = 0; i < v.size * 3; i++) {
        const a = r() * Math.PI * 2, d = R + 6 + r() * 45;
        const x = v.x + Math.cos(a) * d, z = v.z + Math.sin(a) * d;
        if (pondAt(x, z)) continue;
        const s = 0.7 + r() * 0.8;
        (r() < 0.25 ? palms : trees).push(m().compose(new THREE.Vector3(x, meshHeight(x, z) - 0.1, z), q.setFromAxisAngle(Y, r() * 6.28), new THREE.Vector3(s, s, s)));
      }
      // threshing floors: smooth plastered circles at the edge of the fields
      for (let i = 0; i < 2; i++) {
        const a = r() * 6.28, x = v.x + Math.cos(a) * (R + 30), z = v.z + Math.sin(a) * (R + 30);
        floors.push(m().compose(new THREE.Vector3(x, meshHeight(x, z) + 0.03, z), q.identity(), new THREE.Vector3(1, 1, 1)));
      }
    });
    // tree lines and groves across the plain out to ~4.5 km (grove pattern from noise, densest round villages), so the
    // horizon is wooded as it is on the satellite image rather than an empty plain
    const far: THREE.Matrix4[] = [];
    const r = rng(9001);
    const hsh = (i: number, j: number) => { const t = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return t - Math.floor(t); };
    const vn = (x: number, z: number) => { const i = Math.floor(x), j = Math.floor(z), u = x - i, w = z - j, su = u * u * (3 - 2 * u), sw = w * w * (3 - 2 * w);
      return (hsh(i, j) * (1 - su) + hsh(i + 1, j) * su) * (1 - sw) + (hsh(i, j + 1) * (1 - su) + hsh(i + 1, j + 1) * su) * sw; };
    for (let k = 0; far.length < 7000 && k < 60000; k++) {
      const a = r() * Math.PI * 2, d = 900 + Math.pow(r(), 0.8) * 3800;
      const x = 40 + Math.cos(a) * d, z = -260 + Math.sin(a) * d;
      const nearV = VILLAGES.some((v) => Math.hypot(v.x - x, v.z - z) < 160);
      const g = vn(x / 220, z / 220) * 0.7 + vn(x / 60, z / 60) * 0.3;
      if (!nearV && g < 0.6) continue;
      if (pondAt(x, z)) continue;
      const s = 0.9 + r() * 1.2;
      far.push(m().compose(new THREE.Vector3(x, meshHeight(x, z) - 0.2, z), q.setFromAxisAngle(Y, r() * 6.28), new THREE.Vector3(s, s * (0.8 + r() * 0.5), s)));
    }
    return { houses, trees, palms, floors, far };
  }, []);
  const geos = useMemo(() => {
    const h = houseGeo();
    const blobs: THREE.BufferGeometry[] = [];
    const r = rng(41);
    for (let i = 0; i < 9; i++) { const a = r() * 6.28, d = r() * 3.4; blobs.push(new THREE.IcosahedronGeometry(2 + r() * 1.3, 1).translate(Math.cos(a) * d, 5 + (3.4 - d) * 0.6 + r(), Math.sin(a) * d)); }
    const crown = mergeGeometries(blobs)!; crown.computeVertexNormals();
    const trunk = new THREE.CylinderGeometry(0.3, 0.5, 4.5, 6).translate(0, 2.25, 0);
    const palm = mergeGeometries([new THREE.CylinderGeometry(0.2, 0.3, 11, 6).translate(0, 5.5, 0).toNonIndexed(),
      ...Array.from({ length: 10 }, (_, i) => new THREE.ConeGeometry(0.7, 3.6, 3).rotateZ(Math.PI / 2.3).translate(1.7, 10.9, 0).rotateY((i / 10) * 6.28).toNonIndexed())])!;
    const farCrown = mergeGeometries([new THREE.IcosahedronGeometry(3.6, 0).scale(1, 0.85, 1).translate(0, 5.5, 0), new THREE.IcosahedronGeometry(2.6, 0).translate(1.8, 6.6, 0.6), new THREE.CylinderGeometry(0.4, 0.6, 3, 5).translate(0, 1.5, 0).toNonIndexed()])!;
    farCrown.computeVertexNormals();
    return { ...h, crown, trunk, palm, farCrown, floor: new THREE.CircleGeometry(5, 24).rotateX(-Math.PI / 2) };
  }, []);
  const mats = useMemo(() => ({
    mud: new THREE.MeshStandardMaterial({ color: "#9c7b56", roughness: 1 }),
    thatch: new THREE.MeshStandardMaterial({ color: "#8a7446", roughness: 1, flatShading: true }),
    leaf: new THREE.MeshStandardMaterial({ color: "#3b5a29", roughness: 0.95 }),
    bark: new THREE.MeshStandardMaterial({ color: "#4a3a2c", roughness: 1 }),
    palm: new THREE.MeshStandardMaterial({ color: "#56703a", roughness: 0.9, flatShading: true, side: THREE.DoubleSide }),
    floor: new THREE.MeshStandardMaterial({ color: "#b49a74", roughness: 1 }),
    farLeaf: new THREE.MeshLambertMaterial({ color: "#3a5426" }),
  }), []);
  if (mode === "plan" || year < 400) return null;
  return (
    <group>
      <Inst geo={geos.mud} mat={mats.mud} ms={data.houses} />
      <Inst geo={geos.thatch} mat={mats.thatch} ms={data.houses} />
      <Inst geo={geos.trunk} mat={mats.bark} ms={data.trees} />
      <Inst geo={geos.crown} mat={mats.leaf} ms={data.trees} />
      <Inst geo={geos.palm} mat={mats.palm} ms={data.palms} />
      <Inst geo={geos.floor} mat={mats.floor} ms={data.floors} shadow={false} />
      <Inst geo={geos.farCrown} mat={mats.farLeaf} ms={data.far} shadow={false} />
    </group>
  );
}

function Inst({ geo, mat, ms, shadow = true }: { geo: THREE.BufferGeometry; mat: THREE.Material; ms: THREE.Matrix4[]; shadow?: boolean }) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  useLayoutEffect(() => {
    ms.forEach((m, i) => ref.current.setMatrixAt(i, m));
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [ms]);
  return <instancedMesh ref={ref} args={[geo, mat, Math.max(1, ms.length)]} castShadow={shadow} receiveShadow />;
}
