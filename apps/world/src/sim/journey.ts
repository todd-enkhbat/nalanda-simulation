import { useWalk } from "./argumentWalk";
import { create } from "zustand";
import { CatmullRomCurve3, Vector3, MathUtils } from "three";
import { buildStructures } from "../generate/structures";
import { toLocal, toWorld, monasteryFloor } from "../generate/placement";
import { studentWalk } from "./studentWalk";
import { lessonBay } from "./rooms";
import { visitTempleCourt } from "./templeArrival";
import { useVisit } from "./visit";
import { useStore, WALKING_CLOCK } from "../store";
import { meshHeight } from "../scene/terrain";

export const duration = 74;
export const morning = 7.69;
export const useJourney = create(() => ({
  active: false,
  ready: false,
  paused: false,
  free: false,
  time: 0,
}));
export const shot = { focus: 0, pupil: new Vector3(), place: new Vector3(), heading: 0 };
export function beginJourney(time = 0, paused = false) {
  document.exitPointerLock?.();
  visitTempleCourt();
  useWalk.setState({ open: false });
  shot.place.set(-8, 1.6, -41.5);
  shot.heading = 0;
  useStore.setState({ hour: morning, dayOfYear: 235, weather: "mist", playing: false });
  useVisit.setState({ restore: null });
  const url = new URL(location.href);
  url.hash = "";
  url.searchParams.set("visit", "journey");
  history.replaceState(history.state, "", url);
  useJourney.setState({
    active: true,
    ready: false,
    free: false,
    time: MathUtils.clamp(Number.isFinite(time) ? time : 0, 0, duration),
    paused: paused || matchMedia("(prefers-reduced-motion: reduce)").matches,
  });
}

export function leaveCamera() {
  if (useJourney.getState().free) return;
  const { year, hour, dayOfYear } = useStore.getState();
  useVisit.setState({
    restore: {
      eye: shot.place.toArray(),
      angles: [-0.12, shot.heading + Math.PI],
      year,
      hour,
      day: dayOfYear,
      place: null,
    },
  });
  useJourney.setState({ free: true });
}
export function endJourney() {
  leaveCamera();
  const { time } = useJourney.getState();
  useJourney.setState({ active: false, ready: false });
  useStore.setState({ hour: morning + time / 3600, playing: true, speed: WALKING_CLOCK });
  const url = new URL(location.href);
  for (const k of ["visit", "at", "pause"]) url.searchParams.delete(k);
  history.replaceState(history.state, "", url);
}

const { smoothstep, clamp, lerp } = MathUtils;
export function journeyPath() {
  const structures = buildStructures();
  const range = structures.find((s) => s.id === "place:monastery-4")!;
  const plan = range.plan!,
    bay = lessonBay(range);
  const corner = studentWalk(structures, "earliest").lesson.at(-7)!.p;
  const west = toLocal(range, corner.x, corner.y).x;
  const seat = toLocal(range, bay.fellow.x, bay.fellow.y);
  const step = plan.treads[0],
    lip = step.x - step.width / 2;
  const wait = lip - 3.9;
  const p = (x: number, z: number) => {
    const a = toWorld(range, x, z);
    return new Vector3(a.x, 0, a.y);
  };
  const curve = new CatmullRomCurve3(
    [
      p(west, 16),
      p(west, 7),
      p(west, 4),
      p(west + 0.48, 2.1),
      p(west + 1.8, 0.96),
      p(west + 4, 0.78),
      p(wait, 0.86),
      p(lip - 1, 0.49),
      p(lip + 2, 0.49),
      p(seat.x - 5, 0.47),
      p(seat.x - 2.2, 0.33),
      p(seat.x - 0.55, -0.32),
      p(seat.x + 0.23, -1.6),
      p(seat.x + 0.38, seat.y + 1.17),
      p(seat.x, seat.y),
    ],
    false,
    "centripetal",
  );
  curve.arcLengthDivisions = 1200;
  const length = curve.getLength();
  const at = (d: number) => curve.getPointAt(clamp(d / length, 0, 1));
  const marker = (x: number) => {
    let a = 0,
      b = length;
    for (let i = 0; i < 17; i++) {
      const q = at((a + b) / 2);
      if (toLocal(range, q.x, q.z).x < x) a = (a + b) / 2;
      else b = (a + b) / 2;
    }
    return (a + b) / 2;
  };
  const threshold = marker(lip),
    landing = marker(plan.hallFront),
    halt = marker(wait);
  // Cubic Hermite sections keep velocity continuous into both holds.
  const marks = [
    [0, 0, 1.03],
    [28.3, halt, 0],
    [32.8, halt, 0],
    [37, threshold, 0.56],
    [40, landing, 0.56],
    [42, landing + 1.72, 1.1],
    [53, length - 1.7, 0.96],
    [55.6, length, 0],
    [duration, length, 0],
  ];
  marks.splice(1, 0, [26, halt - 1.65, 1.02]);
  const distance = (t: number) => {
    const i = marks.findIndex((m) => m[0] >= t);
    if (i <= 0) return i === 0 || t < 0 ? 0 : length;
    const [t0, d0, v0] = marks[i - 1],
      [t1, d1, v1] = marks[i],
      span = t1 - t0,
      u = (t - t0) / span;
    return lerp(d0, d1, smoothstep(u, 0, 1)) + span * u * (1 - u) * ((1 - u) * v0 - u * v1);
  };
  const floor = (a: Vector3) => {
    const local = toLocal(range, a.x, a.z);
    return monasteryFloor(plan, local.x, local.y) ?? meshHeight(a.x, a.z);
  };
  const surface = (d: number) => {
    const a = at(d);
    a.y =
      d < threshold - 0.4
        ? floor(a)
        : plan.L0 * clamp((d - threshold + 0.22) / (landing - threshold + 0.12), 0, 1);
    return a;
  };
  const teacher = new Vector3(bay.teacher.x, plan.L0 + 1.31, bay.teacher.y);
  const finalYaw = Math.atan2(bay.teacher.x - bay.fellow.x, bay.teacher.y - bay.fellow.y);
  const pose = (t: number) => {
    const d = distance(t),
      pos = surface(d);
    const dir = d >= length - 0.45 ? at(length).sub(at(length - 0.91)) : at(d + 0.45).sub(at(d - 0.45));
    const forward = Math.atan2(dir.x, dir.z);
    const turn = Math.atan2(Math.sin(finalYaw - forward), Math.cos(finalYaw - forward));
    const yaw = forward + turn * smoothstep(t, 54.85, 57.3);
    const stepScale = smoothstep(d, threshold - 1.1, threshold) * (1 - smoothstep(d, landing, landing + 1.1));
    const phase = d / 1.19 + (1 / 0.64 - 1 / 1.19) * (Math.max(0, d - threshold) - Math.max(0, d - landing));
    const walk = (1 - smoothstep(t, 26.9, 28.3) + smoothstep(t, 32.8, 34)) * (1 - smoothstep(t, 54.1, 55.6));
    const sit = smoothstep(t, 57.35, 60.65);
    return { d, pos, yaw, phase, walk, sit, stepScale };
  };
  return { surface, pose, floor, range, bay, length, teacher, threshold, landing };
}
