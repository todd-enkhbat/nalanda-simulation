import { useEffect, useMemo, useState } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { SparkRenderer, SplatMesh } from "@sparkjsdev/spark";
import { terrain } from "./terrain";
import { useStore } from "../store";

/**
 * Gaussian splats (Spark renderer, MIT). Two uses:
 *  1. Tree canopies near the precinct as thousands of soft leaf-clump splats instead of polygon blobs.
 *     These are generated, not captured: atmosphere, like all the vegetation.
 *  2. A captured splat of the ruins as they are today (phone or drone capture, or a world-model scene), shown at the
 *     "excavated" end of the timeline, if public/splats/ruins-today.json is present:
 *       { "url": "splats/ruins-today.spz", "position": [x, y, z], "rotationY": deg, "scale": s }
 *     No such capture is published for Nālandā yet, so none ships with the app.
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

const LEAF = [new THREE.Color("#3f6a2a"), new THREE.Color("#4f7a2c"), new THREE.Color("#355c28")];

/** Leaf-clump splats over a clumpy dome crown (mango-like), shading baked: dark inside and below, light on the top. */
export function SplatCrowns({ crowns, palms = [] }: { crowns: Crown[]; palms?: Crown[] }) {
  const mesh = useMemo(() => {
    const m = new SplatMesh({
      constructSplats: (splats) => {
        const r = rng(4242);
        const c = new THREE.Vector3(), sc = new THREE.Vector3(), q = new THREE.Quaternion(), e = new THREE.Euler(), col = new THREE.Color();
        for (const t of crowns) {
          const g = terrain(t.x, t.z) - 0.1;
          const cs = Math.cos(t.r), sn = Math.sin(t.r);
          // clusters roughly as the polygon crowns (shadow casters) are built
          const clusters: [number, number, number, number][] = [];
          for (let i = 0; i < 16; i++) {
            const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 4.2;
            clusters.push([Math.cos(a) * d, 4.2 + (4.2 - d) * 0.7 + r() * 0.8, Math.sin(a) * d, (1.8 + r() * 1.4) * 1.05]);
          }
          const N = 480;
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
        // palms: arching fronds of narrow leaflets
        const f0 = new THREE.Color("#5b7a34");
        for (const t of palms) {
          const g = terrain(t.x, t.z) - 0.1, top = g + 8.8 * t.s;
          for (let k = 0; k < 16; k++) {
            const a = (k / 16) * Math.PI * 2 + r() * 0.3, lift = 0.5 + r() * 0.6, L = (3.2 + r() * 1.2) * t.s;
            const dx = Math.cos(a), dz = Math.sin(a);
            for (let j = 0; j < 34; j++) {
              const u = j / 34;
              // the frond rises then droops
              const along = u * L, h = lift * u * L * 0.9 - 1.6 * (u * u) * L * 0.55;
              for (const side of [-1, 1]) {
                const w = (0.45 - 0.3 * u) * t.s;
                c.set(t.x + dx * along - dz * side * w * 0.6, top + h - w * 0.25, t.z + dz * along + dx * side * w * 0.6);
                sc.set(w * 0.55, 0.012, 0.05);
                q.setFromEuler(e.set(0.4 * side, -a + (side * Math.PI) / 2, 0.5 * side));
                col.copy(f0).offsetHSL((r() - 0.5) * 0.03, 0, (r() - 0.5) * 0.06).multiplyScalar(0.7 + 0.4 * (1 - u));
                col.convertLinearToSRGB();
                splats.pushSplat(c, sc, q, 0.95, col);
              }
            }
          }
        }
      },
    });
    return m;
  }, [crowns, palms]);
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

/** A captured splat of today's ruins, shown once a building is excavated, if one has been dropped into public/splats. */
export function RuinsCapture() {
  const year = useStore((s) => s.year);
  const mode = useStore((s) => s.mode);
  const [cfg, setCfg] = useState<{ url: string; position?: number[]; rotationY?: number; scale?: number } | null>(null);
  useEffect(() => {
    fetch(`${import.meta.env.BASE_URL}splats/ruins-today.json`)
      .then((r) => (r.ok && r.headers.get("content-type")?.includes("json") ? r.json() : null))
      .then(setCfg)
      .catch(() => setCfg(null));
  }, []);
  const mesh = useMemo(() => {
    if (!cfg) return null;
    const m = new SplatMesh({ url: `${import.meta.env.BASE_URL}${cfg.url}` });
    const [x = 0, y = 0, z = 0] = cfg.position ?? [];
    m.position.set(x, y, z);
    m.rotation.y = ((cfg.rotationY ?? 0) * Math.PI) / 180;
    m.scale.setScalar(cfg.scale ?? 1);
    return m;
  }, [cfg]);
  if (!mesh || year < 1915 || mode === "plan") return null;
  return <primitive object={mesh} />;
}
