import { marginPoint } from "./mapOutlines";
import { pondRing } from "./terrain";
import { useLayoutEffect, useMemo, useRef, useState } from "react";
import { useFrame } from "@react-three/fiber";
import * as THREE from "three";
import { mergeGeometries } from "three/examples/jsm/utils/BufferGeometryUtils.js";
import { stateAt, type Structure } from "../generate/structures";
import { meshHeight, pondAt, distToLine, PONDS, footprints, insideFootprint } from "./terrain";
import { buildPaths, pathEdge, toWorld } from "../sim/paths";
import { useStore } from "../store";
import { mangoGroveClaim } from "../sim/plants";
import { useVisit } from "../sim/visit";
import { useSpecies, Grove, Palms, bambooLeaves, leafMaterial } from "./Trees";

/**
 * Scattered trees around (not inside) the precinct. Purely atmospheric — not evidence:
 * species mix is a generic Bihar plains guess (mango/peepal-like broad crowns, a few palms).
 */

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** Mango-like tree: short thick trunk, broad dense dome of a crown reaching low (Amra groves are attested). */
/** A tapered limb from a to b (for trunks and branches that show under the canopy). */
function limb(a: THREE.Vector3, b: THREE.Vector3, r0: number, r1: number) {
  const d = b.clone().sub(a), L = d.length();
  const g = new THREE.CylinderGeometry(r1, r0, L, 7).translate(0, L / 2, 0);
  g.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize()));
  return g.translate(a.x, a.y, a.z).toNonIndexed();
}
/** Trunk with flared base, forking into 4–5 limbs that reach up into the crown; banyans add aerial prop-roots. */
function trunkGeo(seed: number, banyan = false) {
  const r = rng(seed * 31 + 7);
  const parts = [limb(new THREE.Vector3(0, -0.2, 0), new THREE.Vector3(0, 3.0, 0), banyan ? 1.0 : 0.62, banyan ? 0.7 : 0.42)];
  const n = banyan ? 6 : 4 + Math.floor(r() * 2);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + r() * 0.5, d = (banyan ? 6 : 2.6) + r() * 1.4;
    const tip = new THREE.Vector3(Math.cos(a) * d, (banyan ? 5.2 : 5.6) + r() * 1.2, Math.sin(a) * d);
    parts.push(limb(new THREE.Vector3(0, 2.8, 0), tip, banyan ? 0.42 : 0.3, 0.12));
    if (banyan) {
      // prop roots dropping from the spreading limbs to the ground
      for (const t of [0.55, 0.85]) {
        const p = new THREE.Vector3(0, 2.8, 0).lerp(tip, t);
        parts.push(limb(new THREE.Vector3(p.x, -0.2, p.z), p, 0.14, 0.08));
      }
    }
  }
  return mergeGeometries(parts)!;
}

function broadleaf(seed: number) {
  const r = rng(seed);
  const trunk = trunkGeo(seed, seed === 3);
  const blobs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 16; i++) {
    const a = r() * Math.PI * 2, d = Math.sqrt(r()) * 4.2;
    const g = new THREE.IcosahedronGeometry(1.8 + r() * 1.4, 0);
    // dome: lower and wider at the rim, higher in the middle
    g.scale(1, 0.8, 1).translate(Math.cos(a) * d, 4.2 + (4.2 - d) * 0.7 + r() * 0.8, Math.sin(a) * d);
    blobs.push(g);
  }
  const crown = mergeGeometries(blobs.map((b) => (b.index ? b.toNonIndexed() : b)))!;
  // jitter vertices so the crown is not a set of perfect polyhedra
  const p = crown.attributes.position;
  for (let i = 0; i < p.count; i++) p.setXYZ(i, p.getX(i) + (r() - 0.5) * 0.5, p.getY(i) + (r() - 0.5) * 0.5, p.getZ(i) + (r() - 0.5) * 0.5);
  crown.computeVertexNormals();
  shadeCrown(crown, 3, 10);
  return { trunk, crown };
}

