import * as T from "three";
import { useEffect, useMemo } from "react";
import { RoundedBoxGeometry } from "three/examples/jsm/geometries/RoundedBoxGeometry.js";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { buildStructures, stateAt, type MonasteryPlan } from "../generate/structures";
import { useStore } from "../store";
import { addWeathering, photo } from "./textures";

// A removable interpretive finish. No changes to the traced footprints,
// authored collision surfaces or the certainty colours in evidence mode.
function dress(p: MonasteryPlan) {
  const parts: T.BufferGeometry[] = [];
  const front = p.hallFront,
    portal = p.treads[0].depth - 2.4;
  const block = (
    w: number,
    h: number,
    l: number,
    x: number,
    y: number,
    z: number,
    color: string,
    r = 0.008,
  ) => {
    const g = new RoundedBoxGeometry(w, h, l, 1, r);
    const rgb = new T.Color(color),
      n = g.attributes.position.count;
    const colors = new Float32Array(n * 3);
    for (let j = 0; j < n; j++) rgb.toArray(colors, 3 * j);
    g.setAttribute("color", new T.BufferAttribute(colors, 3));
    const uv = g.attributes.uv;
    for (let i = 0; i < n; i++)
      uv.setXY(i, uv.getX(i) * Math.max(0.14, w, l) * 0.47, uv.getY(i) * Math.max(0.08, h) * 0.8);
    parts.push(g.translate(x, y, z));
  };
  const red = "#ae6e54",
    earth = "#81503c",
    ash = "#dab07e";
  for (const tread of p.treads) {
    if (tread.x > front) continue;
    const count = Math.ceil(tread.depth / 0.4),
      width = tread.depth / count;
    for (let j = 0; j < count; j++) {
      const z = (j + 0.5) * width - tread.depth / 2,
        wear = Math.exp(-0.48 * z * z);
      const color = (j + Math.round(tread.x * 4)) % 3 ? red : "#9d654c";
      block(
        0.101,
        0.071 - 0.014 * wear,
        width - 0.004,
        tread.x - tread.width * 0.5 + 0.032,
        tread.top - 0.03,
        z,
        color,
        0.012,
      );
    }
  }
  for (const side of [-1, 1]) {
    const z = side * (portal * 0.5 + 0.067);
    for (let i = 0; i < 3; i++) {
      block(
        0.136 - i * 0.027,
        3.58,
        0.076,
        front - 0.031,
        p.L0 + 1.79,
        z + side * i * 0.092,
        i === 1 ? ash : earth,
      );
      if (side > 0)
        block(
          0.16,
          0.078,
          portal + 0.65 + i * 0.16,
          front - 0.045,
          p.L0 + 3.63 + 0.087 * i,
          0,
          i === 1 ? ash : red,
        );
    }
    for (const y of [0.31, 0.42, 3.24, 3.33]) {
      block(0.465, 0.068, 0.465, front + 1, p.L0 + y, side * (portal / 2 - 0.45), y > 0.4 ? earth : ash);
    }
  }
  const geo = mergeGeometries(parts);
  parts.forEach((g) => g.dispose());
  return geo;
}
export function GateFinish() {
  const year = useStore((s) => s.year),
    dating = useStore((s) => s.dating),
    mode = useStore((s) => s.mode);
  const ranges = useMemo(
    () =>
      buildStructures()
        .filter((s) => s.plan)
        .map((s) => ({ s, geo: dress(s.plan!) })),
    [],
  );
  const surface = useMemo(
    () =>
      addWeathering(
        new T.MeshStandardMaterial({
          vertexColors: true,
          roughness: 0.84,
          normalMap: photo("floor")!.normal,
          normalScale: new T.Vector2(0.27, 0.27),
        }),
      ),
    [],
  );
  useEffect(
    () => () => {
      surface.dispose();
      ranges.forEach((r) => r.geo.dispose());
    },
    [surface, ranges],
  );
  if (mode !== "reconstruction") return null;
  return (
    <>
      {ranges.map(({ s, geo }) =>
        stateAt(s, year, dating).state === "standing" ? (
          <mesh
            key={s.id}
            position={[s.x, 0, s.z]}
            rotation-y={(s.rot * Math.PI) / 180}
            geometry={geo}
            material={surface}
            castShadow
            receiveShadow
            dispose={null}
          />
        ) : null,
      )}
    </>
  );
}
