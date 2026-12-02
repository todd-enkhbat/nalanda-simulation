import { useMemo } from "react";
import * as THREE from "three";
import { buildPaths, type PathLine } from "../sim/paths";
import { meshHeight } from "./terrain";
import { useStore } from "../store";
import type { Structure } from "../generate/structures";

/**
 * The worn paths, drawn as strips of beaten earth laid on the ground mesh: ragged at the edges where the grass gives
 * way, a little darker and smoother down the middle where most feet fall. The lines come from sim/paths.ts, which the
 * people's routes use too, so the paths are where people actually walk.
 */
const tl = new THREE.TextureLoader();
function tex(name: string, srgb: boolean) {
  const t = tl.load(`${import.meta.env.BASE_URL}tex/${name}.jpg`);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
let MAT: THREE.MeshStandardMaterial | null = null;
export function pathMaterial() {
  if (MAT) return MAT;
  const m = new THREE.MeshStandardMaterial({
    map: tex("dirt_diff", true), normalMap: tex("dirt_nor", false), roughnessMap: tex("dirt_rough", false),
    color: new THREE.Color(1.55, 1.38, 1.18), roughness: 1, transparent: true, depthWrite: false,
    polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4,
  });
  m.normalScale.set(0.6, 0.6);
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nattribute float edge;\nattribute float wear;\nvarying float vEdge;\nvarying float vWear;\nvarying vec2 vW;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvEdge = edge; vWear = wear; vW = (modelMatrix * vec4(position, 1.0)).xz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
        varying float vEdge; varying float vWear; varying vec2 vW;
        float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
        float n2(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
          return mix(mix(h2(i), h2(i + vec2(1, 0)), u.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), u.x), u.y); }`)
      .replace("#include <color_fragment>", `#include <color_fragment>
        float nz = n2(vW * 0.9) * 0.6 + n2(vW * 3.1) * 0.3 + n2(vW * 9.0) * 0.1;
        // ragged edge: the grass creeps in, in tufts
        float a = 1.0 - smoothstep(0.42, 0.98, vEdge + (nz - 0.5) * 0.55);
        // the trodden middle: a touch darker and more even
        diffuseColor.rgb *= mix(1.0, 0.86, (1.0 - smoothstep(0.0, 0.5, vEdge)) * vWear);
        // patches of dust and of grass-stained earth
        diffuseColor.rgb *= mix(vec3(0.92, 1.0, 0.86), vec3(1.08, 1.02, 0.95), smoothstep(0.3, 0.7, n2(vW * 0.21)));
        diffuseColor.a *= a;`);
  };
  MAT = m;
  return m;
}

/** A strip along a polyline: 5 vertices across, resampled every metre, following the ground mesh. */
export function ribbon(lines: PathLine[]) {
  const pos: number[] = [], uv: number[] = [], edge: number[] = [], wear: number[] = [], idx: number[] = [];
  for (const l of lines) {
    // resample
    const pts: [number, number][] = [];
    for (let i = 0; i < l.pts.length - 1; i++) {
      const [ax, az] = l.pts[i], [bx, bz] = l.pts[i + 1];
      const n = Math.max(1, Math.ceil(Math.hypot(bx - ax, bz - az) / 1.0));
      for (let k = 0; k < n; k++) pts.push([ax + ((bx - ax) * k) / n, az + ((bz - az) * k) / n]);
    }
    pts.push(l.pts[l.pts.length - 1]);
    if (pts.length < 2) continue;
    const base = pos.length / 3;
    const ACROSS = [-1, -0.5, 0, 0.5, 1];
    let s = 0;
    for (let i = 0; i < pts.length; i++) {
      const p = pts[i], a = pts[Math.max(0, i - 1)], b = pts[Math.min(pts.length - 1, i + 1)];
      let tx = b[0] - a[0], tz = b[1] - a[1];
      const L = Math.hypot(tx, tz) || 1;
      tx /= L; tz /= L;
      if (i) s += Math.hypot(p[0] - pts[i - 1][0], p[1] - pts[i - 1][1]);
      // width breathes a little along the way; ends taper where a spur meets the avenue or a door
      const ends = Math.min(1, s / 2.5 + 0.55);
      const half = (l.w / 2) * (0.85 + 0.3 * Math.sin(s * 0.37 + l.w) * Math.sin(s * 0.11 + 1.3)) * ends;
      for (const o of ACROSS) {
        const x = p[0] - tz * o * half, z = p[1] + tx * o * half;
        pos.push(x, meshHeight(x, z) + 0.03, z);
        uv.push(x / 2.2, z / 2.2);
        edge.push(Math.abs(o));
        wear.push(l.kind === "avenue" || l.kind === "spur" ? 1 : 0.5);
      }
    }
    const W = ACROSS.length;
    for (let i = 0; i < pts.length - 1; i++)
      for (let j = 0; j < W - 1; j++) {
        const a = base + i * W + j, b = a + 1, c = a + W, d = c + 1;
        idx.push(a, b, c, b, d, c); // counter-clockwise seen from above (normals up)
      }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setAttribute("edge", new THREE.Float32BufferAttribute(edge, 1));
  g.setAttribute("wear", new THREE.Float32BufferAttribute(wear, 1));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function Paths({ structures }: { structures: Structure[] }) {
  const dating = useStore((s) => s.dating);
  const year = useStore((s) => s.year);
  const mode = useStore((s) => s.mode);
  const lines = buildPaths(structures, year, dating);
  const geo = useMemo(() => ribbon(lines), [lines]);
  // after the abandonment the paths grass over
  const gone = year > 1250 && year < 1900;
  return <mesh geometry={geo} material={pathMaterial()} receiveShadow renderOrder={1} visible={mode !== "plan" && !gone} />;
}
