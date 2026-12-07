import { use, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { useFrame } from "@react-three/fiber";

// EZ-Tree ships ~4 MB of bark and leaf photographs inlined as base64. Loading it as its own chunk keeps them out of the
// main bundle: the download starts as soon as this module is evaluated and runs alongside the rest of boot, and the
// trees grow in once it arrives (components that draw them suspend until then).
let ez: typeof import("@dgreenheck/ez-tree") | null = null;
const treeLibrary = import("@dgreenheck/ez-tree").then((m) => { ez = m; });
import { meshHeight } from "./terrain";

/**
 * Trees near the precinct, grown procedurally with EZ-Tree (MIT, Dan Greenheck): bark from photographed textures with
 * normal and ambient-occlusion maps, crowns of alpha-cut leaf cards. Each species is a few grown individuals, drawn
 * instanced. Leaf shapes are the library's (ash, aspen, oak); species are suggested by habit, leaf size and colour:
 *  - mango: short trunk, dense dark rounded crown reaching low (Huili's Amra groves);
 *  - peepal: tall, spreading, pale bark, open crown of broad leaves;
 *  - banyan: very wide, low, heavy limbs, with aerial prop-roots;
 *  - palāśa: in February leafless and covered in orange-red flowers (Huili's "kanaka" by the tanks).
 * Also the palmyra palm, built here: a straight grey trunk and a crown of pleated fan leaves with a skirt of dead ones.
 * Atmosphere, not evidence.
 */

export interface Spot { x: number; z: number; s: number; r: number; kind?: number }

export interface Grown { branches: THREE.BufferGeometry; leaves: THREE.BufferGeometry; bark: THREE.Material; leaf: THREE.Material; roots?: THREE.Vector3[] }

const wind = { uTime: { value: 0 } };

/** Leaf material that keeps instancing (EZ-Tree's own replaces the projection step) and sways in the wind. */
export function leafMaterial(map: THREE.Texture, color: THREE.ColorRepresentation, alphaTest = 0.5) {
  const m = new THREE.MeshStandardMaterial({ map, color, side: THREE.DoubleSide, alphaTest, roughness: 0.75, metalness: 0 });
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = wind.uTime;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nuniform float uTime;")
      .replace("#include <begin_vertex>", `#include <begin_vertex>
        #ifdef USE_INSTANCING
          vec3 wp = (instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0)).xyz;
        #else
          vec3 wp = vec3(0.0);
        #endif
        float ph = dot(wp, vec3(0.11, 0.0, 0.07)) + position.x * 0.35 + position.z * 0.27;
        float h = clamp(position.y / 8.0, 0.0, 1.0);
        transformed.x += h * (0.07 * sin(uTime * 1.3 + ph) + 0.03 * sin(uTime * 3.7 + ph * 2.1));
        transformed.z += h * (0.05 * sin(uTime * 1.1 + ph * 1.3));
        transformed.y += 0.02 * sin(uTime * 4.0 + ph * 3.0);`);
  };
  m.customProgramCacheKey = () => "leaf-wind";
  return m;
}

/** Original lanceolate mango leaf spray, patterned from botanical morphology.
 * Branching and leaf arrangement within an individual tree are illustrative.
 */
