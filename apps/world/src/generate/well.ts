import * as THREE from "three";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";

/** Staging dimensions only. Counts and court positions come from the building reader. */
export const bore = 0.88;
export const waterDepth = 3.85;
type Point = { x: number; z: number };
export function courtSlab(court: Point, height: number, well: Point) {
  const { x, z } = court;
  const shape = new THREE.Shape();
  shape.moveTo(-x, -z);
  shape.lineTo(x, -z);
  shape.lineTo(x, z);
  shape.lineTo(-x, z);
  shape.closePath();
  const hole = new THREE.Path();
  hole.absarc(well.x, -well.z, bore + 0.12, 0, Math.PI * 2, true);
  shape.holes.push(hole);
  return new THREE.ExtrudeGeometry(shape, { depth: height, bevelEnabled: false, curveSegments: 24 }).rotateX(
    -Math.PI / 2,
  );
}

/** A continuous liner behind staggered courses. Bend a bevelled block around
 * the mouth for each coping stone so the joints have depth even in silhouette. */
export function wellMasonry(ruined: boolean) {
  const rows = ruined ? 3 : 6,
    rise = 0.118,
    count = 28;
  const r = bore + 0.2;
  const parts: THREE.BufferGeometry[] = [
    new THREE.LatheGeometry(
      [
        [bore + 0.012, -waterDepth - 0.2],
        [bore + 0.012, rows * rise - 0.01],
        [r + 0.18, rows * rise - 0.01],
        [r + 0.18, -0.08],
      ]
        .reverse()
        .map(([x, y]) => new THREE.Vector2(x, y)),
      48,
    ).toNonIndexed(),
  ];
  function tint(g: THREE.BufferGeometry, c: THREE.Color) {
    const p = g.attributes.position,
      colors = new Float32Array(p.count * 3);
    for (let k = 0; k < p.count; k++) {
      const y = p.getY(k),
        side = Math.hypot(p.getX(k), p.getZ(k)) < r;
      const light = side
        ? 0.09 + 0.91 * THREE.MathUtils.smoothstep(y, -1.25, rows * rise)
        : 0.84 + 0.16 * THREE.MathUtils.smoothstep(y, 0, 0.4);
      colors.set([c.r * light, c.g * light, c.b * light], k * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(colors, 3));
  }
  tint(parts[0], new THREE.Color("#5f4133"));
  // Interleaved joints continue below the coping. Leave a dark falloff
  // where daylight cannot reach the inner wall.
  for (let row = -11; row <= rows; row++) {
    const coping = row === rows;
    for (let i = 0; i < count; i++) {
      const phase = (2 * Math.PI * (i + 0.5 * (row % 2))) / count;
      const wear = Math.sin(phase * 7 + row * 67);
      if (ruined && coping && wear > 0.25) continue;
      const w = (2 * Math.PI * r) / count - 0.008;
      const h = rise - 0.008 + 0.004 * wear;
      const d = (coping ? 0.48 : 0.41) + 0.007 * wear;
      const g = coping ? new RoundedBoxGeometry(w, h, d, 1, 0.014) : new THREE.BoxGeometry(w, h, d, 2).toNonIndexed();
      const p = g.attributes.position,
        n = g.attributes.normal;
      for (let k = 0; k < p.count; k++) {
        const a = phase + p.getX(k) / r;
        const radius = r + p.getZ(k);
        const c = Math.cos(a),
          s = Math.sin(a);
        p.setXYZ(k, radius * s, p.getY(k) + row * rise + h / 2, radius * c);
        n.setXYZ(k, n.getX(k) * c + n.getZ(k) * s, n.getY(k), n.getZ(k) * c - n.getX(k) * s);
      }
      const tone = new THREE.Color(coping ? "#b36443" : "#9e4d34");
      tone.lerp(new THREE.Color("#c99571"), 0.16 + 0.14 * wear);
      tint(g, tone.multiplyScalar(0.93 + 0.145 * Math.sin(row * 83 + i * 3.7)));
      parts.push(g);
    }
  }
  return mergeGeometries(parts)!;
}

/** Terrain uses a coarse grid. Remove only cells hidden below an active
 * court, leaving its much finer circular slab as the visible perimeter. */
export function openingCells(wells: Point[], grid: { x0: number; z0: number; cell: number; n: number }) {
  const cells = new Set<number>();
  const { x0, z0, cell, n } = grid;
  for (const { x, z } of wells) {
    for (let i = Math.floor((x - x0 - 1) / cell); i <= Math.floor((x - x0 + 1) / cell); i++)
      for (let j = Math.floor((z - z0 - 1) / cell); j <= Math.floor((z - z0 + 1) / cell); j++)
        cells.add(j * (n + 1) + i);
  }
  return cells;
}
