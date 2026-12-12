import { openingCells } from "../generate/well";
import { toWorld } from "../generate/placement";
import { useEffect, useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import { stateAt, type Structure } from "../generate/structures";
import { paintedSurface, grime, photo, terrainSoil } from "./textures";
import { buildPaths, pathEdge, type PathLine } from "../sim/paths";
import { bankFrame } from "../sim/shore";
import { grassFan } from "./grassGeometry";
import { monthOf } from "../sim/weather";
import { BankPlants } from "./BankPlants";
import { PONDS, nearPond, pondDist, waterStage, GROUND, groundVertex, meshHeight, distToLine, footprints, insideFootprint, pondAt, parcelAt, outsideSite } from "./terrain";
import { groundTiles } from "./groundTiles";
import { paintGroundWear, type WearRange } from "./groundWear";
import { useStore } from "../store";

/** Terrain, tanks with lotus, the avenue, and wind-blown grass around the walker. Atmosphere, not evidence. */
export function Landscape({ structures }: { structures: Structure[] }) {
  const dating = useStore((s) => s.dating);
  const year = useStore((s) => s.year);
  const lines = buildPaths(structures, year, dating);
  // buildPaths retains a single array per distinct set of building states, including the empty landscape.
  const fp = useMemo(() => footprints(structures.filter(s => {
    const state = stateAt(s, year, dating).state;
    return state === "standing" || state === "ruin";
  })), [structures, lines]);
  const av = useMemo(() => lines.find(l => l.kind === "avenue")?.pts ?? [], [lines]);
  const tankPaths = lines.filter((line) => line.kind === "tank");
  return (
    <>
      <Ground structures={structures} fp={fp} lines={lines} />
      {PONDS.map((p, i) => (
        <Pond key={i} i={i} entry={tankPaths[i]?.pts.at(-1)} occupied={tankPaths.length > 0} />
      ))}
      <Grass av={av} fp={fp} lines={lines} />
    </>
  );
}

/* ── ground: displaced plane; earth along the avenue, grassier elsewhere ── */
function Ground({ fp, lines, structures }: { structures: Structure[]; fp: ReturnType<typeof footprints>; lines: PathLine[] }) {
  const year = useStore((s) => s.year);
  const group = useRef<THREE.Group>(null!);
  const dating = useStore(s=>s.dating);
  const wells = useMemo(()=>structures.flatMap(s=>{
    if (!s.plan?.well) return [];
    const at = toWorld(s,s.plan.well.x,s.plan.well.z);
    return [{s,x:at.x,z:at.y}];
  }),[structures]);
  const { tiles, mat, wear } = useMemo(() => {
    const N = GROUND.n, S = N * GROUND.cell;
    const g = new THREE.PlaneGeometry(S, S, N, N).rotateX(-Math.PI / 2).translate(GROUND.x0 + S / 2, 0, GROUND.z0 + S / 2);
    const p = g.attributes.position;
    const col = new Float32Array(p.count * 3), mud = new Float32Array(p.count);
    const wear = new THREE.BufferAttribute(new Float32Array(p.count), 1).setUsage(THREE.DynamicDrawUsage);
    const c = new THREE.Color();
    // February (rabi season) field colours: young wheat/barley, flowering mustard, fallow and stubble (analogy, atmosphere)
    const CROPS = [new THREE.Color(0.8, 1.08, 0.62), new THREE.Color(0.72, 1.0, 0.58), new THREE.Color(1.5, 1.32, 0.42), new THREE.Color(1.25, 1.05, 0.78), new THREE.Color(1.12, 0.98, 0.72), new THREE.Color(0.9, 1.04, 0.7)];
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      p.setY(i, groundVertex(i % (N + 1), Math.floor(i / (N + 1))));
      c.setRGB(1, 1, 1);
      // fields beyond the precinct
      const out = outsideSite(x, z);
      if (out > 60) {
        const f = parcelAt(x, z);
        const crop = CROPS[Math.floor(f.r * CROPS.length)];
        const k = THREE.MathUtils.smoothstep(out, 60, 130) * (f.edge < 1.2 ? 0.35 : 1);
        c.lerp(crop, k);
      }
      // tank margins: the water has drawn back in the dry season, leaving cracked mud on the upper steps and bank
      let md = 0;
      for (const pp of PONDS) { if (!nearPond(pp,x,z,8)) continue; const d = pondDist(pp,x,z); md = Math.max(md, 1 - THREE.MathUtils.smoothstep(Math.abs(d + 1.5), 1.5, 5)); }
      mud[i] = md;
      // slight large-scale variation so the plain is not one flat colour
      const v = 0.9 + 0.2 * Math.sin(x * 0.013 + Math.sin(z * 0.011) * 2) * Math.cos(z * 0.017);
      col.set([c.r * v, c.g * v, c.b * v], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setAttribute("wear", wear);
    g.setAttribute("mud", new THREE.BufferAttribute(mud, 1));
    g.computeVertexNormals();
    const ph = photo("ground", S)!;
    const m = new THREE.MeshStandardMaterial({ map: ph.map, normalMap: ph.normal, roughnessMap: ph.rough, roughness: 1, vertexColors: true });
    const tl = new THREE.TextureLoader();
    const ld = (n: string) => { const t = tl.load(`${import.meta.env.BASE_URL}tex/${n}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
    const earthMap = terrainSoil(), mudMap = ld("dry_ground_01_diff"), g0 = grime();
    m.onBeforeCompile = (sh) => {
      sh.uniforms.grimeMap = { value: g0 }; sh.uniforms.earthMap = { value: earthMap }; sh.uniforms.mudMap = { value: mudMap };
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nattribute float wear;\nattribute float mud;\nvarying float vWear;\nvarying float vMud;\nvarying vec2 vGW;")
        .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWear = wear; vMud = mud; vGW = position.xz;");
      sh.fragmentShader = sh.fragmentShader
        .replace("#include <common>", `#include <common>
          uniform sampler2D grimeMap, earthMap, mudMap; varying float vWear; varying float vMud; varying vec2 vGW;
          float gh(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
          float gn(vec2 p) { vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3.0 - 2.0 * f);
            return mix(mix(gh(i), gh(i + vec2(1, 0)), u.x), mix(gh(i + vec2(0, 1)), gh(i + vec2(1, 1)), u.x), u.y); }`)
        .replace("#include <map_fragment>", `#include <map_fragment>
          #ifdef USE_MAP
          diffuseColor.rgb *= texture2D(grimeMap, vMapUv * 0.0333).rgb;
          float wn = gn(vGW * 0.35) * 0.65 + gn(vGW * 1.7) * 0.35;
          // February is the dry season: the grass yellows in drifts, and thin turf shows earth through it
          float dn = gn(vGW * 0.025) * 0.55 + gn(vGW * 0.09) * 0.3 + gn(vGW * 0.4) * 0.15;
          diffuseColor.rgb *= mix(vec3(0.92, 1.0, 0.9), vec3(1.32, 1.14, 0.7), smoothstep(0.42, 0.72, dn));
          float bare = smoothstep(0.7, 0.86, gn(vGW * 0.045 + 17.0) * 0.7 + gn(vGW * 0.5) * 0.3);
          float wm = max(smoothstep(0.35, 0.75, vWear + (wn - 0.5) * 0.6), bare * 0.8);
          vec3 earth = texture2D(earthMap, vGW / 2.2).rgb * vec3(1.5, 1.36, 1.16);
          diffuseColor.rgb = mix(diffuseColor.rgb, earth, wm);
          float mm = smoothstep(0.3, 0.7, vMud + (wn - 0.5) * 0.5);
          diffuseColor.rgb = mix(diffuseColor.rgb, texture2D(mudMap, vGW / 3.0).rgb * vec3(1.05, 1.0, 0.92), mm);
          #endif`);
    };
    m.customProgramCacheKey = () => "ground-wear";
    return { tiles: groundTiles(g, openingCells(wells,GROUND)), mat: m, wear };
  }, [wells]);
  useLayoutEffect(()=>{
    const active = openingCells(wells.filter(({s})=>{
      const phase=stateAt(s,year,dating).state;
      return phase==="standing" || phase==="ruin";
    }),GROUND);
    for (const tile of tiles) tile.excavate(active);
  },[year,dating,tiles,wells]);
  const former = useRef<WearRange | undefined>(undefined);
  useLayoutEffect(() => {
    const next = paintGroundWear(wear.array as Float32Array, GROUND, fp, lines, former.current);
    const start = Math.min(next?.start ?? Infinity, former.current?.start ?? Infinity);
    const end = Math.max(next?.end ?? 0, former.current?.end ?? 0);
    if (start < end) {
      wear.addUpdateRange(start, end-start);
      wear.needsUpdate = true;
    }
    former.current = next;
  }, [wear, fp, lines]);
  const base = photo("ground", GROUND.n * GROUND.cell)!.tint;
  mat.color.copy(base).multiply(new THREE.Color(year >= 1235 && year < 1900 ? "#d6e0b8" : "#ffffff"));
  useFrame(({ camera }) => {
    for (let i = 0; i < tiles.length; i++) {
      const tile = tiles[i], mesh = group.current.children[i] as THREE.Mesh;
      mesh.geometry = camera.position.distanceToSquared(tile.centre) < 650 ** 2 ? tile.fine : tile.distant;
    }
  });
  useEffect(() => () => {
    for (const tile of tiles) { tile.fine.dispose(); tile.distant.dispose(); }
  }, [tiles]);
  return <group ref={group}>{tiles.map((tile, i) => <mesh key={i} geometry={tile.fine} material={mat} receiveShadow />)}</group>;
}

/* ── water: tileable ripple normal map, drifting in two directions, reflecting the sky ── */
function rippleNormals(size = 512) {
  // height field = sum of a few tileable sine waves + value noise, converted to a normal map
  const h = new Float32Array(size * size);
  const waves = Array.from({ length: 9 }, (_, i) => ({ kx: Math.round(Math.cos(i * 1.7) * (3 + i)), ky: Math.round(Math.sin(i * 2.3) * (3 + i)), a: 1 / (1 + i * 0.6), p: i * 1.3 }));
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      let v = 0;
      for (const w of waves) v += w.a * Math.sin((2 * Math.PI * (w.kx * x + w.ky * y)) / size + w.p);
      h[y * size + x] = v;
    }
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!, img = ctx.createImageData(size, size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const dx = h[y * size + ((x + 1) % size)] - h[y * size + ((x - 1 + size) % size)];
      const dy = h[((y + 1) % size) * size + x] - h[((y - 1 + size) % size) * size + x];
      const n = new THREE.Vector3(-dx * 0.6, -dy * 0.6, 1).normalize();
      const k = (y * size + x) * 4;
      img.data[k] = (n.x * 0.5 + 0.5) * 255; img.data[k + 1] = (n.y * 0.5 + 0.5) * 255; img.data[k + 2] = (n.z * 0.5 + 0.5) * 255; img.data[k + 3] = 255;
    }
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  return t;
}
let waterMat: THREE.MeshPhysicalMaterial | null = null;
function useWater() {
  const kind=useStore(s=>s.weather), day=useStore(s=>s.dayOfYear);
  if (!waterMat) {
    const nm = rippleNormals();
    nm.repeat.set(10, 10);
    waterMat = new THREE.MeshPhysicalMaterial({
      color: "#24423a", roughness: 0.04, metalness: 0, transmission: 0, transparent: true, opacity: 0.9,
      normalMap: nm, normalScale: new THREE.Vector2(0.35, 0.35), clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.6,
    });
  }
  useFrame(({clock}) => {
    const nm = waterMat!.normalMap!;
    const rain = kind==="rain" || kind==="storm" ? 1 : kind==="auto" && day>155 && day<266 ? .4 : 0;
    waterMat!.roughness = .14 + rain*.15;
    waterMat!.normalScale.setScalar(.24 + rain*.32);
    nm.offset.x = clock.elapsedTime * (.008+.012*rain);
    nm.offset.y = clock.elapsedTime * 0.007;
  });
  return waterMat;
}

/* ── a tank: water, brick ghat edging, blue lotus ── */
function Pond({ i, entry, occupied }: { i: number; entry?: [number, number]; occupied: boolean }) {
  const p = PONDS[i];
  const level=useStore(s=>waterStage(s.dayOfYear));
  const bank = useMemo(() => entry ? bankFrame(p, new THREE.Vector2(...entry)) : undefined, [p, entry]);
  const sheet = useMemo(() => {
    if (!p.outline) return new THREE.PlaneGeometry(p.w-1,p.d-1);
    const geometry=new THREE.ShapeGeometry(new THREE.Shape(p.outline.map(([x,z])=>new THREE.Vector2(x-p.x,p.z-z))));
    const uv=geometry.attributes.uv;
    for(let j=0;j<uv.count;j++) uv.setXY(j,uv.getX(j)/80,uv.getY(j)/80);
    return geometry;
  },[p]);
  const water = useWater();
  const lotus = useRef<THREE.InstancedMesh>(null!);
  const pads = useMemo(() => {
    const out: [number, number, number][] = [];
    let s = 1234 + i * 99;
    const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let k = 0; k < 220; k++) {
      // clumps near the edges
      const edge = r() < 0.7;
      const u = (r() - 0.5) * (p.w - 8), v = (r() - 0.5) * (p.d - 8);
      const x = edge ? Math.sign(u) * (p.w / 2 - 4 - r() * 10) : u, z = edge ? v : (r() - 0.5) * (p.d - 8);
      const wx = p.x + x, wz = p.z + z, scale = 0.4 + r() * 0.5;
      if (pondDist(p,wx,wz)>-1 || meshHeight(wx, wz) > level - 0.10 || (bank && Math.hypot(wx-bank.lip.x, wz-bank.lip.y) < 10)) continue;
      out.push([wx, wz, scale]);
    }
    return out;
  }, [i, p, bank,level]);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    pads.forEach(([x, z, s], k) => {
      m.makeRotationY(k * 2.4).scale(new THREE.Vector3(s, 1, s)).setPosition(x, level + 0.02, z);
      lotus.current.setMatrixAt(k, m);
    });
    lotus.current.instanceMatrix.needsUpdate = true;
  }, [pads,level]);
  const ghat = useMemo(() => {
    const t = paintedSurface("brick");
    const [map, bump] = [t.map, t.bump].map((x) => { const c = x.clone(); c.repeat.set(0.6, 0.6); c.needsUpdate = true; return c; });
    return new THREE.MeshStandardMaterial({ color:"#9f8d77", map, bumpMap: bump, bumpScale: 0.5, roughness: 0.91 });
  }, []);
  const landing = useMemo(() => {
    if(!bank || i!==0) return null;
    // A short worn masonry apron. Every vertex follows the rendered ground
    // triangles, leaving the natural margins and the wading lane open.
    const geo=new THREE.PlaneGeometry(3.2,2.8,12,12).rotateX(-Math.PI/2);
    const pos=geo.attributes.position, uv=geo.attributes.uv;
    for(let k=0;k<pos.count;k++){
      const along=pos.getX(k), inward=pos.getZ(k)-1.2;
      const x=bank.lip.x+along*bank.tangent.x+inward*bank.normal.x;
      const z=bank.lip.y+along*bank.tangent.y+inward*bank.normal.y;
      pos.setXYZ(k,x,meshHeight(x,z)+.013,z);
      uv.setXY(k,along*.9,inward*.9);
    }
    geo.computeVertexNormals();
    return geo;
  },[bank,i]);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[p.x, level, p.z]} material={water} geometry={sheet} />
      {occupied && landing && <mesh geometry={landing} material={ghat} receiveShadow/>}
      <instancedMesh ref={lotus} args={[PAD, undefined, pads.length]} receiveShadow>
        <meshStandardMaterial color="#3e6b2e" roughness={0.6} side={THREE.DoubleSide} />
      </instancedMesh>
      <Blooms pads={pads} level={level} />
      {bank && <BankPlants pond={p} entry={bank.lip}/>}
    </group>
  );
}