let mangoSpray: THREE.CanvasTexture | undefined;
function mangoLeafMap() {
  if (mangoSpray) return mangoSpray;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext("2d")!;
  ctx.lineCap = "round";
  ctx.strokeStyle = "#777655";
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.moveTo(125, 256); ctx.quadraticCurveTo(154, 125, 127, 14); ctx.stroke();
  for (let pair = 0; pair < 5; pair++) {
    for (const side of [-1, 1]) {
      const t = pair / 5;
      ctx.save();
      const variation = Math.sin(pair * 2.7 + side);
      ctx.translate(136 + Math.sin(t * Math.PI) * 5, 196 - t * 182 + side * (5 + pair % 2 * 3));
      ctx.rotate(side * (1.07 - t * 0.31 + variation * 0.19));
      const len = (108 - t * 55) * (1 + variation * 0.1), width = len * (0.17 + variation * 0.015);
      const shade = ctx.createLinearGradient(-width, 0, width, 0);
      shade.addColorStop(0, "#849566"); shade.addColorStop(0.47, "#aab47c");
      shade.addColorStop(0.54, "#798e64"); shade.addColorStop(1, "#a1ad78");
      ctx.fillStyle = shade;
      ctx.beginPath(); ctx.moveTo(0, 0);
      ctx.bezierCurveTo(-width, -len * 0.18, -width, -len * 0.61, width * 0.45 * side, -len);
      ctx.bezierCurveTo(width, -len * 0.62, width, -len * 0.25, 0, 0);
      ctx.fill();
      // Fine, arching lateral veins meet the slightly curved midrib. They
      // survive close inspection and disappear into the mipmaps at a distance.
      ctx.save(); ctx.clip(); ctx.lineWidth = .55;
      ctx.strokeStyle = "rgba(214,220,157,.54)";
      for (let v = 1; v < 12; v++) {
        const ly = -len * v / 13;
        for (const sign of [-1,1]) {
          ctx.beginPath(); ctx.moveTo(0,ly);
          ctx.quadraticCurveTo(sign*width*.61,ly-len*.05,sign*width*1.1,ly-len*.17); ctx.stroke();
        }
      }
      ctx.restore();
      ctx.strokeStyle = "#bec794"; ctx.lineWidth = 0.85;
      ctx.beginPath(); ctx.moveTo(0, -2); ctx.lineTo(0, -len * 0.92); ctx.stroke();
      ctx.restore();
    }
  }
  mangoSpray = new THREE.CanvasTexture(canvas);
  mangoSpray.colorSpace = THREE.SRGBColorSpace;
  return mangoSpray;
}

function barkMaterial(src: THREE.MeshPhongMaterial, tint: THREE.ColorRepresentation) {
  return new THREE.MeshStandardMaterial({
    map: src.map, normalMap: src.normalMap, aoMap: src.aoMap, roughnessMap: (src as any).roughnessMap,
    color: tint, roughness: 1, metalness: 0, normalScale: new THREE.Vector2(1.2, 1.2),
  });
}

/** Grow one individual from a preset, edited, scaled to `height` metres, base at the origin. */
function grow(preset: string, seed: number, height: number, edit: (o: any) => void, leafTint: string, barkTint: string, leafType?: string): Grown {
  const t = new ez!.Tree();
  t.loadPreset(preset);
  t.options.seed = seed;
  edit(t.options);
  if (leafType) t.options.leaves.type = leafType;
  t.generate();
  const b = t.branchesMesh.geometry.clone(), l = t.leavesMesh.geometry.clone();
  b.computeBoundingBox();
  const h = Math.max(b.boundingBox!.max.y, (l.computeBoundingBox(), l.boundingBox!.max.y));
  const k = height / h;
  b.scale(k, k, k); l.scale(k, k, k);
  b.setAttribute("uv2", b.getAttribute("uv"));
  // leaf normals bent outward from the crown's centre, so the crown shades as a mass, not as flat cards
  l.computeBoundingBox();
  const c = l.boundingBox!.getCenter(new THREE.Vector3());
  const p = l.getAttribute("position"), n = l.getAttribute("normal");
  const v = new THREE.Vector3(), o = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    o.set(p.getX(i) - c.x, (p.getY(i) - c.y) * 1.4, p.getZ(i) - c.z).normalize();
    v.set(n.getX(i), n.getY(i), n.getZ(i)).multiplyScalar(0.3).add(o.multiplyScalar(0.7)).normalize();
    n.setXYZ(i, v.x, v.y, v.z);
  }
  const bark = barkMaterial(t.branchesMesh.material as THREE.MeshPhongMaterial, barkTint);
  // Thin sprays average to partly transparent pixels in the smaller mip levels.
  // Keep their silhouette across the water, while discarding the space between leaves.
  const leaf = leafMaterial((t.leavesMesh.material as THREE.MeshPhongMaterial).map!, leafTint, 0.24);
  t.branchesMesh.geometry.dispose(); t.leavesMesh.geometry.dispose();
  return { branches: b, leaves: l, bark, leaf };
}

