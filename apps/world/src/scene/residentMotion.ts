import { Euler, MathUtils, Quaternion, type AnimationAction, type Object3D } from "three";

const { clamp, smoothstep } = MathUtils;

/** Keep the subsecond part of a game hour off the React subscription path. */
export function walkingClock() {
  let published = NaN;
  let elapsed = 0;
  return {
    hour: 0,
    advance(hour: number, speed: number, dt: number, playing: boolean) {
      if (hour !== published) elapsed = 0; // explicit seek
      published = hour;
      if (playing) elapsed += Math.min(dt, 0.1) * speed / 60;
      this.hour = (hour + elapsed) % 24;
      if (elapsed < 1 / 3600 && this.hour >= hour) return;
      elapsed = 0;
      return published = this.hour;
    },
  };
}

export const relativeAngle = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Speed-limited exponential response, integrated through the transition from
 * constant speed to damping. No overshoot after a missed frame. */
export function approach(from: number, to: number, dt: number, rate: number, speed: number) {
  const distance = Math.abs(to - from);
  const fast = Math.min(dt, Math.max(0, (distance - speed / rate) / speed));
  const remaining = (distance - fast * speed) * Math.exp(-rate * (dt - fast));
  return to - Math.sign(to - from) * remaining;
}

export function turnBody(from: number, to: number, dt: number, walking: boolean) {
  if (!Number.isFinite(from)) return to;
  return relativeAngle(approach(from, from + relativeAngle(to - from), dt, walking ? 10 : 5, walking ? 4.6 : 2.2));
}

/** Behind the shoulder, let attention fade before atan2 wraps at the back. */
export function glance(angle: number, distance: number, walking: boolean) {
  const range = walking ? 0.54 : 0.83;
  return clamp(angle, -range, range) * (1 - smoothstep(Math.abs(angle), 1.08, 1.95))
    * smoothstep(distance, 0.32, 0.89) * (1 - smoothstep(distance, 3.1, 7.5));
}

/** Three's PropertyMixer can skip writing an unchanged track. Always return
 * edited bones to their sampled values before evaluating the next frame. */
export function poseLayer(root: Object3D, fingers=false) {
  const bones = ["head", "neck_01", "foot_l", "foot_r", "thigh_l", "thigh_r", "calf_l", "calf_r", "ball_l", "ball_r", "spine_03", "upperarm_l","lowerarm_l","hand_l","upperarm_r","lowerarm_r","hand_r"]
    .map(name => root.getObjectByName(name));
  if(fingers) root.traverse(b=>{if(/^(pinky|index|ring|middle|thumb)_/.test(b.name))bones.push(b);});
  const rest = bones.map(b => b?.quaternion.clone());
  const original = bones.map(() => new Quaternion());
  const angles = new Euler(0, 0, 0, "YXZ");
  const offset = new Quaternion();
  let applied = false;
  return {
    restore() {
      if (!applied) return;
      for (let i = 0; i < bones.length; i++) bones[i]?.quaternion.copy(original[i]);
      applied = false;
    },
    apply(yaw: number, pitch: number, shorten = 0, upright = 0) {
      for (let i = 0; i < bones.length; i++) {
        const bone = bones[i];
        if (!bone) continue;
        if (!applied) original[i].copy(bone.quaternion);
        if (bone.name === "spine_03") {
          // Ease the forward lean of the source walk. The neck counters
          // part of this change to keep the horizon in view.
          angles.set(-upright, 0, 0);
          bone.quaternion.multiplyQuaternions(original[i], offset.setFromEuler(angles));
          continue;
        }
        if (i > 1) {
          if (i<10 && rest[i]) bone.quaternion.copy(original[i]).slerp(rest[i]!, shorten);
          continue;
        }
        const weight = i === 0 ? 0.65 : 0.35;
        angles.set(clamp(pitch + upright * 0.63, -0.23, 0.28) * weight, clamp(yaw, -0.83, 0.83) * weight, 0);
        bone.quaternion.multiplyQuaternions(original[i], offset.setFromEuler(angles)).normalize();
      }
      applied = true;
    },
  };
}

/** The support foot moves back at about 1.25 rig metres per second.
 * Reduce stride as well as cadence for a slow procession. */
export function stride(speed: number) {
  const shorten = 0.49 * (1 - smoothstep(speed, 0.32, 1.32));
  return { shorten, rate: clamp(speed / (1.25 * (1 - shorten)), 0, 1.65) };
}

/** Interruptible fades. Capture every contributing pose, including a
 * partially faded action that is about to become the target again. */
export function blendClips() {
  const active = new Map<AnimationAction, number>();
  let target: AnimationAction | null = null;
  let elapsed = 0, span = 0;
  return {
    start(next: AnimationAction, seconds: number) {
      if (!seconds) active.clear();
      for (const action of active.keys()) active.set(action, action.getEffectiveWeight());
      if (!active.has(next)) {
        next.reset().setEffectiveWeight(seconds ? 0 : 1).play();
        active.set(next, seconds ? 0 : 1);
      }
      target = next;
      elapsed = 0;
      span = seconds;
    },
    advance(dt: number) {
      if (!span) return;
      elapsed += dt;
      const f = smoothstep(elapsed, 0, span);
      for (const [action, from] of active) {
        if (f === 1 && action !== target) {
          action.stop();
          active.delete(action);
        } else action.setEffectiveWeight(MathUtils.lerp(from, action === target ? 1 : 0, f));
      }
      if (f === 1) span = 0;
    },
  };
}
