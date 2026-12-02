import { useLayoutEffect, useMemo, useRef } from "react";
import * as THREE from "three";
import { useFrame, useThree } from "@react-three/fiber";
import type { Structure } from "../generate/structures";
import { surfaces, grime, photo } from "./textures";
import { buildPaths, pathEdge, type PathLine } from "../sim/paths";
import { PONDS, WATER_Y, terrain, avenue, distToLine, footprints, insideFootprint, pondAt, parcelAt, padDist, outsideSite } from "./terrain";
import { useStore } from "../store";

/** Terrain, tanks with lotus, the avenue, and wind-blown grass around the walker. Atmosphere, not evidence. */
export function Landscape({ structures }: { structures: Structure[] }) {
  const av = useMemo(() => avenue(structures), [structures]);
  const fp = useMemo(() => footprints(structures), [structures]);
  // worn ground follows the long-lived ways (avenue, tank and village tracks); grass keeps off this year's paths too
  const tracks = useMemo(() => buildPaths(structures, 700).filter((l) => l.kind !== "spur" && l.kind !== "walk"), [structures]);
  const year = useStore((s) => s.year);
  const y5 = Math.round(year / 5);
  const lines = useMemo(() => buildPaths(structures, y5 * 5), [structures, y5]);
  return (
    <>
      <Ground av={av} tracks={tracks} />
      {PONDS.map((p, i) => (
        <Pond key={i} i={i} />
      ))}
      <Grass av={av} fp={fp} lines={lines} />
    </>
  );
}

/* ── ground: displaced plane; earth along the avenue, grassier elsewhere ── */
function Ground({ av, tracks }: { av: [number, number][]; tracks: PathLine[] }) {
  const year = useStore((s) => s.year);
  const { geo, mat } = useMemo(() => {
    const S = 2400, N = 600;
    const g = new THREE.PlaneGeometry(S, S, N, N).rotateX(-Math.PI / 2).translate(40, 0, -260);
    const p = g.attributes.position;
    const col = new Float32Array(p.count * 3), wear = new Float32Array(p.count), mud = new Float32Array(p.count);
    const c = new THREE.Color();
    // February (rabi season) field colours: young wheat/barley, flowering mustard, fallow and stubble (analogy, atmosphere)
    const CROPS = [new THREE.Color(0.8, 1.08, 0.62), new THREE.Color(0.72, 1.0, 0.58), new THREE.Color(1.5, 1.32, 0.42), new THREE.Color(1.25, 1.05, 0.78), new THREE.Color(1.12, 0.98, 0.72), new THREE.Color(0.9, 1.04, 0.7)];
    const EARTH = new THREE.Color(1.28, 1.05, 0.8);
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i), z = p.getZ(i);
      p.setY(i, terrain(x, z));
      c.setRGB(1, 1, 1);
      // fields beyond the precinct
      const out = outsideSite(x, z);
      if (out > 60) {
        const f = parcelAt(x, z);
        const crop = CROPS[Math.floor(f.r * CROPS.length)];
        const k = THREE.MathUtils.smoothstep(out, 60, 130) * (f.edge < 1.2 ? 0.35 : 1);
        c.lerp(crop, k);
      }
      // beaten earth along the avenue, the tracks and round the buildings, where people walk: the grass is worn
      // through to the soil (blended to a photo-scanned earth texture in the shader)
      const dAv = distToLine(av, x, z);
      const pd = padDist(x, z);
      const pe = pathEdge(tracks, x, z);
      const w = Math.max(1 - THREE.MathUtils.smoothstep(dAv, 3, 11), 0.85 * (1 - THREE.MathUtils.smoothstep(pd, 0.5, 6)), 0.7 * (1 - THREE.MathUtils.smoothstep(pe, -1, 3)));
      wear[i] = w;
      c.lerp(EARTH, w * 0.25);
      // tank margins: the water has drawn back in the dry season, leaving cracked mud on the upper steps and bank
      let md = 0;
      for (const pp of PONDS) { const d = Math.max(Math.abs(x - pp.x) - pp.w / 2, Math.abs(z - pp.z) - pp.d / 2); md = Math.max(md, 1 - THREE.MathUtils.smoothstep(Math.abs(d + 1.5), 1.5, 5)); }
      mud[i] = md;
      // slight large-scale variation so the plain is not one flat colour
      const v = 0.9 + 0.2 * Math.sin(x * 0.013 + Math.sin(z * 0.011) * 2) * Math.cos(z * 0.017);
      col.set([c.r * v, c.g * v, c.b * v], i * 3);
    }
    g.setAttribute("color", new THREE.BufferAttribute(col, 3));
    g.setAttribute("wear", new THREE.BufferAttribute(wear, 1));
    g.setAttribute("mud", new THREE.BufferAttribute(mud, 1));
    g.computeVertexNormals();
    const ph = photo("ground")!;
    const rep = S / ph.size;
    const [map, normal, rough] = [ph.map, ph.normal, ph.rough].map((x) => { const c = x.clone(); c.repeat.set(rep, rep); c.needsUpdate = true; return c; });
    const m = new THREE.MeshStandardMaterial({ map, normalMap: normal, roughnessMap: rough, roughness: 1, vertexColors: true });
    const tl = new THREE.TextureLoader();
    const ld = (n: string) => { const t = tl.load(`${import.meta.env.BASE_URL}tex/${n}.jpg`); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
    const earthMap = ld("dirt_diff"), mudMap = ld("dry_ground_01_diff"), g0 = grime();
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
    return { geo: g, mat: m };
  }, [av, tracks]);
  const base = photo("ground")!.tint;
  mat.color.copy(base).multiply(new THREE.Color(year >= 1235 && year < 1900 ? "#d6e0b8" : "#ffffff"));
  return <mesh geometry={geo} material={mat} receiveShadow />;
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
  if (!waterMat) {
    const nm = rippleNormals();
    nm.repeat.set(10, 10);
    waterMat = new THREE.MeshPhysicalMaterial({
      color: "#24423a", roughness: 0.04, metalness: 0, transmission: 0, transparent: true, opacity: 0.9,
      normalMap: nm, normalScale: new THREE.Vector2(0.35, 0.35), clearcoat: 1, clearcoatRoughness: 0.08, envMapIntensity: 1.6,
    });
  }
  useFrame((_, dt) => {
    const nm = waterMat!.normalMap!;
    nm.offset.x += dt * 0.012;
    nm.offset.y += dt * 0.007;
  });
  return waterMat;
}

