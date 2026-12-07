import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useFrame } from "@react-three/fiber";
import type { Structure } from "../generate/structures";
import { stateAt } from "../generate/structures";
import { useStore } from "../store";

/**
 * The things of daily life left about a monastery, all standing on its floors:
 *  - by each cell door, the monk's water-pot: Yijing describes two, a clean pot (kuṇḍikā) for drinking and a
 *    'touch' pot for washing (ch. VI; attested custom, the form of the pots by analogy with sculpture);
 *  - wooden sandals left at the threshold (shoes are taken off before entering — analogy);
 *  - robes drying on a line between bamboo poles in the court (the Vinaya allows a robe-bamboo and robe-line,
 *    Cullavagga; the place in the court is reconstruction).
 */
const POT = new THREE.LatheGeometry([[0, 0], [0.07, 0.005], [0.11, 0.06], [0.12, 0.13], [0.09, 0.2], [0.035, 0.24], [0.03, 0.32], [0.045, 0.335]].map(([r, y]) => new THREE.Vector2(r, y)), 12);
const SANDALS = mergeGeometries([-1, 1].map((s) => new THREE.BoxGeometry(0.1, 0.03, 0.26).translate(s * 0.07, 0.015, s * 0.03).toNonIndexed()))!;
const POLE = new THREE.CylinderGeometry(0.035, 0.045, 2.3, 6).translate(0, 1.15, 0);

/** A robe hung over a line: two sagging panels, folded at the line (line along x, at y = 0). */
function robeGeo(w: number, drop: number) {
  const g = new THREE.PlaneGeometry(w, drop * 2, 8, 10);
  const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i); // y in [-drop, drop]: fold the plane over the line at y = 0
    const t = Math.abs(y), side = y < 0 ? -1 : 1;
    p.setXYZ(i, x, -t + 0.02 * Math.cos((x / w) * Math.PI), side * (0.03 + t * 0.06) + 0.02 * Math.sin(x * 9 + t * 4));
  }
  g.computeVertexNormals();
  return g;
}