/** Species: each a few individuals (seeds). Kinds follow Vegetation's scatter: 0 mango, 1 peepal, 2 banyan; 4 palāśa. */
export function growSpecies(detail: number) {
  const fewer = (o: any) => {
    // trim the finest twigs and leaf count with the quality setting
    o.leaves.count = Math.max(4, Math.round(o.leaves.count * detail));
    if (o.branch.children[2] !== undefined) o.branch.children[2] = Math.max(2, Math.round(o.branch.children[2] * (0.6 + 0.4 * detail)));
  };
  const mango = [11, 23, 37].map((seed) => grow("Oak Medium", seed, 11, (o) => {
    fewer(o);
    o.branch.length[0] *= 0.62; o.branch.angle[1] = 62; o.branch.start[1] = 0.25;
    o.leaves.size *= 1.8; o.leaves.count = Math.round(o.leaves.count * 1.6);
  }, "#799454", "#a08a74", "ash"));
  for (const specimen of mango) {
    (specimen.leaf as THREE.MeshStandardMaterial).map = mangoLeafMap();
  }
  const peepal = [5, 19].map((seed) => grow("Ash Large", seed, 16, (o) => {
    fewer(o);
    // a wide crown low on a short trunk, not a tall bare pole
    o.branch.length[0] *= 0.68; o.branch.start[1] = 0.2; o.branch.children[0] = (o.branch.children[0] ?? 7) + 2;
    o.branch.angle[1] = 62; o.branch.length[1] *= 1.15; o.leaves.size *= 1.1;
  }, "#5f8a3a", "#c8bcae", "aspen"));
  const banyan = [7, 41].map((seed) => grow("Oak Large", seed, 13, (o) => {
    fewer(o);
    o.branch.length[0] *= 0.5; o.branch.length[1] *= 1.35; o.branch.angle[1] = 78; o.branch.start[1] = 0.3;
    o.branch.force.strength = -0.04; o.leaves.count = Math.round(o.leaves.count * 1.3);
  }, "#355a26", "#9a8c7c", "aspen"));
  const palash = [3, 29].map((seed) => grow("Ash Medium", seed, 7.5, (o) => {
    fewer(o);
    o.branch.gnarliness[1] = 0.25; o.leaves.size *= 0.7; o.leaves.count = Math.round(o.leaves.count * 0.8);
  }, "#ff6a1e", "#6e5a4c", "aspen"));
  // undergrowth bushes round the trees and along the field margins
  const bush = [13, 31].map((seed) => grow("Bush 1", seed, 2.2, (o) => { fewer(o); }, "#4a6a30", "#6a5a48", "ash"));
  // banyan prop-roots: thin aerial roots dropping from the limbs to the ground
  for (const g of banyan) g.roots = rootAttachments(g.branches);
  return { mango, peepal, banyan, palash, bush };
}

/** Choose spaced attachment points on actual low spreading limbs. */
function rootAttachments(branches: THREE.BufferGeometry) {
  branches.computeBoundingBox();
  const height = branches.boundingBox!.max.y;
  const pos = branches.getAttribute("position");
  const anchors: THREE.Vector3[] = [];
  for (let i = 0; i < pos.count && anchors.length < 18; i += 11) {
    const v = new THREE.Vector3().fromBufferAttribute(pos, i);
    if (v.y < height * 0.22 || v.y > height * 0.48 || Math.hypot(v.x, v.z) < 1.4) continue;
    if (anchors.every((a) => Math.hypot(a.x - v.x, a.z - v.z) > 0.88)) anchors.push(v);
  }
  return anchors;
}

/** Each column reaches its own point on the bank beneath its parent limb. */
function PropRoots({ spots, anchors, bark }: { spots: Spot[]; anchors: THREE.Vector3[]; bark: THREE.Material }) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  useLayoutEffect(() => {
    let count = 0;
    const column = new THREE.Matrix4();
    for (const tree of spots) {
      const c = Math.cos(tree.r), s = Math.sin(tree.r);
      const trunkBase = meshHeight(tree.x, tree.z) - 0.15;
      for (const [index, anchor] of anchors.entries()) {
        const x = tree.x + (anchor.x * c + anchor.z * s) * tree.s;
        const z = tree.z + (-anchor.x * s + anchor.z * c) * tree.s;
        const ground = meshHeight(x, z) - 0.06;
        const top = trunkBase + anchor.y * tree.s;
        if (top <= ground) continue;
        const width = tree.s * (0.065 + (index % 4) * 0.018);
        column.makeScale(width, top - ground, width).setPosition(x, (top + ground) / 2, z);
        ref.current.setMatrixAt(count++, column);
      }
    }
    ref.current.count = count;
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [spots, anchors]);
  return <instancedMesh name="grounded-banyan-roots" ref={ref} args={[undefined, bark, Math.max(1, spots.length * anchors.length)]} castShadow receiveShadow>
    <cylinderGeometry args={[0.6, 1, 1, 6, 1, true]}/>
  </instancedMesh>;
}

