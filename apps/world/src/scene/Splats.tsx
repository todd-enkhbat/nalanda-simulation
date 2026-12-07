import { db } from "../content";
import { useEffect, useMemo } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { SparkRenderer, SplatMesh } from "@sparkjsdev/spark";
import { useStore } from "../store";
import { meshHeight } from "./terrain";
import type { SurveyCapture } from "./RuinsCapture";

/**
 * Gaussian splats (Spark renderer, MIT). Two uses:
 *  1. Tree canopies near the precinct as thousands of soft leaf-clump splats instead of polygon blobs.
 *     These are generated, not captured: atmosphere, like all the vegetation.
 *  2. A licensed survey of the ruins, framed by its acquisition year and registered to the site mesh.
 */

export function SparkLayer() {
  const gl = useThree((s) => s.gl);
  const spark = useMemo(() => new SparkRenderer({ renderer: gl }), [gl]);
  return <primitive object={spark} />;
}

export interface Crown { x: number; z: number; s: number; r: number; kind: number }

function rng(seed: number) {
  let s = seed >>> 0 || 1;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

const LEAF = [new THREE.Color("#355f26"), new THREE.Color("#5a8a32"), new THREE.Color("#2f5424")];
/** Crown shape per species: [cluster spread, base height, cluster radius, height gain]. */
const SHAPE = [
  { spread: 4.2, base: 4.2, rad: 1.8, rise: 0.7 },   // mango: dense dome reaching low
  { spread: 4.6, base: 6.0, rad: 1.9, rise: 1.1 },   // peepal: taller, more open
  { spread: 8.0, base: 5.2, rad: 2.3, rise: 0.25 },  // banyan: very wide and low
];

/** Leaf-clump splats over a clumpy dome crown (mango-like), shading baked: dark inside and below, light on the top. */
export function SplatCrowns({ crowns, palms = [], bamboo = [], bambooTips = [] }: { crowns: Crown[]; palms?: Crown[]; bamboo?: { x: number; z: number; s: number; r: number }[]; bambooTips?: { a: THREE.Vector3; b: THREE.Vector3 }[] }) {
  const mesh = useMemo(() => {
    const m = new SplatMesh({
      constructSplats: (splats) => {
        const r = rng(4242);
        const c = new THREE.Vector3(), sc = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
        for (const t of crowns) {
          const g = meshHeight(t.x, t.z) - 0.1;
          const cs = Math.cos(t.r), sn = Math.sin(t.r);
          // clusters roughly as the polygon crowns (shadow casters) are built
          const clusters: [number, number, number, number][] = [];
          const sh = SHAPE[t.kind % 3];
          const nc = t.kind % 3 === 2 ? 26 : 16;
          for (let i = 0; i < nc; i++) {
            const a = r() * Math.PI * 2, d = Math.sqrt(r()) * sh.spread;
            clusters.push([Math.cos(a) * d, sh.base + (sh.spread - d) * sh.rise + r() * 0.8, Math.sin(a) * d, (sh.rad + r() * 1.4) * 1.05]);
          }
          const N = t.kind % 3 === 2 ? 760 : t.kind % 3 === 1 ? 420 : 480;
          for (let k = 0; k < N; k++) {
            const [cx, cy, cz, cr] = clusters[Math.floor(r() * clusters.length)];
            // a point near the cluster's surface
            const u = r() * 2 - 1, ph = r() * Math.PI * 2, rad = cr * (0.62 + 0.38 * Math.sqrt(r()));
            const nx = Math.sqrt(1 - u * u) * Math.cos(ph), ny = u, nz = Math.sqrt(1 - u * u) * Math.sin(ph);
            const lx = cx + nx * rad, ly = cy + ny * rad * 0.8, lz = cz + nz * rad;
            if (ly < 2.6) continue;
            c.set(t.x + (lx * cs + lz * sn) * t.s, g + ly * t.s, t.z + (-lx * sn + lz * cs) * t.s);
            sc.set(0.38 + r() * 0.3, 0.1 + r() * 0.06, 0.38 + r() * 0.3).multiplyScalar(t.s);
            q.setFromEuler(e.set((r() - 0.5) * 1.6, r() * 6.28, (r() - 0.5) * 1.6));
            // baked light: facing up and out is lit, the underside and the core are in shade
            const up = Math.max(0, ny), out = Math.min(1, Math.hypot(lx, lz) / 5);
            const lit = 0.45 + 0.5 * up + 0.2 * out + 0.15 * Math.max(0, (ly - 4) / 6) + (r() - 0.5) * 0.18;
            col.copy(LEAF[t.kind % 3]).offsetHSL((r() - 0.5) * 0.03, (r() - 0.5) * 0.1, 0).multiplyScalar(lit);
            col.convertLinearToSRGB(); // Spark takes display (sRGB) colours
            splats.pushSplat(c, sc, q, 0.92, col);
          }
        }
        // palmyra palms (Borassus): a crown of 20–25 stiff fan leaves on long stalks, dead leaves hanging below
        const f0 = new THREE.Color("#5f7a3a"), dead = new THREE.Color("#7a6440");
        for (const t of palms) {
          const g = meshHeight(t.x, t.z) - 0.1, top = g + 10.5 * t.s;
          for (let k = 0; k < 24; k++) {
            const a = r() * Math.PI * 2, el = -0.3 + r() * 1.5; // leaf direction: azimuth and elevation
            const dir = new THREE.Vector3(Math.cos(a) * Math.cos(el), Math.sin(el), Math.sin(a) * Math.cos(el));
            const isDead = el < 0.05;
            const stalk = (1.3 + r() * 0.5) * t.s;
            const centre = new THREE.Vector3(t.x, top, t.z).addScaledVector(dir, stalk);
            // the fan: leaflets radiating in a half-disc perpendicular-ish to the stalk
            const side = new THREE.Vector3().crossVectors(dir, new THREE.Vector3(0, 1, 0)).normalize();
            const upv = new THREE.Vector3().crossVectors(side, dir).normalize();
            for (let j = 0; j < 22; j++) {
              const ang = (j / 21) * Math.PI - Math.PI / 2, rad = (0.9 + r() * 0.2) * t.s;
              const ldir = side.clone().multiplyScalar(Math.sin(ang)).addScaledVector(upv, Math.cos(ang)).addScaledVector(dir, 0.35).normalize();
              c.copy(centre).addScaledVector(ldir, rad * 0.55);
              sc.set(0.05 * t.s, rad * 0.5, 0.012);
              q.setFromUnitVectors(new THREE.Vector3(0, 1, 0), ldir);
              col.copy(isDead ? dead : f0).offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.08).multiplyScalar(0.75 + 0.35 * Math.max(0, ldir.y));
              col.convertLinearToSRGB();
              splats.pushSplat(c, sc, q, 0.95, col);
            }
          }
        }
        // bamboo: narrow leaves in sprays along the upper culms
        const bl = new THREE.Color("#7a9a3c");
        for (const t of bamboo) {
          const g = meshHeight(t.x, t.z) - 0.1, cs = Math.cos(t.r), sn = Math.sin(t.r);
          for (const tp of bambooTips) {
            for (let j = 0; j < 70; j++) {
              const u = 0.3 + 0.7 * Math.sqrt(r());
              const lx = tp.a.x + (tp.b.x - tp.a.x) * u + (r() - 0.5) * 1.6, ly = tp.a.y + (tp.b.y - tp.a.y) * u, lz = tp.a.z + (tp.b.z - tp.a.z) * u + (r() - 0.5) * 1.6;
              c.set(t.x + (lx * cs + lz * sn) * t.s, g + ly * t.s, t.z + (-lx * sn + lz * cs) * t.s);
              sc.set(0.045, 0.26 * t.s, 0.01);
              q.setFromEuler(e.set(0.8 + r() * 0.8, r() * 6.28, r() - 0.5));
              col.copy(bl).offsetHSL((r() - 0.5) * 0.04, 0, (r() - 0.5) * 0.1).multiplyScalar(0.7 + 0.4 * u);
              col.convertLinearToSRGB();
              splats.pushSplat(c, sc, q, 0.95, col);
            }
          }
        }
      },
    });
    return m;
  }, [crowns, palms, bamboo, bambooTips]);
  // daylight tint: splats are unlit, so dim and warm them with the sun
  useFrame(() => {
    const sun = (window as any).__sun as THREE.Vector3 | undefined;
    if (!sun) return;
    const day = THREE.MathUtils.smoothstep(sun.y, -0.16, 0.3);
    const warm = 1 - THREE.MathUtils.smoothstep(sun.y, 0.0, 0.35);
    mesh.recolor.setRGB(0.12 + 0.95 * day, 0.13 + 0.88 * day - 0.08 * warm * day, 0.18 + 0.8 * day - 0.2 * warm * day);
  });
  useEffect(() => () => mesh.dispose(), [mesh]);
  return <primitive object={mesh} />;
}

