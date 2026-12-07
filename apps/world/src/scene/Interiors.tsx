import { useLayoutEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as THREE from "three";
import { buildStructures, stateAt } from "../generate/structures";
import { sleepingMat, lowStand, folioPacket, flowerDish, offeringBurner, colouredSurface } from "../generate/furnishings";
import { cookingPot, potOffsets } from "../generate/construction";
import {lessonBay} from "../sim/rooms";
import {toLocal} from "../generate/placement";
import { useStore } from "../store";

/**
 * Furnishing of the cells, shrines and court hearths — the things a monk owned and used.
 * Evidence: bed recesses / "recessed concrete couches" and "small corner niches" in the cells (ASI, Monasteries 1, 4, 7);
 * the two water-pots (clean and for use), bowl, bedding and robes of the Vinaya (Yijing, analogy); palm-leaf manuscripts
 * between wooden covers (analogy with surviving Pāla-period Nālandā manuscripts); hearths with cooking pots (ASI).
 */
type Item = "mat" | "roll" | "pot" | "pot2" | "bowl" | "stand" | "leaves" | "flower" | "burner" | "cookpot";
const GEO: Record<Item, THREE.BufferGeometry> = {
  mat: sleepingMat(),
  roll: new THREE.CylinderGeometry(0.1, 0.1, 0.7, 10).rotateZ(Math.PI / 2),
  pot: new THREE.LatheGeometry([[0, 0], [0.09, 0.01], [0.13, 0.09], [0.12, 0.17], [0.05, 0.22], [0.045, 0.3], [0.055, 0.31]].map(([r, y]) => new THREE.Vector2(r, y)), 12),
  pot2: new THREE.LatheGeometry([[0, 0], [0.12, 0.01], [0.17, 0.12], [0.14, 0.24], [0.1, 0.27], [0.11, 0.29]].map(([r, y]) => new THREE.Vector2(r, y)), 12),
  bowl: new THREE.SphereGeometry(0.11, 12, 6, 0, Math.PI * 2, Math.PI / 2, Math.PI / 2).translate(0, 0.11, 0), // open side up, resting on the floor
  stand: lowStand(),
  leaves: folioPacket(),
  flower: flowerDish(),
  burner: offeringBurner(),
  cookpot: cookingPot(),
};
const MAT: Record<Item, THREE.Material> = {
  mat: colouredSurface,
  roll: new THREE.MeshStandardMaterial({ color: "#8f3b20", roughness: 0.95 }),
  pot: new THREE.MeshStandardMaterial({ color: "#8a4a2a", roughness: 0.7 }),
  pot2: new THREE.MeshStandardMaterial({ color: "#6e3a22", roughness: 0.75 }),
  bowl: new THREE.MeshStandardMaterial({ color: "#2a211c", roughness: 0.45 }),
  stand: colouredSurface,
  leaves: colouredSurface,
  flower: colouredSurface,
  burner: colouredSurface,
  cookpot: new THREE.MeshStandardMaterial({ color: "#3a2a22", roughness: 0.6 }),
};

export function Interiors() {
  const dating = useStore((s) => s.dating);
  const year = useStore((s) => s.year);
  const mode = useStore((s) => s.mode);
  const items = useMemo(() => {
    const out: Record<Item, THREE.Matrix4[]> = { mat: [], roll: [], pot: [], pot2: [], bowl: [], stand: [], leaves: [], flower: [], burner: [], cookpot: [] };
    let seed = 7;
    const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (const s of buildStructures()) {
      const st = stateAt(s, year, dating).state;
      if (!s.plan || st !== "standing") continue;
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
          out.mat.push(W(mx, fy + 0.45, mz, face));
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
      if(s.id==="place:monastery-4"){
        const bay=lessonBay(s);
        for(const point of [bay.visitor,bay.fellow]){
          const spot=toLocal(s,point.x,point.y);
          out.mat.push(W(spot.x,p.L0,spot.y,0,.76));
        }
      }
      if (p.shrineX > p.hx) {
        for (const z of [-.66,.61]) out.flower.push(W(p.shrineX+.24,p.L0+.9,z,z));
        out.burner.push(W(p.shrineX+.24,p.L0+.9,0));
      }
      if (p.well) {
        out.pot2.push(W(p.well.x+1.5,p.COURT,p.well.z+.32));
        out.pot.push(W(p.well.x+1.32,p.COURT,p.well.z+.72));
      }
      // Set bowls beside the first hearth where a resident can serve the cooked meal.
      if(p.hearths.length) {
        const h=p.hearths[0];
        out.stand.push(W(h.x+2.55,p.COURT,h.z));
        for(const dx of [-.17,.15]) out.bowl.push(W(h.x+2.55+dx,p.COURT+.22,h.z));
      }
      // cooking pots on the court hearths
      for (const h of p.hearths) for (const dx of potOffsets) out.cookpot.push(W(h.x + dx, h.top, h.z));
    }
    return out;
  }, [year, dating]);
  const refs = useRef<Partial<Record<Item, THREE.InstancedMesh>>>({});
  const camera = useThree(s => s.camera);
  const lastEye = useRef(new THREE.Vector3(Infinity, Infinity, Infinity));
  // These small objects sit inside cells. Submit the rooms around the visitor
  // as a compact batch, retaining their original transforms and inspection tags.
  const updateRooms = () => {
    const eye = camera.position;
    for (const k of Object.keys(items) as Item[]) {
      const mesh = refs.current[k];
      if (!mesh) continue;
      let count = 0;
      for (const matrix of items[k]) {
        const e = matrix.elements;
        const dx = e[12] - eye.x, dy = e[13] - eye.y, dz = e[14] - eye.z;
        if (dx * dx + dy * dy + dz * dz < 64 * 64) mesh.setMatrixAt(count++, matrix);
      }
      mesh.count = count;
      mesh.instanceMatrix.needsUpdate = true;
      mesh.computeBoundingSphere();
    }
    lastEye.current.copy(eye);
  };
  useLayoutEffect(updateRooms, [items, camera]);
  useFrame(() => {
    if (lastEye.current.distanceToSquared(camera.position) > 36) updateRooms();
  });
  return (
    <group visible={mode !== "plan"}>
      {(Object.keys(items) as Item[]).map((k) => (
        <instancedMesh key={k} userData={{feature:k==="roll"?"mat":k==="pot2"?"pot":k==="stand"?"leaves":k}} ref={(m) => { if (m) refs.current[k] = m; }} args={[GEO[k], MAT[k], Math.max(1, items[k].length)]} castShadow receiveShadow />
      ))}
    </group>
  );
}