/** Leaf sprays for a bamboo clump: crossed cards of leaves along the upper culms, drooping outward. */
export function bambooLeaves(tips: { a: THREE.Vector3; b: THREE.Vector3 }[], seed: number) {
  let s = seed * 131 + 9;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const cards: THREE.BufferGeometry[] = [];
  for (const { a, b } of tips) {
    const out = new THREE.Vector3(b.x - a.x, 0, b.z - a.z).normalize();
    for (let k = 0; k < 13; k++) {
      const t = 0.35 + 0.65 * (k / 12) + (r() - 0.5) * 0.04;
      const p = a.clone().lerp(b, t);
      const w = 0.9 + r() * 0.5, h = 0.55 + r() * 0.3;
      for (const twist of [0, Math.PI / 2]) {
        const g = new THREE.PlaneGeometry(w, h).translate(w / 2, -h * 0.2, 0);
        g.rotateZ(-0.35 - r() * 0.5); // droop
        g.rotateX(twist + (r() - 0.5) * 0.6);
        g.rotateY(Math.atan2(-out.z, out.x) + (r() - 0.5) * 2.2);
        g.translate(p.x, p.y, p.z);
        cards.push(g.toNonIndexed());
      }
    }
  }
  return mergeGeometries(cards)!;
}

/* ───────────── palmyra ───────────── */

/** One fan leaf: a pleated, nearly circular blade on a petiole along +x; the blade splits into stiff pointed
 *  segments over its outer third, as palmyra leaves do. `tone` shades the leaf (older leaves darker and greyer). */
function fanLeaf(len: number, rad: number, droop: number, tone: [number, number, number]) {
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const folds = 40, rings = 6, span = Math.PI * 1.55;
  for (let j = 0; j <= rings; j++) {
    const f = j / rings, rr = f * rad;
    for (let i = 0; i <= folds; i++) {
      const a = -span / 2 + (i / folds) * span;
      const ridge = i % 2 === 0;
      // the outer third splits: valley points fall back, so each ridge ends in a point
      const split = f > 0.62 && !ridge ? (f - 0.62) / 0.38 : 0;
      const r2 = rr * (1 - 0.42 * split);
      const pleat = (ridge ? 1 : -1) * 0.06 * rr;
      const x = len + Math.cos(a) * r2 * 0.6 + r2 * 0.4, y = Math.sin(a) * r2, z = pleat - droop * rr * rr;
      pos.push(x, z, y);
      const sh = (ridge ? 1.0 : 0.78) * (1 - 0.15 * f);
      col.push(tone[0] * sh, tone[1] * sh, tone[2] * sh);
    }
  }
  for (let j = 0; j < rings; j++)
    for (let i = 0; i < folds; i++) {
      const a = j * (folds + 1) + i, b = a + 1, c = a + folds + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("color", new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx);
  // the petiole, a stiff stalk to the blade
  const pet = new THREE.CylinderGeometry(0.025, 0.05, len, 4, 1, true).rotateZ(-Math.PI / 2).translate(len / 2, 0, 0).toNonIndexed();
  const pc: number[] = [];
  for (let i = 0; i < pet.getAttribute("position").count; i++) pc.push(tone[0] * 0.9, tone[1] * 0.85, tone[2] * 0.7);
  pet.setAttribute("color", new THREE.Float32BufferAttribute(pc, 3));
  pet.deleteAttribute("uv"); pet.deleteAttribute("normal");
  const leaf = mergeGeometries([g.toNonIndexed(), pet])!;
  leaf.computeVertexNormals();
  return leaf;
}

export function palmyra(seed: number) {
  let s = seed * 97 + 3;
  const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
  const H = 13 + r() * 5;
  // trunk: dark grey, slightly swollen above the middle, ringed with old leaf scars
  const prof: THREE.Vector2[] = [];
  for (let i = 0; i <= 24; i++) {
    const t = i / 24, y = t * H;
    const rr = 0.3 + 0.06 * Math.sin(t * Math.PI * 0.9) - 0.04 * t + (i % 2 ? 0.012 : 0) + (t < 0.04 ? 0.08 * (1 - t / 0.04) : 0);
    prof.push(new THREE.Vector2(rr, y));
  }
  const trunk = new THREE.LatheGeometry(prof, 10);
  const leaves: THREE.BufferGeometry[] = [];
  const N = 26;
  for (let i = 0; i < N; i++) {
    const age = 1 - i / N; // the outer, lower leaves are older: darker, greyer, drooping
    const tone: [number, number, number] = [0.16 + 0.06 * age + r() * 0.03, 0.22 + 0.02 * age + r() * 0.03, 0.13 + 0.03 * age];
    const g = fanLeaf(1.6 + r() * 0.7, 1.25 + r() * 0.3, 0.04 + 0.08 * age + r() * 0.04, tone);
    const up = (i / N) * 1.9 - 0.65 + (r() - 0.5) * 0.25; // from drooping to upright
    g.rotateZ(up);
    g.rotateX((r() - 0.5) * 0.5);
    g.rotateY(i * 2.399 + r() * 0.3);
    g.translate(0, H, 0);
    leaves.push(g);
  }
  // a skirt of dead, brown leaves hanging under the crown
  for (let i = 0; i < 9; i++) {
    const g = fanLeaf(0.9, 1.0, 0.25, [0.36, 0.28, 0.18]);
    g.rotateZ(-1.35 - r() * 0.2);
    g.rotateY(i * 0.7 + r());
    g.translate(0, H - 0.5, 0);
    leaves.push(g);
  }
  return { trunk, crown: mergeGeometries(leaves)!, H };
}

/* ───────────── drawing ───────────── */

function Inst({ geo, mat, spots, scale = 1, plantClaim }: { geo: THREE.BufferGeometry; mat: THREE.Material; spots: Spot[]; scale?: number; plantClaim?: string }) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), Y = new THREE.Vector3(0, 1, 0);
    spots.forEach((t, i) => {
      q.setFromAxisAngle(Y, t.r);
      m.compose(new THREE.Vector3(t.x, meshHeight(t.x, t.z) - 0.15, t.z), q, new THREE.Vector3(1, 1, 1).multiplyScalar(t.s * scale));
      ref.current.setMatrixAt(i, m);
    });
    ref.current.count = spots.length;
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [spots, scale]);
  return <instancedMesh ref={ref} args={[geo, mat, Math.max(1, spots.length)]}
    userData={plantClaim ? { plantClaim, plantSpots: spots } : {}} castShadow receiveShadow />;
}

