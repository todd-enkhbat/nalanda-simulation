import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { buildStructures, stateAt } from "../generate/structures";
import { useStore } from "../store";

/**
 * Furnishing of the cells, shrines and court hearths — the things a monk owned and used.
 * Evidence: bed recesses / "recessed concrete couches" and "small corner niches" in the cells (ASI, Monasteries 1, 4, 7);
 * the two water-pots (clean and for use), bowl, bedding and robes of the Vinaya (Yijing, analogy); palm-leaf manuscripts
 * between wooden covers (analogy with surviving Pāla-period Nālandā manuscripts); hearths with cooking pots (ASI).
 */
type Item = "mat" | "roll" | "pot" | "pot2" | "bowl" | "stand" | "leaves" | "flower" | "cookpot";
const GEO: Record<Item, THREE.BufferGeometry> = {
  mat: new THREE.BoxGeometry(1.0, 0.025, 0.8),
  roll: new THREE.CylinderGeometry(0.1, 0.1, 0.7, 10).rotateZ(Math.PI / 2),
  pot: new THREE.LatheGeometry([[0, 0], [0.09, 0.01], [0.13, 0.09], [0.12, 0.17], [0.05, 0.22], [0.045, 0.3], [0.055, 0.31]].map(([r, y]) => new THREE.Vector2(r, y)), 12),
  pot2: new THREE.LatheGeometry([[0, 0], [0.12, 0.01], [0.17, 0.12], [0.14, 0.24], [0.1, 0.27], [0.11, 0.29]].map(([r, y]) => new THREE.Vector2(r, y)), 12),
  bowl: new THREE.SphereGeometry(0.11, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(0, 0.11, 0), // open side up, resting on the floor
  stand: new THREE.BoxGeometry(0.6, 0.22, 0.32).translate(0, 0.11, 0),
  leaves: new THREE.BoxGeometry(0.5, 0.09, 0.08).translate(0, 0.045, 0),
  flower: new THREE.SphereGeometry(0.05, 6, 5),
  cookpot: new THREE.SphereGeometry(0.3, 12, 8, 0, Math.PI * 2, 0, Math.PI * 0.62).rotateX(Math.PI).translate(0, 0.28, 0),
};
const MAT: Record<Item, THREE.Material> = {
  mat: new THREE.MeshStandardMaterial({ color: "#b89a62", roughness: 1 }),
  roll: new THREE.MeshStandardMaterial({ color: "#8f3b20", roughness: 0.95 }),
  pot: new THREE.MeshStandardMaterial({ color: "#8a4a2a", roughness: 0.7 }),
  pot2: new THREE.MeshStandardMaterial({ color: "#6e3a22", roughness: 0.75 }),
  bowl: new THREE.MeshStandardMaterial({ color: "#2a211c", roughness: 0.45 }),
  stand: new THREE.MeshStandardMaterial({ color: "#5a3a22", roughness: 0.8 }),
  leaves: new THREE.MeshStandardMaterial({ color: "#c8a86a", roughness: 0.85 }),
  flower: new THREE.MeshStandardMaterial({ color: "#f0a020", roughness: 0.6, emissive: "#2a1500" }),
  cookpot: new THREE.MeshStandardMaterial({ color: "#3a2a22", roughness: 0.6 }),
};

export function Interiors() {
  const year = useStore((s) => s.year);
  const mode = useStore((s) => s.mode);
  const items = useMemo(() => {
    const out: Record<Item, THREE.Matrix4[]> = { mat: [], roll: [], pot: [], pot2: [], bowl: [], stand: [], leaves: [], flower: [], cookpot: [] };
    let seed = 7;
    const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (const s of buildStructures()) {
      const st = stateAt(s, year).state;
      if (!s.plan || (st !== "standing" && st !== "rising")) continue;
      const p = s.plan, rot = (s.rot * Math.PI) / 180, c = Math.cos(rot), sn = Math.sin(rot);
      const W = (lx: number, ly: number, lz: number, yaw = 0, sc = 1) =>
        new THREE.Matrix4().compose(new THREE.Vector3(s.x + lx * c + lz * sn, ly, s.z - lx * sn + lz * c), new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yaw + rot), new THREE.Vector3(sc, sc, sc));
      for (const d of p.doors) {
        // cell frame: n toward the court, t along the range; D is just outside the door
        const t = [-d.nz, d.nx], face = Math.atan2(d.nx, d.nz);
        const inner = 1.5, back = inner + p.cellDepth - 0.45, half = Math.max(0.6, d.w / 2 - 0.35);
        const at = (along: number, depthIn: number) => [d.x - d.nx * depthIn + t[0] * along, d.z - d.nz * depthIn + t[1] * along];
        for (const fy of p.floors) {
          const [mx, mz] = at(0, back);
          out.mat.push(W(mx, fy + 0.46, mz, face));
          const [rx, rz] = at(-half + 0.25, back);
          out.roll.push(W(rx, fy + 0.56, rz, face + Math.PI / 2, 0.9 + r() * 0.2));
          const side = r() < 0.5 ? 1 : -1;
          const [px, pz] = at(side * (half - 0.1), inner + 0.35);
          out.pot.push(W(px, fy, pz, r() * 6));
          const [qx, qz] = at(side * (half - 0.38), inner + 0.3);
          out.pot2.push(W(qx, fy, qz, r() * 6));
          const [sx, sz] = at(-side * (half - 0.4), inner + 0.6);
          out.stand.push(W(sx, fy, sz, face));
          const k = 1 + Math.floor(r() * 3);
          for (let j = 0; j < k; j++) out.leaves.push(W(sx, fy + 0.22 + j * 0.09, sz, face + (r() - 0.5) * 0.15));
          const [bx, bz] = at(-side * (half - 0.15), inner + 1.2);
          out.bowl.push(W(bx, fy, bz));
        }
      }
      // offerings before the shrine image: flowers along the pedestal
      for (let j = 0; j < 14; j++) out.flower.push(W(p.shrineX + 0.1 + r() * 0.5, p.L0 + 0.92, (r() - 0.5) * 2.2));
      // cooking pots on the court hearths
      for (const h of p.hearths) for (const dx of [-1.3, 0, 1.3]) out.cookpot.push(W(h.x + dx, p.COURT + 0.45, h.z));
    }
    return out;
  }, [year]);
  const refs = useRef<Partial<Record<Item, THREE.InstancedMesh>>>({});
  useLayoutEffect(() => {
    for (const k of Object.keys(items) as Item[]) {
      const im = refs.current[k];
      if (!im) continue;
      items[k].forEach((m, i) => im.setMatrixAt(i, m));
      im.count = items[k].length;
      im.instanceMatrix.needsUpdate = true;
      im.computeBoundingSphere();
    }
  }, [items]);
  return (
    <group visible={mode !== "plan"}>
      {(Object.keys(items) as Item[]).map((k) => (
        <instancedMesh key={k} ref={(m) => { if (m) refs.current[k] = m; }} args={[GEO[k], MAT[k], Math.max(1, items[k].length)]} castShadow receiveShadow />
      ))}
    </group>
  );
}