/** Baked shading: darker inside and underneath the crown, lighter at the outer top (cheap ambient occlusion). */
function shadeCrown(g: THREE.BufferGeometry, y0: number, y1: number) {
  const p = g.attributes.position, col = new Float32Array(p.count * 3);
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), z = p.getZ(i);
    const up = THREE.MathUtils.smoothstep(y, y0, y1), out = Math.min(1, Math.hypot(x, z) / 5);
    const k = 0.35 + 0.45 * up + 0.3 * out + 0.06 * Math.sin(x * 17 + y * 13 + z * 5);
    col.set([k, k * (1.05 + Math.sin(x + z) * 0.03), k], i * 3);
  }
  g.setAttribute("color", new THREE.BufferAttribute(col, 3));
}

/** Small shrub (understorey, field margins). */
function shrub(seed: number) {
  const r = rng(seed);
  const blobs: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) {
    const g = new THREE.IcosahedronGeometry(0.6 + r() * 0.5, 0);
    g.translate((r() - 0.5) * 1.4, 0.5 + r() * 0.4, (r() - 0.5) * 1.4);
    blobs.push(g);
  }
  const g = mergeGeometries(blobs)!;
  g.computeVertexNormals();
  shadeCrown(g, 0, 1.4);
  return g;
}

function palm() {
  // palmyra: a straight trunk, slightly swollen, to the crown at ~10.5 m (the leaves themselves are splats near by)
  const trunk = new THREE.LatheGeometry([[0, 0], [0.34, 0], [0.3, 0.6], [0.24, 4], [0.27, 7.5], [0.22, 10.6], [0, 10.7]].map(([r, y]) => new THREE.Vector2(r, y)), 8);
  const fronds: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 12; i++) {
    const g = new THREE.CircleGeometry(1.2, 8, -Math.PI / 2, Math.PI).rotateY(Math.PI / 2).rotateZ(-0.5).translate(1.6, 10.6, 0).rotateY((i / 12) * Math.PI * 2);
    fronds.push(g.index ? g.toNonIndexed() : g);
  }
  return { trunk, crown: mergeGeometries(fronds)! };
}

/** A clump of bamboo: 30–40 culms leaning out from a common root, nodes every ~0.4 m (leaves are splats). */
export function bambooClump(seed: number) {
  const r = rng(seed);
  const culms: THREE.BufferGeometry[] = [];
  const tips: { a: THREE.Vector3; b: THREE.Vector3 }[] = [];
  for (let i = 0; i < 34; i++) {
    const a = r() * 6.28, base = new THREE.Vector3(Math.cos(a) * r() * 1.2, 0, Math.sin(a) * r() * 1.2);
    const lean = 0.08 + r() * 0.3, H = 8 + r() * 5;
    const tip = base.clone().add(new THREE.Vector3(Math.cos(a) * lean * H, H, Math.sin(a) * lean * H));
    culms.push(limb(base, tip, 0.05, 0.025));
    tips.push({ a: base, b: tip });
  }
  return { geo: mergeGeometries(culms)!, tips };
}

interface Spot { x: number; z: number; s: number; r: number; kind?: number; wetGrove?: boolean }

/**
 * Where trees stand: mango orchards planted in rows (Huili: "at intervals the Amra groves spread over all, their
 * shade"), lines of palmyra palms on the tank embankments (as on every old tank in Bihar), big banyans and peepals
 * by the tanks and the tracks, and lone trees scattered over the plain. Kinds: 0 mango, 1 peepal, 2 banyan, 3 palm.
 */
