import {useJourney} from "../sim/journey";
import { useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { meshHeight } from "./terrain";
import { stoneSpots, useWalk } from "../sim/argumentWalk";
import { useStore } from "../store";

/**
 * Walk the argument: four low stones for the members of a proof. Stepping onto one opens that member in the
 * argument card (ui/ArgumentWalk). The one being worked on glows. Staging only: no source places them.
 */
export function ArgumentStones() {
  const journey=useJourney(s=>s.active);
  const mode = useStore((s) => s.mode);
  const at = useWalk((s) => s.at);
  const open = useWalk((s) => s.open);
  const spots = useMemo(() => stoneSpots().map((p) => ({ ...p, y: meshHeight(p.x, p.z) })), []);
  const mats = useMemo(() => ({
    stone: new THREE.MeshStandardMaterial({ color: "#a39079", roughness: 0.9 }),
    glow: new THREE.MeshBasicMaterial({ color: "#ffcf7a", transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }),
  }), []);
  const geos = useMemo(() => ({ slab: new THREE.CylinderGeometry(0.62, 0.7, 0.12, 20), ring: new THREE.RingGeometry(0.8, 0.95, 32) }), []);
  const near = useRef(-1);
  useFrame(({ camera, clock }) => {
    if(journey)return;
    mats.glow.opacity = 0.25 + 0.2 * (0.5 + 0.5 * Math.sin(clock.elapsedTime * 2));
    let hit = -1;
    spots.forEach((p, i) => { if (Math.hypot(camera.position.x - p.x, camera.position.z - p.z) < 1.1 && camera.position.y - p.y < 3) hit = i; });
    if (hit !== near.current) {
      near.current = hit;
      // stepping onto a stone opens that member, unless the verdict is showing for the walk just finished
      if (hit >= 0 && !(useWalk.getState().open && useWalk.getState().at === 4)) useWalk.getState().setAt(hit);
    }
  });
  if (mode === "plan" || journey) return null;
  return (
    <group name="argument-stones">
      {spots.map((p, i) => (
        <group key={i} position={[p.x, p.y, p.z]}>
          <mesh geometry={geos.slab} material={mats.stone} position={[0, 0.06, 0]} receiveShadow castShadow />
          {(!open || at === i) && <mesh geometry={geos.ring} material={mats.glow} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.14, 0]} />}
        </group>
      ))}
    </group>
  );
}
