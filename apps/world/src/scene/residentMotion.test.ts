import { describe, expect, it } from "vitest";
import { AnimationClip, AnimationMixer, Bone, Group, Quaternion, QuaternionKeyframeTrack } from "three";
import { approach, blendClips, glance, poseLayer, relativeAngle, stride, turnBody, walkingClock } from "./residentMotion";

describe("campus movement", () => {
  it("advances walkers every frame without notifying React every frame", () => {
    const clock = walkingClock();
    let published = 9, writes = 0;
    for (let frame = 1; frame <= 181; frame++) {
      const commit = clock.advance(published, 1 / 60, 1 / 60, true);
      if (commit !== undefined) { published = commit; writes++; }
      expect((clock.hour - 9) * 3600).toBeCloseTo(frame / 60, 7);
    }
    expect(writes).toBe(3);
  });

  it("holds the fractional second on pause, but drops it on a seek and wraps the day", () => {
    const clock = walkingClock();
    clock.advance(11, 1/60, 0.06, true);
    const still = clock.hour;
    clock.advance(11, 1/60, 0.06, false);
    expect(clock.hour).toBe(still);
    clock.advance(12, 1/60, 0.06, false);
    expect(clock.hour).toBe(12);
    expect(clock.advance(24 - 0.05/3600, 1/60, 0.1, true)).toBeCloseTo(0.05/3600, 9);
  });

  it("a held mixer track cannot accumulate head, neck, spine or ankle corrections", () => {
    const root = new Group();
    const parts = ["head","neck_01","foot_l","spine_03"].map(name => Object.assign(new Bone(), { name }));
    root.add(...parts);
    const layer = poseLayer(root);
    const clip = new AnimationClip("held",1,[
      new QuaternionKeyframeTrack("head.quaternion", [0,1], [0,0,0,1, 0,0,0,1]),
    ]);
    const mixer = new AnimationMixer(root);
    mixer.clipAction(clip).play().timeScale = 0;
    const rest = new Quaternion();
    for (let frame = 0; frame < 600; frame++) {
      layer.restore();
      mixer.update(1/60);
      for (const p of parts) expect(rest.angleTo(p.quaternion)).toBeLessThan(0.00001);
      layer.apply(0.62, 0.02, 0.4, 0.15);
      parts[2].rotateZ(0.3);
      expect(rest.angleTo(parts[0].quaternion)).toBeLessThan(0.43);
    }
    layer.restore();
    expect(parts[0].quaternion.equals(rest)).toBe(true);
  });

  it("interrupts a greeting without dropping into the bind pose", () => {
    const mixer = new AnimationMixer(new Group());
    const [idle, walk, greet] = ["idle", "walk", "greet"].map(n => mixer.clipAction(new AnimationClip(n, 1, [])));
    const blend = blendClips();
    blend.start(idle, 0);
    for (const action of [walk,greet,idle,walk]) {
      blend.start(action, 0.4);
      blend.advance(0.11);
      mixer.update(0.11);
      const weight = [idle,walk,greet].filter(a=>a.isRunning()).reduce((n,a)=>n+a.getEffectiveWeight(),0);
      expect(weight).toBeCloseTo(1);
    }
    blend.advance(1);
    expect(idle.isRunning() || greet.isRunning()).toBe(false);
    expect(walk.getEffectiveWeight()).toBe(1);
  });

  it("follows the short arc and releases attention over the shoulder", () => {
    const a = Math.PI - 0.015;
    expect(relativeAngle(turnBody(a, -a, 0.05, false) - a)).toBeGreaterThan(0);
    expect(glance(a, 2, true)).toBe(0);
    expect(Math.abs(glance(-a, 2, false))).toBe(0);
    expect(glance(1, 2, true)).toBeLessThan(glance(1, 2, false));
    expect(glance(1, 0, true)).toBe(0);
    for (const hz of [15,30,60,120]) {
      let yaw = 0;
      for (let f = 0; f < hz; f++) yaw = approach(yaw, 0.8, 1 / hz, 7, 2);
      expect(yaw).toBeCloseTo(approach(0, 0.8, 1, 7, 2), 9);
    }
  });

  it("shortens slow strides and caps cadence during time lapse", () => {
    expect(stride(0.5).shorten).toBeGreaterThan(stride(1.1).shorten);
    expect(stride(0).rate).toBe(0);
    expect(stride(200).rate).toBeLessThan(2);
  });
});
