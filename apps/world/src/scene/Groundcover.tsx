import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useFrame } from "@react-three/fiber";
import type { Structure } from "../generate/structures";
import { stateAt } from "../generate/structures";
import { buildPaths, pathEdge, walkOf, toWorld } from "../sim/paths";
import { footprints, insideFootprint, pondAt, meshHeight, PONDS } from "./terrain";
import { shrubGeometry } from "./shrubGeometry";
import { monthOf } from "../sim/weather";
import { useStore } from "../store";
import { species, detailOf, Grove } from "./Trees";

/**
 * Illustrative planting between the buildings and along the ways.
 *  - Flowering palāśa is one visual interpretation of the red flowers in Huili. Exact species and planting locations are uncertain.
 *  - clumps of kuśa grass (Desmostachya), the coarse sacred grass cut for seats and mats (analogy);
 *  - scrub of ākanda (Calotropis), oleander (karavīra) and jasmine (mallikā) along walls and paths — flowers for
 *    the daily offerings (Yijing: "incense and flowers"; the species are native and in use then; placing is atmosphere);
 *  - small kitchen gardens behind the monasteries, worked by the lay servants (Takakusu on Yijing: the 'pure men'
 *    cultivate for the saṅgha; the gardens' place is reconstruction).
 */
const rng = (seed: number) => { let s = seed >>> 0 || 1; return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296); };
function vnoise(x: number, z: number) {
  const h = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s); };
  const i = Math.floor(x), j = Math.floor(z), u = x - i, v = z - j, su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
  return (h(i, j) * (1 - su) + h(i + 1, j) * su) * (1 - sv) + (h(i, j + 1) * (1 - su) + h(i + 1, j + 1) * su) * sv;
}
/** A clump of coarse grass: a fan of tapered blades, dark at the root, straw at the tips. */
function tuftGeo(seed: number, dry: number) {
  const r = rng(seed), pos: number[] = [], col: number[] = [];
  const base = [0.2 + 0.3 * dry, 0.3 + 0.1 * dry, 0.1], tip = [0.55 + 0.25 * dry, 0.6 + 0.05 * dry, 0.3 + 0.1 * dry];
  for (let k = 0; k < 11; k++) {
    const a = r() * Math.PI * 2, lean = 0.15 + r() * 0.45, h = 0.55 + r() * 0.5, w = 0.025;
    const ox = (r() - 0.5) * 0.12, oz = (r() - 0.5) * 0.12, tx = ox + Math.cos(a) * lean * h, tz = oz + Math.sin(a) * lean * h;
    const px = -Math.sin(a) * w, pz = Math.cos(a) * w;
    pos.push(ox - px, 0, oz - pz, ox + px, 0, oz + pz, tx, h, tz);
    col.push(...base, ...base, ...tip);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  const n = new Float32Array(pos.length).fill(0);
  for (let i = 0; i < n.length; i += 3) n[i + 1] = 1; // lit like the ground under them
  g.setAttribute("normal", new THREE.BufferAttribute(n, 3));
  return g;
}

interface Spot { x: number; z: number; s: number; r: number; c?: THREE.Color }

function Inst({ geo, mat, spots, shadow = true, sink = 0 }: { geo: THREE.BufferGeometry; mat: THREE.Material; spots: Spot[]; shadow?: boolean; sink?: number }) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), sc = new THREE.Vector3();
    spots.forEach((s, i) => {
      m.compose(v.set(s.x, meshHeight(s.x, s.z) - sink * s.s, s.z), q.setFromEuler(e.set(0, s.r, 0)), sc.set(s.s, s.s, s.s));
      ref.current.setMatrixAt(i, m);
      if (s.c) ref.current.setColorAt(i, s.c);
    });
    ref.current.count = spots.length;
    ref.current.instanceMatrix.needsUpdate = true;
    if (ref.current.instanceColor) ref.current.instanceColor.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [spots]);
  return <instancedMesh ref={ref} args={[geo, mat, Math.max(1, spots.length)]} castShadow={shadow} receiveShadow />;
}

