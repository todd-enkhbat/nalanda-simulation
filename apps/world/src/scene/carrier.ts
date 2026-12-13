import * as T from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { reach } from "./kinematics";

let jar: T.BufferGeometry | undefined;
// One rigid, level vessel. Follow the crown position independently of
// head rotation so a glance cannot tip the contents out.
export function headVessel() {
  if (jar) return jar;
  const clay = new T.LatheGeometry(
    [
      [0, 0],
      [0.061, 0],
      [0.071, 0.005],
      [0.077, 0.023],
      [0.109, 0.05],
      [0.132, 0.082],
      [0.142, 0.118],
      [0.144, 0.155],
      [0.134, 0.188],
      [0.112, 0.21],
      [0.075, 0.232],
      [0.068, 0.247],
      [0.067, 0.266],
      [0.076, 0.27],
      [0.079, 0.277],
      [0.076, 0.281],
      [0.063, 0.282],
      [0.06, 0.276],
      [0.058, 0.247],
      [0.066, 0.226],
      [0.099, 0.205],
      [0.119, 0.182],
      [0.128, 0.154],
      [0.128, 0.12],
      [0.09, 0.054],
      [0, 0.035],
    ].map(([r, y]) => new T.Vector2(r, y)),
    40,
  );
  const roll = new T.TorusGeometry(0.061, 0.026, 12, 44).rotateX(Math.PI / 2).translate(0, -0.017, 0);
  for (const part of [clay, roll]) {
    const p = part.attributes.position,
      tint: number[] = [];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i),
        y = p.getY(i),
        z = p.getZ(i),
        a = Math.atan2(x, z);
      const inside = i % 25 >= 16;
      const pigment =
        part === clay ? (inside ? "#4f271b" : y === 0.188 || y === 0.21 ? "#713520" : "#ad5830") : "#b09864";
      const factor =
        part === clay
          ? 0.75 + 0.23 * Math.sin(7.8 * y) + 0.075 * Math.sin(a * 9 + 82 * y)
          : 0.77 + 0.14 * Math.sin(11 * a);
      tint.push(...new T.Color(pigment).multiplyScalar(factor).toArray());
      p.setXYZ(i, x, y + 0.029, z);
    }
    part.setAttribute("color", new T.Float32BufferAttribute(tint, 3));
  }
  jar = mergeGeometries([clay, roll]);
  clay.dispose();
  roll.dispose();
  return jar;
}
const target = new T.Vector3(),
  pole = new T.Vector3();
const handPose = new T.Quaternion(),
  q = new T.Quaternion();
export function steadyJar(root: T.Object3D, jar: T.Object3D, weight: number) {
  const head = root.getObjectByName("head")!,
    hand = root.getObjectByName("hand_l")!;
  const elbow = root.getObjectByName("lowerarm_l")!;
  hand.getWorldQuaternion(handPose);
  // Aim the heel of the hand just outside the curve of the pot.
  head
    .getWorldPosition(target)
    .addScaledVector(pole.set(0, 0.145, 0.005).applyQuaternion(head.getWorldQuaternion(q)), root.scale.x);
  jar.position.copy(root.worldToLocal(target));
  target.copy(jar.position).add(pole.set(0.15, 0.15, -0.037));
  root.localToWorld(target);
  pole.set(1, 0, -0.35).applyQuaternion(root.quaternion);
  reach(root.getObjectByName("upperarm_l")!, elbow, hand, target, pole, weight);
  hand.quaternion.copy(elbow.getWorldQuaternion(q).invert()).multiply(handPose);
}
