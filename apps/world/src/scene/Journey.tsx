import { Suspense, useEffect, useMemo, useRef } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import * as T from "three";
import { makeSlot, disposeSlot, usePeopleModel, wear } from "./Crowd";
import { journeyPath, useJourney, duration, shot } from "../sim/journey";
import { floorContacts } from "./floorContacts";
import { poseLayer } from "./residentMotion";
import { contactSound } from "../sim/audio";
import { ME } from "./me";
import { binding } from "./folio";
import { Safe } from "./Safe";

const { lerp, smoothstep } = T.MathUtils;
const up = new T.Vector3(0, 1, 0);
type Path = ReturnType<typeof journeyPath>;
const pt = (x: number, y: number, z: number) => new T.Vector3(x, y, z);
function frame(camera: T.PerspectiveCamera, t: number, path: Path, actor: ReturnType<Path["pose"]>) {
  const { d, yaw, pos, sit } = actor;
  const local = (x: number, y: number, z: number) => pt(x, y, z).applyAxisAngle(up, yaw).add(pos);
  const u = (a: number, b: number) => smoothstep(t, a, b);
  const lift = u(0.7, 5.4),
    reveal = u(3, 12),
    gate = u(16, 26),
    pass = u(26, 33);
  const arc = 0.18 + 2.9 * u(1.2, 12.75);
  const radius = 1.09 + 1.15 * lift + 1.56 * reveal;
  const eye = local(radius * Math.sin(arc), 1.34 + 0.27 * lift - 0.46 * reveal, radius * Math.cos(arc));
  const target = local(0.006, 1.11 + 0.26 * lift - 0.29 * reveal, 0.38 - 0.28 * lift);
  let fov = 25 + 7 * lift + 10 * reveal;
  const track = path.surface(d - 3.35 + 0.95 * gate);
  const offset = 0.62 - 0.96 * pass + 0.48 * u(40, 48) - 0.64 * u(25, 30) * (1 - u(31, 35));
  track.add(pt(offset, 1.37 + 0.22 * gate - 0.54 * u(33, 37) + 0.49 * u(39, 43), 0).applyAxisAngle(up, yaw));
  eye.lerp(track, u(10.75, 15));
  target.lerp(path.surface(d + 1.4).add(pt(0, 1.53, 0)), u(10, 17) * (1 - u(47, 52)));
  fov += 5 * gate;
  // Hold the dolly clear of the columns while the novice turns to his teacher.
  const end = path.surface(path.length);
  const fixed = (x: number, y: number, z: number) =>
    pt(x, y, z).applyAxisAngle(up, path.pose(duration).yaw).add(end);
  const side = u(51, 56.8);
  eye.lerp(fixed(-1.03, 1.47, 1.15), side);
  target.lerp(fixed(0, 1.23, 0.15), side);
  target.lerp(fixed(0.04, 0.71, 0.45), sit);
  eye.lerp(fixed(-1.14, 1.01, 0.55), sit);
  const study = u(60, 67.8),
    close = u(68, 74);
  eye.lerp(fixed(-0.49 + close * 0.502, 1.1 - close * 0.367, 0.476 - close * 0.143), study);
  target.lerp(fixed(-0.018 + 0.018 * close, 0.34, 0.49), study);
  fov = lerp(fov, lerp(39, 42, close), study);
  const portrait = 1 - smoothstep(camera.aspect, 0.53, 1.5);
  fov = lerp(fov, Math.min(82, fov * 1.45 + 7), portrait);
  // Fit the long axis of the object on narrow phones, including both
  // short ends, while retaining the over-shoulder angle on wide screens.
  if (camera.aspect < 0.9) {
    const need = 2 * T.MathUtils.radToDeg(Math.atan(0.308 / (camera.aspect * eye.distanceTo(target))));
    fov = lerp(fov, Math.max(fov, Math.min(105, need)), Math.max(close, 1 - u(0.6, 3.2)));
  }
  camera.position.copy(eye);
  camera.lookAt(target);
  // Keep the final lens in front of the brow through the whole descent.
  camera.near = 0.045 + 0.165 * u(69, 71.2);
  camera.fov = fov;
  camera.updateProjectionMatrix();
  shot.focus = eye.distanceTo(target);
  ME.eye.copy(eye);
  ME.heading = Math.atan2(target.x - eye.x, target.z - eye.z);
  ME.speed = 0;
}

export function Journey() {
  return (
    <Safe name="journey">
      <Suspense fallback={null}>
        <Procession />
      </Suspense>
    </Safe>
  );
}