export function Groundcover({ structures }: { structures: Structure[] }) {
  const dating = useStore((s) => s.dating);
  const year = useStore((s) => s.year);
  const quality = useStore((s) => s.quality);
  const mode = useStore((s) => s.mode);
  const month = useStore((s) => monthOf(s.dayOfYear));
  const monsoon = month >= 5 && month <= 8;
  const flowering = month >= 1 && month <= 3;
  const lines = buildPaths(structures, year, dating);
  const geos = useMemo(() => ({
    oleander: shrubGeometry(3, [0.095, 0.20, 0.052], [0.64, 0.27, 0.34], 14),
    jasmine: shrubGeometry(5, [0.071, 0.17, 0.054], [0.8, 0.77, 0.66], 18),
    akanda: shrubGeometry(7, [0.12, 0.19, 0.11], [0.57, 0.44, 0.57], 10),
    scrub: shrubGeometry(9, [0.13, 0.18, 0.060], null),
    tuftGreen: tuftGeo(11, 0.2), tuftDry: tuftGeo(13, 0.85),
    veg: shrubGeometry(31, [0.11, 0.26, 0.07], null),
  }), []);
  const mats = useMemo(() => ({
    leaf: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.94, side: THREE.DoubleSide }),
    grass: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9, side: THREE.DoubleSide }),
    bed: new THREE.MeshStandardMaterial({ color: "#6b5038", roughness: 1, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -2 }),
  }), []);
  // wind in the grass clumps and the shrubs
  const wind = useMemo(() => ({ uTime: { value: 0 } }), []);
  useMemo(() => {
    for (const m of [mats.grass, mats.leaf]) {
      m.onBeforeCompile = (sh) => {
        sh.uniforms.uTime = wind.uTime;
        sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nuniform float uTime;").replace("#include <begin_vertex>", `#include <begin_vertex>
          vec4 wp0 = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
          float bend = max(position.y, 0.0) * max(position.y, 0.0);
          float gust = sin(uTime * 1.5 + wp0.x * 0.2 + wp0.z * 0.13) + 0.4 * sin(uTime * 3.3 + wp0.x * 0.7);
          transformed.x += bend * 0.07 * gust; transformed.z += bend * 0.03 * gust;`);
      };
    }
  }, [mats, wind]);
  useFrame((_, dt) => { wind.uTime.value += dt; });

  // Material changes preserve individual plant positions when the visitor moves the season slider.
  useEffect(() => {
    mats.grass.color.set(monsoon ? "#a2cb78" : "#fff3ca");
    mats.leaf.color.set(monsoon ? "#d4edcf" : "#f2e2c8");
  }, [mats, monsoon]);

  const data = useMemo(() => {
    const standing = structures.filter((s) => stateAt(s, year, dating).state === "standing");
    const notMound = structures.filter((s) => {
      const state = stateAt(s, year, dating).state;
      return state === "standing" || state === "ruin";
    });
    const fpIn = footprints(notMound, 0.8), fpNear = footprints(standing, 5), fpWide = footprints(standing, 14);
    const k = quality === "low" ? 0.4 : quality === "medium" ? 0.7 : 1;
    const r = rng(4242);
    const free = (x: number, z: number, onPath = 0.6) => !insideFootprint(fpIn, x, z) && pathEdge(lines, x, z) > onPath && !pondAt(x, z) && !pondAt(x + 2, z) && !pondAt(x - 2, z) && !pondAt(x, z + 2) && !pondAt(x, z - 2);
    const X0 = -260, X1 = 320, Z0 = -660, Z1 = 160;
    const shrubs: Record<"oleander" | "jasmine" | "akanda" | "scrub", Spot[]> = { oleander: [], jasmine: [], akanda: [], scrub: [] };
    const tufts: { g: Spot[]; d: Spot[] } = { g: [], d: [] };
    // shrubs: thick along the foot of walls and the edges of paths, scattered elsewhere
    for (let n = 0; n < 40000 * k; n++) {
      const x = X0 + r() * (X1 - X0), z = Z0 + r() * (Z1 - Z0);
      if (!free(x, z)) continue;
      const pe = pathEdge(lines, x, z), nearWall = insideFootprint(fpNear, x, z), patch = vnoise(x / 30, z / 30);
      const p = nearWall ? 0.75 : pe < 3.5 ? 0.45 : 0.03 + 0.25 * Math.max(0, patch - 0.5);
      if (r() > p) continue;
      const kind = nearWall ? (r() < 0.45 ? "jasmine" : r() < 0.6 ? "oleander" : "scrub") : pe < 3.5 ? (r() < 0.5 ? "akanda" : r() < 0.7 ? "oleander" : "scrub") : r() < 0.6 ? "scrub" : "akanda";
      const spot = { x, z, s: 0.6 + r() * 0.8, r: r() * 6.28, c: new THREE.Color(1, 1, 1).multiplyScalar(0.85 + r() * 0.3) };
      if (pe > geos[kind].userData.reach * spot.s + 0.18) shrubs[kind].push(spot);
    }
    // kuśa and other coarse grass in patches out in the open (the near lawn is drawn blade by blade in Landscape)
    for (let n = 0; n < 60000 * k; n++) {
      const x = X0 + r() * (X1 - X0), z = Z0 + r() * (Z1 - Z0);
      const patch = vnoise(x / 14, z / 14) * 0.7 + vnoise(x / 4, z / 4) * 0.3;
      if (patch < 0.5 || !free(x, z, 0.3) || (insideFootprint(fpWide, x, z) && r() < 0.7)) continue;
      const dry = patch > 0.68 || r() < 0.3;
      (dry ? tufts.d : tufts.g).push({ x, z, s: 0.6 + r() * 0.9 * patch, r: r() * 6.28, c: new THREE.Color(1, 1, 1).multiplyScalar(0.8 + r() * 0.4) });
    }
    // palāśa in flower: by the tanks, along the tracks, and a few by the temples
    const palash: Spot[][] = [[], []];
    for (let n = 0, tries = 0; n < 90 && tries < 9000; tries++) {
      const pd = PONDS[Math.floor(r() * 2)];
      let x: number, z: number;
      if (r() < 0.55) { const side = Math.floor(r() * 4), u = r() - 0.5; x = pd.x + (side < 2 ? u * pd.w : (side === 2 ? -1 : 1) * (pd.w / 2 + 5 + r() * 12)); z = pd.z + (side >= 2 ? u * pd.d : (side === 0 ? -1 : 1) * (pd.d / 2 + 5 + r() * 12)); }
      else { x = X0 + r() * (X1 - X0); z = Z0 + r() * (Z1 - Z0); const pe = pathEdge(lines, x, z); if (!(pe > 3 && pe < 12) && r() < 0.8) continue; }
      if (!free(x, z, 3) || insideFootprint(fpNear, x, z)) continue;
      palash[n % 2].push({ x, z, s: 0.8 + r() * 0.5, r: r() * 6.28 });
      n++;
    }
    // kitchen gardens behind the monasteries: beds of vegetables in rows
    const beds: { x: number; z: number; w: number; d: number; rot: number }[] = [];
    const veg: Spot[] = [];
    for (const s of standing) {
      if (!s.plan || !walkOf(structures, s, footprints(notMound, 2.5))) continue;
      const p = s.plan;
      for (let b = 0; b < 3; b++) {
        const lx = p.hx + 24 + (b % 2) * 11, lz = (b - 1) * p.hz * 0.45;
        const c = toWorld(s, lx, lz);
        if (!free(c.x, c.y, 2) || insideFootprint(fpNear, c.x, c.y)) continue;
        beds.push({ x: c.x, z: c.y, w: 9, d: 7, rot: (s.rot * Math.PI) / 180 });
        for (let row = 0; row < 5; row++) for (let q = 0; q < 8; q++) {
          const w = toWorld(s, lx - 4 + q * 1.15, lz - 2.8 + row * 1.4);
          veg.push({ x: w.x, z: w.y, s: 0.35 + r() * 0.12, r: r() * 6.28, c: new THREE.Color(1, 1, 1).multiplyScalar(0.9 + r() * 0.2) });
        }
      }
    }
    return { shrubs, tufts, palash, beds, veg };
  }, [structures, lines, quality, geos]);

  const bedGeo = useMemo(() => {
    const parts = data.beds.map((b) => {
      const g = new THREE.PlaneGeometry(b.w, b.d, 6, 5).rotateX(-Math.PI / 2).rotateY(b.rot).translate(b.x, 0, b.z);
      const p = g.attributes.position;
      for (let i = 0; i < p.count; i++) p.setY(i, meshHeight(p.getX(i), p.getZ(i)) + 0.04);
      g.computeVertexNormals();
      return g;
    });
    return parts.length ? mergeGeometries(parts)! : new THREE.BufferGeometry();
  }, [data.beds]);

  const palashTrees = useMemo(() => species(detailOf(quality)).palash, [quality]);
  useEffect(() => {
    // Illustrative seasonal treatment: dry-season flower clusters give way to leaf cover.
    for (const tree of palashTrees) {
      if (tree.leaf instanceof THREE.MeshStandardMaterial) tree.leaf.color.set(flowering ? "#ed652e" : "#557440");
    }
  }, [palashTrees, flowering]);
  const palashSpots = useMemo(() => [...data.palash[0], ...data.palash[1]], [data.palash]);
  if (mode === "plan") return null;
  return (
    <group>
      <Inst geo={geos.oleander} mat={mats.leaf} spots={data.shrubs.oleander} sink={0.018} />
      <Inst geo={geos.jasmine} mat={mats.leaf} spots={data.shrubs.jasmine} sink={0.018} />
      <Inst geo={geos.akanda} mat={mats.leaf} spots={data.shrubs.akanda} sink={0.018} />
      <Inst geo={geos.scrub} mat={mats.leaf} spots={data.shrubs.scrub} sink={0.018} />
      <Inst geo={geos.tuftGreen} mat={mats.grass} spots={data.tufts.g} shadow={false} sink={0.02} />
      <Inst geo={geos.tuftDry} mat={mats.grass} spots={data.tufts.d} shadow={false} sink={0.02} />
      <Grove list={palashTrees} spots={palashSpots} />
      {data.beds.length > 0 && <mesh geometry={bedGeo} material={mats.bed} receiveShadow />}
      {data.veg.length > 0 && <Inst geo={geos.veg} mat={mats.leaf} spots={data.veg} sink={0.05} />}
    </group>
  );
}