function scatter(structures: Structure[], lines: ReturnType<typeof buildPaths>, n: number, seed: number): Spot[] {
  const r = rng(seed);
  const av = lines.find(p => p.kind === "avenue")?.pts ?? [];
  const keep = footprints(structures, 6.5);
  const ok = (x: number, z: number) =>
    !insideFootprint(keep, x, z) && !pondAt(x, z) && !pondAt(x + 6, z) && !pondAt(x - 6, z) && !pondAt(x, z + 6) && !pondAt(x, z - 6) &&
    distToLine(av, x, z) >= 14 && pathEdge(lines, x, z) > 3.5;
  const out: Spot[] = [];
  // Interpreted shade at the outer limits of the shrine precinct. The surveyed
  // masonry, tank banks and processional approach retain their normal clearances.
  const shrine = structures.find(s => s.id === "place:temple-3");
  if (shrine) {
    const stands = [[-22,-16,0,1.03],[-30,-34,1,.84],[-36,-11,0,.73],
      [25,-23,1,1.08],[35,-32,0,.92],[29,-5,0,.81],[38,12,1,1.02]];
    stands.forEach(([lx,lz,kind,size],i) => {
      const p = toWorld(shrine,lx,lz);
      if (ok(p.x,p.y)) out.push({ x:p.x, z:p.y, kind, s:size, r:i*2.4 });
    });
  }
  // A few shade trees on the outer shoulders of the bathing path. Their locations are interpretive.
  const trail = lines.find((line) => line.kind === "tank");
  let nextShade = 16, travelled = 0, side = 1;
  for (let i = 1; trail && i < trail.pts.length; i++) {
    const [ax, az] = trail.pts[i - 1], [bx, bz] = trail.pts[i];
    const dx = bx - ax, dz = bz - az, length = Math.hypot(dx, dz);
    while (length && nextShade < travelled + length) {
      const t = (nextShade - travelled) / length;
      const x = ax + dx * t - dz / length * side * 7;
      const z = az + dz * t + dx / length * side * 7;
      if (ok(x, z)) out.push({ x, z, s: 0.86, r: nextShade, kind: 0 });
      side *= -1;
      nextShade += 23;
    }
    travelled += length;
  }
  if (trail) {
    const points=trail.pts.slice().reverse();
    const [x,z]=points[0],dx=points[1][0]-x,dz=points[1][1]-z;
    const length=Math.hypot(dx,dz);
    // Alternate open views of the towers with deeper pockets of shade.
    for(const [along,across,scale] of [[7,5.8,.95],[13,-6.4,.85],[18,6,1.04],[24,-7.6,1.15],
      [30,10,1.10],[35,-6,.83],[12,13,.82],[21,15,.91],[16,-14,.94],[10,-12,.86],[32,-16,1.23]]) {
      const u=x+(dx*along-dz*across)/length,v=z+(dz*along+dx*across)/length;
      if(!pondAt(u,v) && !insideFootprint(keep,u,v) && pathEdge(lines,u,v)>3.2 &&
          !out.some(tree=>Math.hypot(tree.x-u,tree.z-v)<4)) out.push({x:u,z:v,s:scale,r:along,kind:0});
    }
  }
  // orchards
  for (let g = 0; g < 16; g++) {
    const a = r() * Math.PI * 2, d = 150 + Math.pow(r(), 0.8) * 650;
    const cx = 20 + Math.cos(a) * d * 0.8, cz = -250 + Math.sin(a) * d;
    const rows = 4 + Math.floor(r() * 5), cols = 5 + Math.floor(r() * 6), sp = 9 + r() * 3, rot = (r() - 0.5) * 0.4;
    const c = Math.cos(rot), sn = Math.sin(rot);
    for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
      if (r() < 0.08) continue; // a tree lost here and there
      const u = (i - rows / 2) * sp + (r() - 0.5) * 1.6, v = (j - cols / 2) * sp + (r() - 0.5) * 1.6;
      const x = cx + u * c - v * sn, z = cz + u * sn + v * c;
      if (ok(x, z)) out.push({ x, z, s: 0.75 + r() * 0.35, r: r() * Math.PI * 2, kind: 0 });
    }
  }
  // palmyras along the tank embankments; big trees at the tank corners
  for (const pd of PONDS.slice(0, 2)) {
    const ring = pondRing(pd);
    const perimeter = ring.reduce((n,[x,z],i) => n+Math.hypot(x-ring[(i+1)%ring.length][0],z-ring[(i+1)%ring.length][1]),0);
    for (let d=6;d<perimeter;d+=10+r()*12) {
      const [x,z]=marginPoint(ring,d/perimeter,8+r()*5);
      if(ok(x,z)) out.push({x,z,s:0.85+r()*0.35,r:r()*6.28,kind:r()<0.8?3:2});
    }
  }
  // Uneven stands and gaps on the shores across the water from the student landing.
  // These are interpretive habitat margins. The survey does not locate individual trees.
  const west = PONDS[0];
  const wr = rng(211);
  const place = (x: number, z: number, kind: number, size: number, gap: number) => {
    if (ok(x, z) && out.every(t => Math.hypot(t.x - x, t.z - z) > gap)) {
      out.push({ x, z, s: size, r: wr() * Math.PI * 2, kind, wetGrove: true });
    }
  };
  // Keep one opening between stands on each bank, with the fullest stand on the southwest rise.
  const stands = [
    [-west.w / 2 - 12, -38, 10, 14], [-west.w / 2 - 17, 26, 14, 17],
    [-west.w / 2 - 20, west.d / 2 + 12, 19, 14],
    [-15, west.d / 2 + 16, 14, 12], [29, west.d / 2 + 14, 13, 11],
  ];
  for (const [dx, dz, rx, rz] of stands) {
    for (let i = 0; i < 26; i++) {
      const angle = wr() * Math.PI * 2, radius = Math.sqrt(wr());
      const x = west.x + dx + Math.cos(angle) * rx * radius;
      const z = west.z + dz + Math.sin(angle) * rz * radius;
      if (i < 12) {
        place(x, z, i % 5 === 0 ? 2 : i % 3 === 0 ? 1 : 0, 0.88 + wr() * 0.66, 5.2);
      } else {
        place(x, z, i % 4 === 0 ? 1 : 0, 0.34 + wr() * 0.35, 3.1);
      }
    }
  }
  // At the final bend one shoulder tree shades the track. Its trunk clears both traffic lanes.
  if (trail && trail.pts.length >= 2) {
    const [bx, bz] = trail.pts.at(-1)!, [ax, az] = trail.pts.at(-2)!;
    const length = Math.hypot(bx - ax, bz - az);
    if (length > 0) {
      const dx = (ax - bx) / length, dz = (az - bz) / length;
      const x = bx + dx * 12 + dz * 6.8, z = bz + dz * 12 - dx * 6.8;
      const existing = out.find(t => t.kind === 0 && Math.hypot(t.x - x, t.z - z) < 6);
      if (existing) { existing.s = 1.24; existing.wetGrove = true; }
      else place(x, z, 0, 1.24, 3.4);
      place(bx + dx * 24 - dz * 8.2, bz + dz * 24 + dx * 8.2, 1, 1.08, 3.4);
    }
  }
  // lone trees over the plain
  let tries = 0;
  while (out.length < n && tries++ < n * 30) {
    const a = r() * Math.PI * 2;
    const d = 60 + Math.pow(r(), 0.7) * 900;
    const x = 20 + Math.cos(a) * d * 0.7, z = -250 + Math.sin(a) * d;
    if (!ok(x, z)) continue;
    const q = r(), kind = q < 0.4 ? 0 : q < 0.68 ? 1 : q < 0.82 ? 2 : 3;
    out.push({ x, z, s: 0.7 + r() * 0.7, r: r() * Math.PI * 2, kind });
    if (kind !== 3 && r() < 0.35)
      for (let j = 0; j < 2; j++) {
        const nx = x + (r() - 0.5) * 18, nz = z + (r() - 0.5) * 18;
        if (ok(nx, nz)) out.push({ x: nx, z: nz, s: 0.6 + r() * 0.6, r: r() * 6.3, kind: r() < 0.6 ? kind : 0 });
      }
  }
  // Interpretive planting along the two verges. Keep the central
  // approach and the openings in front of each monastery clear.
  const verge=footprints(structures,2.3);
  const shade=(x:number,z:number,kind:number,size:number)=>{
    if(insideFootprint(verge,x,z)||pondAt(x,z)||out.some(p=>Math.hypot(x-p.x,z-p.z)<5))return;
    out.push({x,z,kind,s:size,r:wrAngle(x,z),wetGrove:true});
  };
  function wrAngle(x:number,z:number){return Math.abs(2*x+3*z)%6.28;}
  structures.forEach((house,i)=>{
    if(!house.plan)return;
    const front=house.plan.hallFront;
    for (const side of [-1,1]) {
      for (const [dx,dz,k] of [[5,10,1],[12,6.2,0],[22,7,1],[12,15,0],[22,16,0],[5,16,0]]){
        const a=toWorld(house,front-dx,side*dz);
        if(pathEdge(lines,a.x,a.y)<.45)continue;
        shade(a.x,a.y,k,.76+.19*Math.cos(i+dx*dz));
      }
    }
  });
  return out;
}

