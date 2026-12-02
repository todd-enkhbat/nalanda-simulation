import { useMemo } from "react";
import * as THREE from "three";
import { demFar, DEM_REF } from "./dem";
import { terrain } from "./terrain";

/**
 * The land beyond the near ground, out to ~22 km, from real elevation (SRTM-derived terrain tiles, z11): the flat
 * Gangetic plain with its village groves, and to the south-west the Rajgir hills (Rājagṛha's five hills, which
 * Xuanzang visited from Nālandā). Heights are true to the data; colours are atmosphere.
 */
const CX = 40, CZ = -260;
const R0 = 1050, R1 = 22000, NR = 170, NA = 320;

function hash(i: number, j: number) {
  const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function vnoise(x: number, z: number) {
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j;
  const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  return (hash(i, j) * (1 - su) + hash(i + 1, j) * su) * (1 - sv) + (hash(i, j + 1) * (1 - su) + hash(i + 1, j + 1) * su) * sv;
}

/** Ground height anywhere: the near terrain inside the ground square, the flattened far DEM beyond it. */
export function groundHeight(x: number, z: number) {
  if (Math.abs(x - 40) < 1190 && Math.abs(z + 260) < 1190) return terrain(x, z);
  const h = demFar(x, z) - DEM_REF;
  return h < 25 ? h * 0.25 : h;
}

export function Distant() {
  const geo = useMemo(() => {
    const pos = new Float32Array(NR * NA * 3), col = new Float32Array(NR * NA * 3);
    const c = new THREE.Color();
    const FIELD = new THREE.Color(0.42, 0.42, 0.25), GROVE = new THREE.Color(0.13, 0.19, 0.09), FALLOW = new THREE.Color(0.55, 0.47, 0.33);
    const ROCK = new THREE.Color(0.42, 0.36, 0.3), SCRUB = new THREE.Color(0.22, 0.26, 0.14);
    const hs = new Float32Array(NR * NA);
    for (let i = 0; i < NR; i++) {
      const t = i / (NR - 1);
      const r = R0 * Math.pow(R1 / R0, t);
      for (let j = 0; j < NA; j++) {
        const a = (j / NA) * Math.PI * 2;
        const x = CX + Math.cos(a) * r, z = CZ + Math.sin(a) * r;
        let h = demFar(x, z) - DEM_REF;
        // the plain: small values are canopy/villages in the DSM — flatten them, keep the hills
        if (h < 25) h = h * 0.25;
        // sink the inner edge under the near ground so the seam does not show
        h -= 2 * (1 - THREE.MathUtils.smoothstep(r, R0, R0 + 400));
        hs[i * NA + j] = h;
        pos.set([x, h, z], (i * NA + j) * 3);
      }
    }
    for (let i = 0; i < NR; i++)
      for (let j = 0; j < NA; j++) {
        const k = i * NA + j;
        const x = pos[k * 3], z = pos[k * 3 + 2], h = hs[k];
        const hj = hs[i * NA + ((j + 1) % NA)], hi = hs[Math.min(NR - 1, i + 1) * NA + j];
        const slope = Math.min(1, (Math.abs(hj - h) + Math.abs(hi - h)) / 40);
        const hill = THREE.MathUtils.smoothstep(h, 20, 70);
        // plain: patchwork of fields with dark mango/palm groves round the villages
        const g = vnoise(x / 260, z / 260) * 0.7 + vnoise(x / 70, z / 70) * 0.3;
        c.copy(FIELD).lerp(FALLOW, vnoise(x / 500 + 9, z / 500) * 0.6).lerp(GROVE, THREE.MathUtils.smoothstep(g, 0.55, 0.75));
        // hills: scrub forest, rock on the steep faces
        c.lerp(SCRUB.clone().lerp(ROCK, slope), hill);
        col.set([c.r, c.g, c.b], k * 3);
      }
    const idx: number[] = [];
    for (let i = 0; i < NR - 1; i++)
      for (let j = 0; j < NA; j++) {
        const a = i * NA + j, b = i * NA + ((j + 1) % NA), cc = (i + 1) * NA + j, d = (i + 1) * NA + ((j + 1) % NA);
        idx.push(a, b, cc, b, d, cc);
      }
    const g = new THREE.BufferGeometry();
    g.setAttribute("position", new THREE.BufferAttribute(pos, 3));
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setIndex(idx);
    g.computeVertexNormals();
    return g;
  }, []);
  const mat = useMemo(() => new THREE.MeshLambertMaterial({ vertexColors: true }), []);
  return <mesh geometry={geo} material={mat} receiveShadow={false} frustumCulled={false} />;
}