/** Grow each species once per detail level (it takes a moment), shared by every component that draws trees. */
const cache = new Map<number, ReturnType<typeof growSpecies>>();
export function species(detail: number) {
  let s = cache.get(detail);
  if (!s) { s = growSpecies(detail); cache.set(detail, s); }
  return s;
}
export const detailOf = (q: string) => (q === "low" ? 0.45 : q === "medium" ? 0.55 : 1);

/** The grown species for a quality level; suspends until the tree library has loaded. Render inside <Suspense>. */
export function useSpecies(quality: string) {
  if (!ez) use(treeLibrary);
  const detail = detailOf(quality);
  return useMemo(() => species(detail), [detail]);
}

/** One species at its spots, the spots spread over its grown individuals. */
export function Grove({ list, spots, plantClaim }: { list: Grown[]; spots: Spot[]; plantClaim?: string }) {
  useFrame(({ clock }) => { wind.uTime.value = clock.elapsedTime; });
  const parts = useMemo(() => Array.from({ length: list.length }, (_, i) => spots.filter((s) => Math.abs(Math.round(s.x * 37 + s.z * 17)) % list.length === i)), [list, spots]);
  return (
    <group dispose={null}>
      {list.map((g, i) => (
        <group key={i}>
          {g.roots && <PropRoots spots={parts[i]} anchors={g.roots} bark={g.bark}/>}
          <Inst geo={g.branches} mat={g.bark} spots={parts[i]} plantClaim={plantClaim} />
          <Inst geo={g.leaves} mat={g.leaf} spots={parts[i]} plantClaim={plantClaim} />
        </group>
      ))}
    </group>
  );
}

/** Palmyra palms at their spots (two individuals). */
export function Palms({ spots }: { spots: Spot[] }) {
  const pal = useMemo(() => [palmyra(1), palmyra(2)], []);
  const mats = useMemo(() => {
    const frond = leafMaterial(null as unknown as THREE.Texture, "#ffffff", 0);
    frond.vertexColors = true;
    frond.map = null;
    return { trunk: new THREE.MeshStandardMaterial({ color: "#5c5650", roughness: 0.95 }), frond };
  }, []);
  const parts = useMemo(() => [spots.filter((s) => Math.round(s.x + s.z) % 2 === 0), spots.filter((s) => Math.round(s.x + s.z) % 2 !== 0)], [spots]);
  return (
    <group>
      {parts.map((ps, i) => (
        <group key={i}>
          <Inst geo={pal[i].trunk} mat={mats.trunk} spots={ps} />
          <Inst geo={pal[i].crown} mat={mats.frond} spots={ps} />
        </group>
      ))}
    </group>
  );
}
