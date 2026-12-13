import { Euler, MathUtils, Object3D, Quaternion, Vector3 } from "three";
import takes from "./walkCurves.json";

const { clamp, smoothstep, lerp } = MathUtils;
const normal = new Vector3(),
  axis = new Vector3(),
  a = new Vector3(),
  b = new Vector3(),
  c = new Vector3();
const aim = new Vector3(),
  pivot = new Vector3(),
  source = new Vector3(),
  end = new Vector3();
const parent = new Quaternion(),
  delta = new Quaternion(),
  old = new Quaternion();
const world = new Quaternion();

function pointBone(joint: Object3D, from: Vector3, to: Vector3, weight: number) {
  joint.parent!.getWorldQuaternion(parent);
  delta.setFromUnitVectors(from.normalize(), to.normalize());
  old.copy(joint.quaternion);
  joint.quaternion.premultiply(parent).premultiply(delta).premultiply(parent.invert()).normalize();
  if (weight < 1) joint.quaternion.slerp(old, 1 - weight);
}

/** Analytic two-link chain in world space. The pole selects the elbow/knee
 * half-plane. Project unreachable grips onto the reach sphere. */
export function reach(
  first: Object3D,
  middle: Object3D,
  last: Object3D,
  goal: Vector3,
  pole: Vector3,
  weight = 1,
) {
  first.getWorldPosition(a);
  middle.getWorldPosition(b);
  last.getWorldPosition(c);
  const upper = a.distanceTo(b),
    lower = b.distanceTo(c);
  axis.subVectors(goal, a);
  const dist = clamp(axis.length(), Math.abs(upper - lower) + 0.0001, upper + lower - 0.0001);
  axis.normalize();
  const x = (upper * upper - lower * lower + dist * dist) / (2 * dist);
  normal.copy(pole).addScaledVector(axis, -pole.dot(axis)).normalize();
  pivot
    .copy(axis)
    .multiplyScalar(x)
    .addScaledVector(normal, Math.sqrt(Math.max(0, upper * upper - x * x)));
  pointBone(first, source.subVectors(b, a), pivot, weight);
  middle.getWorldPosition(b);
  last.getWorldPosition(c);
  pointBone(middle, source.subVectors(c, b), end.subVectors(goal, b), weight);
}
export function capture(index: number, phase: number) {
  const data = takes[index % takes.length];
  const tick = (phase - Math.floor(phase)) * data.length;
  const i = Math.floor(tick),
    left = data[i],
    right = data[(i + 1) % data.length];
  return (channel: number) => 0.001 * lerp(left[channel], right[channel], tick - i);
}
const goal = new Vector3(),
  pole = new Vector3(),
  other = new Vector3();
export function rigFor(root: Object3D) {
  const joint = (name: string) => root.getObjectByName(name)!;
  const sides = ["l", "r"].map((s) => ({
    hip: joint("thigh_" + s),
    knee: joint("calf_" + s),
    foot: joint("foot_" + s),
    toe: joint("ball_" + s),
    upper: joint("upperarm_" + s),
    elbow: joint("lowerarm_" + s),
    hand: joint("hand_" + s),
  }));
  const wrist = new Quaternion();
  const fingers = ["index", "middle", "ring", "pinky", "thumb"];
  // The source walk closes both hands into fists. Keep the proximal
  // phalanges open under the board and bend only the fingertips.
  const digits = sides.map(({ hand }, i) =>
    fingers.flatMap((name, index) =>
      [1, 2, 3].map((j) => {
        const bone = hand.getObjectByName(name + "_0" + j + (i ? "_r" : "_l"));
        return { bone, neutral: bone?.quaternion.clone(), index, j };
      }),
    ),
  );
  const roll = new Euler();
  const bend = new Quaternion();
  return {
    legs(phase: number, length: number, weight: number, take: number, lift?: (p: Vector3) => number) {
      if (weight <= 0) return;
      const sample = capture(take, phase);
      root.getWorldQuaternion(world);
      pole.set(0, 0, 1).applyQuaternion(world);
      for (let i = 0; i < 2; i++) {
        const { hip, knee, foot, toe } = sides[i];
        const offset = 3 + 4 * i,
          sign = i ? -1 : 1;
        const f = (phase + 0.5 * i) % 1;
        const support = smoothstep(f, 0, 0.09) * (1 - smoothstep(f, 0.43, 0.59));
        // During support the ground moves back at exactly one stride per cycle.
        const z = lerp(sample(offset + 2) / 1.44, 0.254 - f, support) * length;
        const rise = Math.max(0, sample(offset + 1) - 0.006);
        goal.set(sign * 0.089 + sample(offset) * 0.72, 0.073 + rise, z);
        root.localToWorld(goal);
        if (lift) {
          const step = lift(goal);
          goal.y = step + 0.073 + rise;
          // Lift ahead of the riser rather than stepping through the edge.
          other.copy(goal).addScaledVector(pole, 0.17);
          const high = lift(other);
          goal.y += Math.max(0, high - step) * smoothstep(rise, 0.005, 0.062);
        }
        reach(hip, knee, foot, goal, pole, weight);
        foot.getWorldPosition(a);
        toe.getWorldPosition(b);
        const pitch = clamp(sample(offset + 3) - 0.275, -1.29, 0.06);
        aim.set(sign * 0.062, Math.sin(pitch), Math.cos(pitch)).applyQuaternion(world);
        pointBone(foot, b.sub(a), aim, weight);
      }
    },
    grip(i: number, local: Vector3, weight = 1, over = 0, pinch = 0) {
      const { upper, elbow, hand } = sides[i];
      const sign = i ? -1 : 1;
      root.getWorldQuaternion(world);
      pole.set(i ? -0.72 : 0.72, -1, -0.55).applyQuaternion(world);
      root.localToWorld(goal.copy(local));
      reach(upper, elbow, hand, goal, pole, weight);
      elbow.getWorldQuaternion(parent);
      wrist.setFromEuler(roll.set(1.57, -sign * lerp(0.43, 0.19, over), sign * (2.44 + over * 3.02), "YZX"));
      hand.quaternion.slerp(parent.invert().multiply(world).multiply(wrist).normalize(), weight);
      for (const { bone, neutral, index, j } of digits[i]) {
        if (!bone || !neutral) continue;
        const angle = index === 4 ? [0.14, 0.32, 0.41][j - 1] : [0.035, 0.33, 0.66][j - 1] + pinch * 0.55;
        bend.setFromEuler(roll.set(angle, 0, 0)).premultiply(neutral);
        bone.quaternion.slerp(bend, weight);
      }
    },
  };
}
