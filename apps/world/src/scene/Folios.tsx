import { useMemo } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useFrame } from "@react-three/fiber";
import { buildStructures, stateAt } from "../generate/structures";
import { FOLIOS } from "../sim/folios";
import { useStore } from "../store";

/**
 * Reading stands with a palm-leaf folio on each: a low wooden book-rest, the leaf bundle between painted boards,
 * a faint warm glint so they can be found. E or click picks one up (see ui/FolioCard).
 */
export function Folios() {
  const year = useStore((s) => s.year);
  const mode = useStore((s) => s.mode);
  const found = useStore((s) => s.found);
  const placed = useMemo(() => {
    const ss = new Map(buildStructures().map((s) => [s.id, s]));
    return FOLIOS.flatMap((f) => {
      const s = ss.get(f.place);
      if (!s) return [];
      const st = stateAt(s, year).state;
      if (st !== "standing" && st !== "rising") return [];
      let lx = 0, lz = 0, y = 0;
      if (s.plan) {
        const p = s.plan;
        if (f.at === "court") { lx = -p.court.x + 2.2; lz = p.court.z * 0.55; y = p.COURT; }
        else if (f.at === "verandah") { lx = p.ring.x * 0.4; lz = -p.ring.z - 0.2; y = p.L0; }
        else { lx = -p.hx - 2.6; lz = 2.4; y = p.L0; } // in the entrance hall
      } else {
        const bb = new THREE.Box3();
        for (const m of s.states.standing) { m.geometry.computeBoundingBox(); bb.union(m.geometry.boundingBox!); }
        const d = { north: [0, bb.min.z - 4], south: [0, bb.max.z + 4], east: [bb.max.x + 4, 3], west: [bb.min.x - 4, 3] } as const;
        [lx, lz] = d[f.at as keyof typeof d] ?? d.east;
      }
      const r = (s.rot * Math.PI) / 180;
      const x = s.x + lx * Math.cos(r) + lz * Math.sin(r), z = s.z - lx * Math.sin(r) + lz * Math.cos(r);
      return [{ f, x, z, y, rot: -r }];
    });
  }, [year]);
  const mats = useMemo(() => ({
    wood: new THREE.MeshStandardMaterial({ color: "#5b3a20", roughness: 0.7 }),
    board: new THREE.MeshStandardMaterial({ color: "#8f2a16", roughness: 0.6 }),
    leaf: new THREE.MeshStandardMaterial({ color: "#d8b878", roughness: 0.8, emissive: new THREE.Color("#5a3a08"), emissiveIntensity: 0.6 }),
    glow: new THREE.MeshBasicMaterial({ color: "#ffcf7a", transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending }),
  }), []);
  const geos = useMemo(() => ({
    // four turned legs and side rails: a low reading desk of the kind used to hold a pothi
    legs: mergeGeometries([[-0.25, -0.13], [0.25, -0.13], [-0.25, 0.13], [0.25, 0.13]].map(([x, z]) => new THREE.CylinderGeometry(0.022, 0.028, 0.34, 8).translate(x, 0.17, z).toNonIndexed())
      .concat([new THREE.BoxGeometry(0.54, 0.03, 0.025).translate(0, 0.08, -0.13).toNonIndexed(), new THREE.BoxGeometry(0.54, 0.03, 0.025).translate(0, 0.08, 0.13).toNonIndexed()]))!,
    top: new THREE.BoxGeometry(0.62, 0.04, 0.36).rotateX(-0.25).translate(0, 0.36, 0),
    boards: new THREE.BoxGeometry(0.5, 0.025, 0.09).rotateX(-0.25).translate(0, 0.395, 0),
    leaves: new THREE.BoxGeometry(0.48, 0.03, 0.08).rotateX(-0.25).translate(0, 0.42, 0),
    glow: new THREE.SphereGeometry(0.35, 12, 8).translate(0, 0.45, 0),
  }), []);
  // unfound leaves glint softly (emissive pulse), found ones are plain
  useFrame(({ clock }) => { mats.leaf.emissiveIntensity = 0.35 + 0.35 * (0.5 + 0.5 * Math.sin(clock.elapsedTime * 2.2)); });
  if (mode === "plan") return null;
  return (
    <group>
      {placed.map(({ f, x, z, y, rot }) => (
        <group key={f.id} position={[x, y, z]} rotation={[0, rot, 0]}>
          <mesh geometry={geos.legs} material={mats.wood} castShadow receiveShadow userData={{ folio: f.id }} />
          <mesh geometry={geos.top} material={mats.wood} castShadow userData={{ folio: f.id }} />
          <mesh geometry={geos.boards} material={mats.board} userData={{ folio: f.id }} />
          <mesh geometry={geos.leaves} material={mats.leaf} userData={{ folio: f.id }} />
        </group>
      ))}
    </group>
  );
}
