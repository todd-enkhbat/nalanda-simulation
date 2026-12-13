import { describe, expect, it } from "vitest";
import { Bone, Group, Vector3 } from "three";
import { capture, reach } from "./kinematics";
import { giveWay } from "../sim/traffic";
import { poseLayer } from "./residentMotion";

describe("carrying and walking", () => {
  it("places a wrist in world space on a turned, scaled body", () => {
    const root = new Group(),
      shoulder = new Bone(),
      elbow = new Bone(),
      wrist = new Bone();
    root.scale.setScalar(0.87);
    root.position.set(-23, 1, -42);
    root.rotation.y = 2.43;
    root.add(shoulder);
    shoulder.add(elbow);
    elbow.add(wrist);
    elbow.position.y = -0.25;
    wrist.position.y = -0.27;
    const point = root.localToWorld(new Vector3(0.07, -0.3, 0.31));
    const pole = new Vector3(1, -1, 0);
    for (let i = 0; i < 80; i++) reach(shoulder, elbow, wrist, point, pole);
    expect(wrist.getWorldPosition(new Vector3()).distanceTo(point)).toBeLessThan(1e-5);
    reach(shoulder, elbow, wrist, point.clone().addScalar(50), pole);
    expect(wrist.getWorldPosition(new Vector3()).distanceTo(root.position)).toBeCloseTo(0.52 * 0.87, 3);
  });
  it("does not accumulate finger rotations on a held pose", () => {
    const root = new Group(),
      digit = new Bone();
    digit.name = "thumb_02_r";
    root.add(digit);
    const saved = poseLayer(root, true);
    for (let i = 0; i < 240; i++) {
      saved.apply(0, 0);
      digit.rotateX(0.3);
      saved.restore();
    }
    expect(digit.rotation.x).toBeCloseTo(0);
  });
  it("has two continuous walking cycles with distinct heel contacts", () => {
    for (const index of [0, 1]) {
      for (let c = 0; c < 11; c++) {
        expect(capture(index, 1 - 1e-8)(c)).toBeCloseTo(capture(index, 0)(c), 5);
      }
      expect(capture(index, 0)(5)).toBeGreaterThan(0.22);
      expect(capture(index, 0.5)(9)).toBeGreaterThan(0.22);
    }
    expect(capture(0, 0.2)(5)).not.toEqual(capture(1, 0.2)(5));
  });
  it("lets oncoming walkers pass, queues behind a leader and ignores people behind", () => {
    expect(giveWay(1, 2, 1.4, 0, -1, true)).toBe(1);
    expect(giveWay(1, 2, 0.8, 0.01, 1, true)).toBe(3);
    expect(giveWay(1, 2, -0.1, 0.1, 0.3, true)).toBe(0);
    expect(giveWay(1, 2, 0.8, 0.1, 0.2, false)).toBe(-2);
    expect(giveWay(1, 2, 0.42, 0.42, 0, true)).toBe(0);
    expect(giveWay(2, 1, 0.42, 0.42, 0, true)).toBe(3);
  });
});