// A floating leaf with a radial cleft and lightly lifted rim.
const PAD = new THREE.ShapeGeometry((() => {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  for (let i = 0; i <= 25; i++) {
    const a = 0.17 + (Math.PI * 2 - 0.34) * i / 25;
    const r = 0.55 + 0.03 * Math.sin(a * 5 + 0.4);
    shape.lineTo(Math.cos(a) * r, Math.sin(a) * r * 0.86);
  }
  shape.closePath();
  return shape;
})()).rotateX(-Math.PI / 2);

/** Two open whorls of pointed petals around the centre. Geometry and colour are interpretive. */
function flower() {
  const positions: number[] = [], colours: number[] = [], indices: number[] = [];
  const tint = new THREE.Color();
  for (let layer = 0; layer < 2; layer++) {
    for (let i = 0; i < 9; i++) {
      const a = (i + layer / 2) * Math.PI * 2 / 9;
      const k = positions.length / 3;
      const radius = layer ? 0.14 : 0.23;
      for (const [radial, transverse, y, hex] of [
        [0.023, 0, 0.008, 0xceaa58], [radius * 0.55, -0.044, 0.035, 0x8a96d0],
        [radius * 0.51, 0, 0.06, 0xb9b6dd], [radius * 0.55, 0.044, 0.035, 0x8a96d0],
        [radius, 0, layer ? 0.14 : 0.09, 0x777fc0],
      ]) {
        positions.push(Math.cos(a) * radial - Math.sin(a) * transverse, y, Math.sin(a) * radial + Math.cos(a) * transverse);
        tint.setHex(hex); colours.push(tint.r,tint.g,tint.b);
      }
      indices.push(k,k+1,k+2,k,k+2,k+3,k+1,k+4,k+2,k+2,k+4,k+3);
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute("position", new THREE.Float32BufferAttribute(positions, 3));
  geo.setAttribute("color", new THREE.Float32BufferAttribute(colours, 3));
  geo.setIndex(indices);
  geo.computeVertexNormals();
  return geo;
}

const FLOWER = flower();
function Blooms({ pads,level }: { pads: [number, number, number][]; level:number }) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const some = useMemo(() => pads.filter((_, k) => k % 5 === 0), [pads]);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    some.forEach(([x, z, size], k) => {
      m.makeScale(0.6+size, 0.6+size, 0.6+size).setPosition(x+0.09, level+0.035, z);
      ref.current.setMatrixAt(k, m);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  }, [some,level]);
  return <instancedMesh ref={ref} args={[FLOWER, undefined, some.length]}>
    <meshStandardMaterial vertexColors roughness={0.69} side={THREE.DoubleSide}/>
  </instancedMesh>;
}

/* ── grass: instanced blades in a patch that follows the walker, swaying in the wind ── */
const PATCH = 70; // metres across
// A fan of leaves shares one transform and one terrain/path lookup.
const CELL = 2, PER_CELL = 14, COUNT = (PATCH / CELL) ** 2 * PER_CELL;

function Grass({ av, fp, lines }: { av: [number, number][]; fp: ReturnType<typeof footprints>; lines: PathLine[] }) {
  const camera = useThree((s) => s.camera);
  const mode = useStore((s) => s.mode);
  const wetSeason = useStore(s => { const month = monthOf(s.dayOfYear); return month >= 5 && month <= 8; });
  const ref = useRef<THREE.InstancedMesh>(null!);
  const centre = useRef(new THREE.Vector2(1e9, 1e9));
  const { geo, mat, uniforms } = useMemo(() => {
    const uniforms = { uTime: { value: 0 } };
    const m = new THREE.MeshStandardMaterial({ roughness: 0.96, vertexColors: true, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uniforms.uTime;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
           vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
           float bend = position.y * position.y * instanceMatrix[1].y;
           float gust = sin(uTime * 1.7 + wp.x * 0.21 + wp.z * 0.13) + 0.5 * sin(uTime * 3.1 + wp.x * 0.7);
           transformed.x += bend * 0.18 * gust;
           transformed.z += bend * 0.08 * gust;`,
        );
    };
    return { geo: grassFan(8, 23, 0.22), mat: m, uniforms };
  }, []);

  const fpWide = useMemo(() => fp.map((f) => ({ ...f, margin: 14 })), [fp]);
  useLayoutEffect(() => { centre.current.set(1e9, 1e9); }, [fp, lines, wetSeason]);
  const rebuild = (cx: number, cz: number) => {
    const im = ref.current;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    let n = 0;
    // Each two-metre cell owns its random sequence. Recentering the patch
    // leaves clumps in overlapping cells exactly where the visitor saw them.
    let s = 0;
    const r = () => ((s = (Math.imul(s, 1664525) + 1013904223) >>> 0) / 4294967296);
    for (let k = 0; k < COUNT; k++) {
      const cellIndex = Math.floor(k / PER_CELL);
      const x0 = cx - PATCH / 2 + CELL * (cellIndex % (PATCH / CELL));
      const z0 = cz - PATCH / 2 + CELL * Math.floor(cellIndex / (PATCH / CELL));
      if (k % PER_CELL === 0) s = Math.imul(x0, 73856093) ^ Math.imul(z0, 19349663);
      const x = x0 + CELL * r(), z = z0 + CELL * r();
      // world-stable thinning so blades don't swim as the patch moves
      const cell = Math.sin(Math.floor(x * 2) * 12.9898 + Math.floor(z * 2) * 78.233) * 43758.5;
      const keep = cell - Math.floor(cell);
      if (pondAt(x, z) || insideFootprint(fp, x, z)) continue;
      const dAv = distToLine(av, x, z);
      if (dAv < 5 && keep > 0.01) continue; // worn avenue: bare earth
      if (dAv < 9 && keep > 0.35) continue;
      const pe = pathEdge(lines, x, z);
      if (pe < -0.3 && keep > 0.04) continue; // on a path: bare, a stray blade here and there
      if (pe < 0.8 && keep > 0.5) continue; // its edge: thinned
      // trodden short between the avenue and the building fronts, longer out in the fields
      const nearBuilding = insideFootprint(fpWide, x, z);
      const h = (0.20 + r() * r() * 0.53) * (dAv < 22 || nearBuilding ? 0.38 : 1);
      e.set(0, r() * Math.PI * 2, 0);
      const width = (0.6 + r() * 0.55) * (pe < 0.8 ? 0.65 : 1);
      m.compose(new THREE.Vector3(x, meshHeight(x, z) - 0.008, z), q.setFromEuler(e), new THREE.Vector3(width, h, width));
      im.setMatrixAt(n, m);
      // Dry-season straw varies in drifts with some living blades below it.
      const patch = 0.5 + 0.5 * Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2.0) * Math.cos(z * 0.09);
      const dry = (wetSeason ? 0.30 : 1) * Math.min(1, 0.12 + r() * 0.4 + patch * 0.72);
      c.setRGB(0.11 + 0.55 * dry, 0.24 + 0.24 * dry, 0.065 + 0.15 * dry);
      im.setColorAt(n, c);
      n++;
    }
    im.count = n;
    im.instanceMatrix.needsUpdate = true;
    if (im.instanceColor) im.instanceColor.needsUpdate = true;
    im.computeBoundingSphere();
  };

  useFrame((_, dt) => {
    uniforms.uTime.value += dt;
    const x = camera.position.x, z = camera.position.z;
    if (Math.hypot(x - centre.current.x, z - centre.current.y) > PATCH * 0.2) {
      centre.current.set(Math.round(x / 4) * 4, Math.round(z / 4) * 4);
      rebuild(centre.current.x, centre.current.y);
    }
  });
  return (
    <instancedMesh ref={ref} args={[geo, mat, COUNT]} visible={mode !== "plan"} receiveShadow frustumCulled={false} />
  );
}