/* ── a tank: water, brick ghat edging, blue lotus ── */
function Pond({ i }: { i: number }) {
  const p = PONDS[i];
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
      out.push([p.x + x, p.z + z, 0.4 + r() * 0.5]);
    }
    return out;
  }, [i, p]);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    pads.forEach(([x, z, s], k) => {
      m.makeRotationY(k * 2.4).scale(new THREE.Vector3(s, 1, s)).setPosition(x, WATER_Y + 0.02, z);
      lotus.current.setMatrixAt(k, m);
    });
    lotus.current.instanceMatrix.needsUpdate = true;
  }, [pads]);
  const ghat = useMemo(() => {
    const t = surfaces().brick;
    const [map, bump] = [t.map, t.bump].map((x) => { const c = x.clone(); c.repeat.set(2, 0.5); c.needsUpdate = true; return c; });
    return new THREE.MeshStandardMaterial({ map, bumpMap: bump, bumpScale: 1, roughness: 0.95 });
  }, []);
  return (
    <group>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[p.x, WATER_Y, p.z]} material={water}>
        <planeGeometry args={[p.w - 1, p.d - 1]} />
      </mesh>
      {/* brick coping round the rim */}
      {[[0, -p.d / 2, p.w + 1, 0.8], [0, p.d / 2, p.w + 1, 0.8], [-p.w / 2, 0, 0.8, p.d + 1], [p.w / 2, 0, 0.8, p.d + 1]].map(([dx, dz, w, d], k) => (
        <mesh key={k} position={[p.x + dx, 0.05, p.z + dz]} material={ghat} receiveShadow castShadow>
          <boxGeometry args={[w, 0.3, d]} />
        </mesh>
      ))}
      <instancedMesh ref={lotus} args={[PAD, undefined, pads.length]} receiveShadow>
        <meshStandardMaterial color="#3e6b2e" roughness={0.6} side={THREE.DoubleSide} />
      </instancedMesh>
      <Blooms pads={pads} />
    </group>
  );
}

const PAD = new THREE.CircleGeometry(0.6, 10).rotateX(-Math.PI / 2);

