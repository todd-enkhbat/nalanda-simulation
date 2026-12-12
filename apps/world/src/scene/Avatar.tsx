import { Suspense, useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { makeSlot, disposeSlot, wear, MODEL_H, usePeopleModel } from "./Crowd";
import { Safe } from "./Safe";
import { ME } from "./me";
import { useStore } from "../store";

/**
 * You, in third-person view: a novice (śrāmaṇera) of Nālandā in ochre robes, the upper robe over the left shoulder,
 * shaven head. Walks, runs and stands with the same rig and clips as everyone else. V switches views.
 */
const EYE = 1.6;
export function Avatar() {
  const view = useStore((s) => s.view);
  const flying = useStore((s) => s.flying);
  if (view !== "third" || flying) return null;
  return <Safe name="student avatar"><Suspense fallback={null}><WalkingAvatar /></Suspense></Safe>;
}

function WalkingAvatar() {
  const gltf = usePeopleModel();
  const slot = useMemo(() => {
    const s = makeSlot(gltf,true);
    s.mats.Robe?.color.set("#b5651d");
    s.mats.Sash?.color.set("#9c4f17");
    wear(s, 1, new THREE.Color("#7a5136"), false, true);
    s.root.scale.setScalar(1.6 / MODEL_H);
    s.root.traverse((o) => { o.userData.people = false; o.userData.me = true; });
    return s;
  }, [gltf]);
  useEffect(() => () => { disposeSlot(slot,false); }, [slot]);
  const heading = useMemo(() => ({ v: 0, clip: "" }), []);
  useFrame((_, dt) => {
    slot.root.visible = true;
    slot.root.position.set(ME.eye.x, ME.eye.y - EYE, ME.eye.z);
    // turn smoothly toward the direction of travel
    const d = Math.atan2(Math.sin(ME.heading - heading.v), Math.cos(ME.heading - heading.v));
    heading.v += d * Math.min(1, dt * 10);
    slot.root.rotation.y = heading.v;
    const moving = ME.speed > 0.4;
    const clip = moving ? (ME.speed > 6 ? "Walk_Loop" : "Walk_Formal_Loop") : "Idle_Loop";
    if (clip !== heading.clip) {
      const next = slot.actions.get(clip)!, prev = heading.clip ? slot.actions.get(heading.clip) : undefined;
      next.reset().play();
      if (prev) prev.crossFadeTo(next, 0.25, false);
      heading.clip = clip;
    }
    const cur = slot.actions.get(heading.clip)!;
    cur.timeScale = moving ? THREE.MathUtils.clamp(ME.speed / (ME.speed > 6 ? 3.2 : 1.25), 0.6, 2.6) : 1;
    slot.mixer.update(dt);
    slot.outfit.update(dt,cur);
  });
  return <primitive object={slot.root} />;
}