/** Allocated only while the registered survey is visible. */
export function SurveySplat({ capture }: { capture: SurveyCapture }) {
  const gl = useThree((s) => s.gl);
  const group = useMemo(() => new THREE.Group(), []);
  useEffect(() => {
    const renderer = new SparkRenderer({ renderer: gl });
    const survey = new SplatMesh({ url: `${import.meta.env.BASE_URL}${capture.url}` });
    let active = true;
    useStore.setState({surveyStatus:"loading"});
    survey.initialized.then(() => { if(active) useStore.setState({surveyStatus:"ready"}); }, () => { if(active) useStore.setState({surveyStatus:"failed"}); });
    survey.position.fromArray(capture.position ?? [0, 0, 0]);
    if (capture.gradeAnchor) {
      const temple=db.layout.structures.find(s=>s.id==="place:temple-3")!;
      survey.position.x+=temple.x-capture.gradeAnchor[0];
      survey.position.z+=temple.z-capture.gradeAnchor[1];
      survey.position.y+=meshHeight(temple.x,temple.z);
    }
    survey.rotation.y = THREE.MathUtils.degToRad(capture.rotationY ?? 0);
    survey.scale.setScalar(capture.scale ?? 1);
    group.add(renderer, survey);
    return () => {
      active = false;
      useStore.setState({surveyStatus:"idle"});
      group.remove(renderer, survey);
      survey.dispose();
      renderer.dispose();
    };
  }, [gl, capture, group]);
  return <primitive object={group} />;
}