/** Blue lotus (attested: "deep, translucent ponds with blue lotus") on some pads. */
function Blooms({ pads }: { pads: [number, number, number][] }) {
  const ref = useRef<THREE.InstancedMesh>(null!);
  const some = useMemo(() => pads.filter((_, k) => k % 5 === 0), [pads]);
  useLayoutEffect(() => {
    const m = new THREE.Matrix4();
    some.forEach(([x, z], k) => {
      m.makeRotationY(k).setPosition(x + 0.15, WATER_Y + 0.18, z);
      ref.current.setMatrixAt(k, m);
    });
    ref.current.instanceMatrix.needsUpdate = true;
  }, [some]);
  return (
    <instancedMesh ref={ref} args={[undefined, undefined, some.length]}>
      <latheGeometry args={[[0, 0.02, 0.12, 0.2, 0.24, 0.2].map((r, k) => new THREE.Vector2(r, k * 0.05)), 8]} />
      <meshStandardMaterial color="#8c9be0" roughness={0.45} side={THREE.DoubleSide} emissive="#141c46" flatShading />
    </instancedMesh>
  );
}

/* ── grass: instanced blades in a patch that follows the walker, swaying in the wind ── */
const PATCH = 70; // metres across
const COUNT = 90000;

function bladeGeometry() {
  // tapered 3-segment blade, 1 unit tall (scaled per instance)
  const w = 0.018, pts = [[-w, 0], [w, 0], [-w * 0.8, 0.35], [w * 0.8, 0.35], [-w * 0.5, 0.7], [w * 0.5, 0.7], [0, 1]];
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pts.flatMap(([x, y]) => [x, y, 0]), 3));
  g.setIndex([0, 1, 2, 2, 1, 3, 2, 3, 4, 4, 3, 5, 4, 5, 6]);
  g.computeVertexNormals();
  return g;
}

function Grass({ av, fp, lines }: { av: [number, number][]; fp: ReturnType<typeof footprints>; lines: PathLine[] }) {
  const camera = useThree((s) => s.camera);
  const mode = useStore((s) => s.mode);
  const ref = useRef<THREE.InstancedMesh>(null!);
  const centre = useRef(new THREE.Vector2(1e9, 1e9));
  const { geo, mat, uniforms } = useMemo(() => {
    const uniforms = { uTime: { value: 0 } };
    const m = new THREE.MeshStandardMaterial({ roughness: 0.85, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uTime = uniforms.uTime;
      sh.vertexShader = sh.vertexShader
        .replace("#include <common>", "#include <common>\nuniform float uTime;")
        .replace(
          "#include <begin_vertex>",
          `#include <begin_vertex>
           vec4 wp = instanceMatrix * vec4(0.0, 0.0, 0.0, 1.0);
           float bend = position.y * position.y;
           float gust = sin(uTime * 1.7 + wp.x * 0.21 + wp.z * 0.13) + 0.5 * sin(uTime * 3.1 + wp.x * 0.7);
           transformed.x += bend * 0.18 * gust;
           transformed.z += bend * 0.08 * gust;`,
        );
      // lighter towards the tips
      sh.fragmentShader = sh.fragmentShader.replace(
        "#include <color_fragment>",
        "#include <color_fragment>\n diffuseColor.rgb *= 0.55 + 0.6 * vTipY;",
      ).replace("#include <common>", "#include <common>\nvarying float vTipY;");
      sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vTipY;").replace(
        "#include <begin_vertex>",
        "#include <begin_vertex>\n vTipY = position.y;",
      );
    };
    return { geo: bladeGeometry(), mat: m, uniforms };
  }, []);

  const fpWide = useMemo(() => fp.map((f) => ({ ...f, margin: 14 })), [fp]);
  const rebuild = (cx: number, cz: number) => {
    const im = ref.current;
    const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
    let n = 0;
    let s = (Math.floor(cx) * 73856093) ^ (Math.floor(cz) * 19349663);
    const r = () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
    for (let k = 0; k < COUNT && n < COUNT; k++) {
      const x = cx + (r() - 0.5) * PATCH, z = cz + (r() - 0.5) * PATCH;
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
      const h = (0.18 + r() * r() * 0.55) * (dAv < 22 || nearBuilding ? 0.38 : 1);
      e.set((r() - 0.5) * 0.4, r() * Math.PI, (r() - 0.5) * 0.4);
      m.compose(new THREE.Vector3(x, terrain(x, z), z), q.setFromEuler(e), new THREE.Vector3(0.7 + r() * 0.8, h, 1));
      im.setMatrixAt(n, m);
      // dry-season greens and straw
      // February: mostly green, with straw-coloured dry tufts in patches
      const patch = 0.5 + 0.5 * Math.sin(x * 0.11 + Math.sin(z * 0.07) * 2.0) * Math.cos(z * 0.09);
      const dry = Math.min(1, r() * 0.6 + patch * 0.5);
      c.setRGB(0.20 + 0.42 * dry, 0.36 + 0.2 * dry, 0.10 + 0.12 * dry);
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