export function CourtLife({ structures }: { structures: Structure[] }) {
  const dating = useStore((s) => s.dating);
  const year = useStore((s) => s.year);
  const mode = useStore((s) => s.mode);
  const robe = useMemo(() => robeGeo(1.5, 0.75), []);
  const mats = useMemo(() => ({
    pot: new THREE.MeshStandardMaterial({ color: "#a0583a", roughness: 0.55, metalness: 0.05 }),
    brass: new THREE.MeshStandardMaterial({ color: "#b08a3a", roughness: 0.35, metalness: 0.8 }),
    wood: new THREE.MeshStandardMaterial({ color: "#5a4030", roughness: 0.9 }),
    bamboo: new THREE.MeshStandardMaterial({ color: "#a89858", roughness: 0.7 }),
    cloth: new THREE.MeshStandardMaterial({ roughness: 0.95, side: THREE.DoubleSide }),
    line: new THREE.LineBasicMaterial({ color: "#3a3028" }),
  }), []);
  const sway = useMemo(() => ({ uT: { value: 0 } }), []);
  useMemo(() => {
    mats.cloth.onBeforeCompile = (sh) => {
      sh.uniforms.uT = sway.uT;
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uT;").replace("#include <begin_vertex>", `#include <begin_vertex>
        vec4 o = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
        float k = clamp(-position.y / 0.75, 0.0, 1.0);
        transformed.z += k * k * 0.12 * sin(uT * 1.3 + o.x * 0.7 + o.z * 0.3 + position.x * 1.5);`);
    };
  }, [mats, sway]);
  useFrame((_, dt) => { sway.uT.value += dt; });

  const data = useMemo(() => {
    const mons = structures.filter((s) => s.plan && stateAt(s, year, dating).state === "standing");
    const pots: THREE.Matrix4[] = [], brass: THREE.Matrix4[] = [], sandals: THREE.Matrix4[] = [], poles: THREE.Matrix4[] = [], robes: { m: THREE.Matrix4; c: THREE.Color }[] = [];
    const lines: number[] = [];
    let seed = 99;
    const r = () => ((seed = (seed * 1664525 + 1013904223) >>> 0) / 4294967296);
    const Y = new THREE.Vector3(0, 1, 0);
    const ROBES = ["#9a3b1e", "#a8471f", "#b5562a", "#8a2f1a", "#c06a2c"];
    for (const s of mons) {
      const p = s.plan!, rot = (s.rot * Math.PI) / 180;
      const W = (lx: number, ly: number, lz: number) => new THREE.Vector3(lx, ly, lz).applyAxisAngle(Y, rot).add(new THREE.Vector3(s.x, 0, s.z));
      const q = (a: number) => new THREE.Quaternion().setFromAxisAngle(Y, a + rot);
      const one = new THREE.Vector3(1, 1, 1);
      p.doors.forEach((d, i) => {
        // only the ground-floor cells open onto the verandah floor at L0
        const tx = -d.nz, tz = d.nx, side = i % 2 ? 1 : -1;
        if (r() < 0.75) {
          const pos = W(d.x + d.nx * 0.3 + tx * side * (d.w / 2 + 0.25), p.L0, d.z + d.nz * 0.3 + tz * side * (d.w / 2 + 0.25));
          (r() < 0.3 ? brass : pots).push(new THREE.Matrix4().compose(pos, q(r() * 6), one.clone().multiplyScalar(0.85 + r() * 0.3)));
        }
        if (r() < 0.45) {
          const pos = W(d.x + d.nx * 0.35 - tx * side * 0.1, p.L0, d.z + d.nz * 0.35 - tz * side * 0.1);
          sandals.push(new THREE.Matrix4().compose(pos, q(Math.atan2(d.nx, d.nz) + (r() - 0.5) * 0.5), one));
        }
      });
      // a robe-line across the south-west of the court (the well is in the north-west, the hearths centre-east)
      const z = p.court.z - 1.4, x0 = -p.court.x * 0.75, x1 = -p.court.x * 0.75 + Math.min(7, p.court.x * 0.9);
      if (p.court.x < 5 || p.court.z < 4) continue;
      const a = W(x0, p.COURT, z), b = W(x1, p.COURT, z);
      poles.push(new THREE.Matrix4().compose(a, q(0), one), new THREE.Matrix4().compose(b, q(0), one));
      const H = p.COURT + 2.1;
      const nR = Math.floor((x1 - x0 - 0.6) / 1.7);
      // the rope sags between the poles
      for (let k = 0; k < 16; k++) {
        const t0 = k / 16, t1 = (k + 1) / 16;
        const P = (t: number) => W(x0 + (x1 - x0) * t, H - 0.18 * 4 * t * (1 - t), z);
        const u = P(t0), v = P(t1);
        lines.push(u.x, u.y, u.z, v.x, v.y, v.z);
      }
      for (let k = 0; k < nR; k++) {
        const t = (k + 0.5 + 0.3) / (nR + 0.6);
        const pos = W(x0 + (x1 - x0) * t, H - 0.18 * 4 * t * (1 - t) - 0.01, z);
        robes.push({ m: new THREE.Matrix4().compose(pos, q(0), one), c: new THREE.Color(ROBES[Math.floor(r() * ROBES.length)]).offsetHSL(0, 0, (r() - 0.5) * 0.08) });
      }
    }
    const lg = new THREE.BufferGeometry();
    lg.setAttribute("position", new THREE.Float32BufferAttribute(lines, 3));
    return { pots, brass, sandals, poles, robes, lg };
  }, [structures, year, dating]);

  if (mode === "plan" || (year > 1250 && year < 1900)) return null;
  return (
    <group>
      <Many geo={POT} mat={mats.pot} ms={data.pots} />
      <Many geo={POT} mat={mats.brass} ms={data.brass} />
      <Many geo={SANDALS} mat={mats.wood} ms={data.sandals} />
      <Many geo={POLE} mat={mats.bamboo} ms={data.poles} />
      <Many geo={robe} mat={mats.cloth} ms={data.robes.map((x) => x.m)} colors={data.robes.map((x) => x.c)} />
      <lineSegments geometry={data.lg} material={mats.line} />
    </group>
  );
}

function Many({ geo, mat, ms, colors }: { geo: THREE.BufferGeometry; mat: THREE.Material; ms: THREE.Matrix4[]; colors?: THREE.Color[] }) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  useLayoutEffect(() => {
    ms.forEach((m, i) => { ref.current.setMatrixAt(i, m); if (colors) ref.current.setColorAt(i, colors[i]); });
    ref.current.count = ms.length;
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [ms, colors]);
  return <instancedMesh ref={ref} args={[geo, mat, Math.max(1, ms.length)]} castShadow receiveShadow />;
}