function Procession() {
  const model = usePeopleModel();
  const camera = useThree((s) => s.camera) as T.PerspectiveCamera;
  const path = useMemo(journeyPath, []);
  const actor = useMemo(() => {
    const s = makeSlot(model, true);
    s.layer = poseLayer(s.root, true);
    s.mats.Robe.color.set("#aa421a");
    s.mats.Sash.color.set("#c95a1e");
    wear(s, 1, new T.Color("#925f43"), false, true);
    s.root.visible = true;
    return s;
  }, [model]);
  const contacts = useMemo(() => floorContacts(1), []);
  const book = useMemo(binding, []);
  const last = useRef(-1);
  const light = useRef<T.PointLight>(null);
  const initial = useRef({ near: camera.near, fov: camera.fov });
  const walk = actor.actions.get("WalkBook")!;
  const sit = actor.actions.get("SitCross")!;
  const stop = actor.actions.get("Idle_Loop")!;
  const restore = () => {
    shot.focus = 0;
    Object.assign(camera, initial.current);
    camera.updateProjectionMatrix();
  };
  useEffect(() => {
    walk.reset().play();
    sit.reset().play();
    stop.reset().play();
    shot.pupil.set(path.bay.fellow.x, 0, path.bay.fellow.y);
    const end = path.pose(duration);
    book.desk.position.copy(end.pos);
    book.desk.rotation.y = end.yaw;
    actor.root.add(book.stack);
    useJourney.setState({ ready: true });
    return () => {
      restore();
      actor.root.remove(book.stack);
      disposeSlot(actor, false);
      contacts.dispose();
      book.dispose();
    };
  }, [actor, path, book, contacts, camera]);
  useFrame((_, delta) => {
    const state = useJourney.getState();
    if (!state.active || !state.ready) return;
    const dt = state.paused || document.hidden ? 0 : Math.min(0.15, delta);
    const t = Math.min(duration, state.time + dt);
    if (dt) useJourney.setState({ time: t, paused: t >= duration });
    const pose = path.pose(t),
      { pos, yaw, phase, stepScale } = pose;
    const { root } = actor;
    const before = last.current;
    if (dt && before >= 0 && t - before < 0.22 && t > before) {
      if (pose.walk > 0.18 && Math.floor(path.pose(before).phase * 2) !== Math.floor(phase * 2))
        contactSound(pose.d < path.threshold ? "earth" : "brick", pos, 1.35);
      const cues = [
        [62.82, "board"],
        [63.8, "thread"],
        [65.13, "thread"],
        [66.71, "thread"],
        [69.04, "board"],
        [71.64, "stylus"],
        [72.15, "stylus"],
      ] as const;
      for (const [event, sound] of cues) if (before < event && t >= event) contactSound(sound, pos);
    }
    last.current = t;
    root.position.copy(pos);
    root.rotation.y = yaw;
    const walkWeight = pose.walk * (1 - pose.sit);
    actor.layer.restore();
    walk.setEffectiveWeight(walkWeight);
    sit.setEffectiveWeight(pose.sit);
    stop.setEffectiveWeight(1 - walkWeight - pose.sit);
    walk.time = (phase % 1) * walk.getClip().duration;
    sit.time = t % sit.getClip().duration;
    stop.time = t % stop.getClip().duration;
    actor.mixer.update(0);
    const look = smoothstep(t, 23, 28) * (1 - smoothstep(t, 31, 34));
    const read = smoothstep(t, 57, 61);
    actor.gaze.update(t, 7, -0.36 * look, 0.36 * read);
    actor.layer.apply(
      -0.36 * look + 0.047 * Math.sin(t * 1.7),
      0.036 + 0.18 * read + 0.06 * Math.sin(t * 0.65),
      0.12 * walkWeight,
      0.082 * walkWeight - 0.14 * read,
    );
    actor.ik.legs(phase, lerp(1.19, 0.64, stepScale), walkWeight, 0, path.floor);
    const { place, loose, open } = book.update(t, pose.sit, walkWeight, phase);
    const hand = book.stack.position;
    const unbind = smoothstep(t, 62.7, 63.5) * (1 - smoothstep(t, 65.4, 66.3));
    const slide = smoothstep(t, 65.55, 66.4) * (1 - smoothstep(t, 69.4, 70.5));
    const left = pt(0.166, -0.021, -0.08).add(hand);
    const right = pt(-0.166, -0.021, -0.08).add(hand);
    right.lerp(pt(-0.034 - 0.202 * loose, 0.112, -0.126).add(hand), unbind);
    right.lerp(pt(-0.157, 0.045 + book.cover.position.y, 0.126 * open - 0.123).add(hand), slide);
    // Clear the near edge before withdrawing the wrist. The release
    // travels around the end of the leaf stack, above the desktop.
    const release = smoothstep(t, 68.8, 69.55) * (1 - smoothstep(t, 69.65, 70.85));
    right.lerp(pt(-0.284, 0.171, -0.09).add(hand), release);
    right.lerp(pt(-0.215, 0.394, 0.255), smoothstep(t, 69.49, 70.39));
    actor.ik.grip(0, left, 1 - place);
    actor.ik.grip(1, right, 1 - smoothstep(t, 70.36, 71.7), smoothstep(t, 62.6, 63.6), Math.max(unbind, slide));
    actor.outfit.update(dt, pose.sit > 0.15 ? sit : walk);
    contacts.mesh.count = 0;
    contacts.shade(root, actor.feet, pos.y, pose.sit > 0.72);
    contacts.mesh.instanceMatrix.needsUpdate = true;
    if (light.current)
      light.current.position.copy(
        pt(-0.62, 1.97 - 0.82 * pose.sit, 0.89)
          .applyAxisAngle(up, yaw)
          .add(pos),
      );
    const behind = path.surface(pose.d - 2.1);
    shot.place.copy(behind);
    shot.heading = Math.atan2(pos.x - behind.x, pos.z - behind.z);
    if (t > 52) {
      shot.place.set(path.bay.visitor.x, pos.y, path.bay.visitor.y);
      shot.heading = Math.atan2(path.teacher.x - shot.place.x, path.teacher.z - shot.place.z);
    } else if (pose.d < 2.1) shot.place.add(pt(0, 0, pose.d - 2.1).applyAxisAngle(up, yaw));
    shot.place.y += 1.6;
    if (!state.free) frame(camera, t, path, pose);
    else if (shot.focus) restore();
  }, -3);
  return (
    <>
      <primitive object={actor.root} />
      <primitive object={book.desk} />
      <primitive object={contacts.mesh} />
      <directionalLight color="#ffd094" intensity={2.15} position={[4.7, 2.2, 2.8]} />
      <pointLight ref={light} color="#ffdbad" intensity={1.06} distance={3.4} decay={1.7} />
    </>
  );
}
