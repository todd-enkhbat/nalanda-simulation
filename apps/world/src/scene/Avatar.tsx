import { Suspense, useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame } from "@react-three/fiber";
import { approach, relativeAngle, turnBody } from "./residentMotion";
import { makeSlot, transition, groundFeet, disposeSlot, wear, MODEL_H, usePeopleModel } from "./Crowd";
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
  const heading = useMemo(() => ({ v: ME.heading, gaze: 0, point: new THREE.Vector3() }), []);
  useFrame((_, dt) => {
    slot.root.visible = true;
    slot.root.position.set(ME.eye.x, ME.eye.y - EYE, ME.eye.z);
    const step = Math.min(dt, 0.08);
    heading.v = turnBody(heading.v, ME.heading, step, true);
    slot.root.rotation.y = heading.v;
    const moving = ME.speed > 0.1;
    const lead = moving ? THREE.MathUtils.clamp(relativeAngle(ME.heading - heading.v), -0.39, 0.39) : 0;
    heading.gaze = approach(heading.gaze, lead, step, 9, 2.5);
    const clip = moving ? (ME.speed > 1.8 ? "Walk_Loop" : "Walk_Formal_Loop") : "Idle_Loop";
    slot.layer.restore();
    const cur = transition(slot, clip, 0);
    cur.timeScale = moving ? THREE.MathUtils.clamp(ME.speed / (1.25 * slot.root.scale.y), 0.25, 2.1) : 1;
    slot.blend.advance(step);
    slot.mixer.update(step);
    slot.layer.apply(heading.gaze, 0, 0, moving ? 0.1 * cur.getEffectiveWeight() : 0);
    if (moving && slot.feet.length === 2) groundFeet(slot, heading.point, cur.getEffectiveWeight());
    slot.outfit.update(dt,cur);
  });
  return <primitive object={slot.root} />;
}