function Instanced({ geo, mat, spots }: { geo: THREE.BufferGeometry; mat: THREE.Material; spots: Spot[] }) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler();
    spots.forEach((s, i) => {
      q.setFromEuler(e.set(0, s.r, 0));
      m.compose(new THREE.Vector3(s.x, meshHeight(s.x, s.z) - 0.1, s.z), q, new THREE.Vector3(s.s, s.s, s.s));
      ref.current.setMatrixAt(i, m);
    });
    ref.current.instanceMatrix.needsUpdate = true;
    ref.current.computeBoundingSphere();
  }, [spots]);
  return <instancedMesh ref={ref} args={[geo, mat, spots.length]} castShadow receiveShadow />;
}

export function Vegetation({ structures }: { structures: Structure[] }) {
  const quality = useStore((s) => s.quality);
  const dating = useStore((s) => s.dating);
  const year = useStore((s) => s.year);
  const lines = buildPaths(structures, year, dating);
  const sp = useSpecies(quality);
  // grown trees follow you: everything within R of the camera is drawn in full, the rest as light far trees
  const R = quality === "low" ? 62 : quality === "medium" ? 108 : 180;
  // A shrub occupies a fraction of a canopy's projected area. Keep dense
  // foliage along the walk and use the existing silhouettes beyond it.
  const [centre, setCentre] = useState<[number, number]>([40, -260]);
  const last = useRef<[number, number]>([40, -260]);
  const tick = useRef(0);
  useFrame(({ camera }, dt) => {
    if ((tick.current += dt) < 0.5) return;
    tick.current = 0;
    const [x, z] = last.current;
    if (Math.hypot(camera.position.x - x, camera.position.z - z) > R * 0.16) {
      last.current = [camera.position.x, camera.position.z];
      setCentre([camera.position.x, camera.position.z]);
    }
  });
  const data = useMemo(() => {
    const present = structures.filter((s) => stateAt(s, year, dating).state !== "absent");
    const all = scatter(present, lines, 1700, 5);
    const plantedClearance = footprints(present, 1.5);
    const kinds = [broadleaf(1), broadleaf(2), broadleaf(3)];
    const p = palm();
    const groups = kinds.map((_, k) => all.filter((t) => t.kind === k));
    const palms = all.filter((t) => t.kind === 3);
    // shrubs round the trees and along field margins
    const rr = rng(77);
    const shrubs = all.flatMap((t) => Array.from({ length: t.wetGrove ? 2 + Math.floor(rr() * 3) : Number(rr() < 0.6) },
      () => ({ x: t.x + (rr() - 0.5) * 12, z: t.z + (rr() - 0.5) * 12, s: 0.6 + rr() * 0.9, r: rr() * 6 })))
      .filter((q) => !pondAt(q.x, q.z) && !insideFootprint(plantedClearance, q.x, q.z) && pathEdge(lines, q.x, q.z) > 1.3);
    // bamboo clumps along the tank banks near the precinct
    const bam = bambooClump(5);
    const rb = rng(88);
    const bamboo: Spot[] = [];
    for (const pd of PONDS.slice(0, 2)) for (let k = 0; k < 14; k++) {
      const [x,z]=marginPoint(pondRing(pd),rb(),7+rb()*6);
      if (!pondAt(x, z) && !insideFootprint(plantedClearance, x, z) && pathEdge(lines, x, z) > 2.8) bamboo.push({ x, z, s: 0.8 + rb() * 0.5, r: rb() * 6.28 });
    }
    return { bam, bamboo, kinds, groups, p, palms, shrub: shrub(9), shrubs };
  }, [structures, lines]);
  useLayoutEffect(() => {
    // Choose an actual generated instance near the campus entrance for the keyboard visit.
    const mango = data.groups[0].reduce<Spot | undefined>((nearest, tree) =>
      !nearest || Math.hypot(tree.x + 8, tree.z + 41.5) < Math.hypot(nearest.x + 8, nearest.z + 41.5) ? tree : nearest, undefined);
    useVisit.setState({ groveAnchor: mango ? { x: mango.x, z: mango.z } : null });
    return () => { useVisit.setState({ groveAnchor: null }); };
  }, [data]);
  const split = useMemo(() => {
    const distance = (t: Spot) => Math.hypot(t.x - centre[0], t.z - centre[1]);
    const near = (t: Spot) => distance(t) < R;
    const understory = (t: Spot) => distance(t) < R * .56;
    return {
      nearG: data.groups.map((g) => g.filter(near)), farG: data.groups.map((g) => g.filter((t) => !near(t))),
      nearPalms: data.palms.filter(near), farPalms: data.palms.filter((t) => !near(t)),
      nearShrubs: data.shrubs.filter(understory), farShrubs: data.shrubs.filter((t) => !understory(t)),
    };
  }, [data, centre, R]);
  const bamLeaf = useMemo(() => ({ geo: bambooLeaves(data.bam.tips, 3), mat: leafMaterial(sp.mango[0].leaf instanceof THREE.MeshStandardMaterial ? sp.mango[0].leaf.map! : (null as unknown as THREE.Texture), "#7fa04a") }), [data.bam, sp]);
  const mats = useMemo(
    () => ({
      bark: new THREE.MeshStandardMaterial({ color: "#4a3a2c", roughness: 1 }),
      leaf: [
        new THREE.MeshStandardMaterial({ color: "#3d5e2a", roughness: 0.9, vertexColors: true }),
        new THREE.MeshStandardMaterial({ color: "#4a6c2e", roughness: 0.9, vertexColors: true }),
        new THREE.MeshStandardMaterial({ color: "#33522a", roughness: 0.9, vertexColors: true }),
      ],
      culm: new THREE.MeshStandardMaterial({ color: "#7d8a3e", roughness: 0.6 }),
      shadowOnly: new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false }),
      frond: new THREE.MeshStandardMaterial({ color: "#5a7034", roughness: 0.85, flatShading: true, side: THREE.DoubleSide }),
    }),
    [],
  );
  return (
    <>
      {/* far off: light polygon trees; near the precinct: grown trees with bark and leaves */}
      {data.kinds.map((k, i) => (
        <group key={i}>
          <Instanced geo={k.trunk} mat={mats.bark} spots={split.farG[i]} />
          <Instanced geo={k.crown} mat={mats.leaf[i]} spots={split.farG[i]} />
        </group>
      ))}
      <Grove list={sp.mango} spots={split.nearG[0]} plantClaim={mangoGroveClaim} />
      <Grove list={sp.peepal} spots={split.nearG[1]} />
      <Grove list={sp.banyan} spots={split.nearG[2]} />
      <Palms spots={split.nearPalms} />
      <Grove list={sp.bush} spots={split.nearShrubs} />
      <Instanced geo={data.bam.geo} mat={mats.culm} spots={data.bamboo} />
      <Instanced geo={bamLeaf.geo} mat={bamLeaf.mat} spots={data.bamboo} />
      <Instanced geo={data.p.trunk} mat={mats.bark} spots={split.farPalms} />
      <Instanced geo={data.p.crown} mat={mats.frond} spots={split.farPalms} />
      <Instanced geo={data.shrub} mat={mats.leaf[1]} spots={split.farShrubs} />
    </>
  );
}
