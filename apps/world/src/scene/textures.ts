import * as THREE from "three";
import { resolve } from "@nalanda/timeline";
import { db } from "../content";

/**
 * Procedurally painted surface textures (no downloaded assets).
 * Every texture covers 1 × 1 m of surface; geometry carries metre-scale UVs (see generate/uv.ts).
 *
 * Brick: Nālandā's fired bricks are large and thin (roughly 30–40 × 20–25 × 5–6 cm in the ASI reports),
 * laid in thin mud joints. Brick size comes from the site-wide brickSize claim (15 × 9 × 3 in, attested);
 * stretcher faces in running bond; the texture tile spans 2 × 2 m.
 */

function rng(seed: number) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}

/** Tileable value noise sampled on a w×h canvas grid (period = cells). */
function noiseField(size: number, cells: number, seed: number) {
  const r = rng(seed);
  const g = Array.from({ length: cells * cells }, r);
  const at = (i: number, j: number) => g[((j + cells) % cells) * cells + ((i + cells) % cells)];
  const out = new Float32Array(size * size);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const fx = (x / size) * cells, fy = (y / size) * cells;
      const i = Math.floor(fx), j = Math.floor(fy);
      const u = fx - i, v = fy - j;
      const su = u * u * (3 - 2 * u), sv = v * v * (3 - 2 * v);
      out[y * size + x] =
        (at(i, j) * (1 - su) + at(i + 1, j) * su) * (1 - sv) + (at(i, j + 1) * (1 - su) + at(i + 1, j + 1) * su) * sv;
    }
  return out;
}

function fbm(size: number, seed: number, octaves = [4, 8, 16, 64, 128]) {
  const out = new Float32Array(size * size);
  let amp = 1, tot = 0;
  for (const c of octaves) {
    const n = noiseField(size, c, seed + c);
    for (let k = 0; k < out.length; k++) out[k] += n[k] * amp;
    tot += amp;
    amp *= 0.55;
  }
  for (let k = 0; k < out.length; k++) out[k] /= tot;
  return out;
}

function canvasTex(size: number, paint: (img: ImageData) => void, srgb: boolean) {
  const c = document.createElement("canvas");
  c.width = c.height = size;
  const ctx = c.getContext("2d")!;
  const img = ctx.createImageData(size, size);
  paint(img);
  ctx.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.anisotropy = 8;
  if (srgb) t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export interface Surface { map: THREE.Texture; bump: THREE.Texture; rough: THREE.Texture }

/** Brick length and thickness in metres from the best-ranked site claim (fallback 15 × 3 in). */
export function brickSize(): { length: number; thickness: number; claim?: string } {
  const IN = 0.0254;
  const r = resolve(db.claimIndex, "place:nalanda-site", "brickSize");
  for (const c of r ? [r.claim, ...r.others] : []) {
    const v = c.value as { l_in?: number; t_in?: number };
    if (v && typeof v.l_in === "number" && typeof v.t_in === "number") return { length: v.l_in * IN, thickness: v.t_in * IN, claim: c.id };
  }
  return { length: 15 * IN, thickness: 3 * IN };
}

function brick(size = 2048): Surface {
  // texture spans 2 × 2 m; mud joints ~8 mm
  const TILE = 2, J = 0.008;
  const b = brickSize();
  const courses = Math.round(TILE / (b.thickness + J)), perRow = Math.round(TILE / (b.length + J));
  const ch = size / courses, bw = size / perRow, joint = Math.max(2, Math.round((J / TILE) * size));
  const n = fbm(size, 11), grain = fbm(size, 29, [64, 128, 256]);
  const r = rng(7);
  const tint = Array.from({ length: courses * perRow }, () => [r(), r(), r()]);
  const col = new Uint8ClampedArray(size * size * 4), bump = new Uint8ClampedArray(size * size * 4);
  const rough = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    const row = Math.floor(y / ch), yy = y - row * ch;
    const off = row % 2 ? bw / 2 : 0;
    for (let x = 0; x < size; x++) {
      const xs = (x + off) % size, b = Math.floor(xs / bw), xx = xs - b * bw;
      const edge = Math.min(yy, ch - yy, xx, bw - xx);
      const k = (y * size + x) * 4, nn = n[y * size + x], gg = grain[y * size + x];
      const [t0, t1, t2] = tint[row * perRow + (b % perRow)];
      let R, G, B, h, ro;
      if (edge < joint) {
        // mud/lime joint, recessed
        const m = 150 + 30 * nn;
        R = m; G = m * 0.88; B = m * 0.72; h = 40 + 30 * nn; ro = 250;
      } else {
        // fired brick: orange-red to dark purple-brown, with burnt patches and grain
                // Nālandā's fired brick: warm orange-red, some pinker, a few over-fired and darker
        const burn2 = t1 > 0.9 ? 0.72 : 1;
        R = (178 + 42 * t0 + 22 * nn) * burn2;
        G = (92 + 30 * t0 + 16 * nn) * burn2 * (0.94 + 0.1 * t2);
        B = (62 + 18 * t2 + 12 * nn) * burn2;
        const s = 0.78 + 0.32 * gg;
        R *= s; G *= s; B *= s;
        const rounded = Math.min(1, (edge - joint) / (joint * 1.5));
        h = 150 + 80 * rounded + 25 * gg; ro = 200 + 40 * gg;
      }
      // overall weathering: dust and lichen-dark streaks
      const w = 0.85 + 0.25 * nn;
      col[k] = R * w; col[k + 1] = G * w; col[k + 2] = B * w; col[k + 3] = 255;
      bump[k] = bump[k + 1] = bump[k + 2] = h; bump[k + 3] = 255;
      rough[k] = rough[k + 1] = rough[k + 2] = ro; rough[k + 3] = 255;
    }
  }
  return {
    map: canvasTex(size, (img) => img.data.set(col), true),
    bump: canvasTex(size, (img) => img.data.set(bump), false),
    rough: canvasTex(size, (img) => img.data.set(rough), false),
  };
}

function plain(base: [number, number, number], vary: number, seed: number, size = 512, octaves?: number[]): Surface {
  const n = fbm(size, seed, octaves);
  const fine = fbm(size, seed + 1, [128, 256]);
  const col = new Uint8ClampedArray(size * size * 4), bump = new Uint8ClampedArray(size * size * 4);
  const rough = new Uint8ClampedArray(size * size * 4);
  for (let k = 0; k < size * size; k++) {
    const s = 1 - vary / 2 + vary * n[k] + 0.08 * (fine[k] - 0.5);
    col[k * 4] = base[0] * s; col[k * 4 + 1] = base[1] * s; col[k * 4 + 2] = base[2] * s; col[k * 4 + 3] = 255;
    const h = 128 + 90 * (n[k] - 0.5) + 60 * (fine[k] - 0.5);
    bump[k * 4] = bump[k * 4 + 1] = bump[k * 4 + 2] = h; bump[k * 4 + 3] = 255;
    rough[k * 4] = rough[k * 4 + 1] = rough[k * 4 + 2] = 225 + 25 * fine[k]; rough[k * 4 + 3] = 255;
  }
  return {
    map: canvasTex(size, (img) => img.data.set(col), true),
    bump: canvasTex(size, (img) => img.data.set(bump), false),
    rough: canvasTex(size, (img) => img.data.set(rough), false),
  };
}

/** Dry-season ground: packed earth with patchy grass, one tile = 1 m (repeated by the ground mesh). */
function ground(size = 1024): Surface {
  const patch = fbm(size, 101, [3, 6, 12]);
  const n = fbm(size, 103, [16, 32, 64, 128, 256]);
  const blades = fbm(size, 107, [256, 512]);
  const col = new Uint8ClampedArray(size * size * 4), bump = new Uint8ClampedArray(size * size * 4);
  const rough = new Uint8ClampedArray(size * size * 4);
  for (let k = 0; k < size * size; k++) {
    const g = 0.55 * THREE.MathUtils.smoothstep(patch[k] + 0.25 * (n[k] - 0.5), 0.35, 0.7); // grass amount
    const earth = [150 + 40 * n[k], 118 + 30 * n[k], 80 + 22 * n[k]];
    const grass = [92 + 60 * blades[k], 104 + 55 * blades[k], 48 + 25 * blades[k]];
    for (let c = 0; c < 3; c++) col[k * 4 + c] = earth[c] * (1 - g) + grass[c] * g;
    col[k * 4 + 3] = 255;
    const h = 110 + 60 * n[k] + 70 * g * blades[k];
    bump[k * 4] = bump[k * 4 + 1] = bump[k * 4 + 2] = h; bump[k * 4 + 3] = 255;
    rough[k * 4] = rough[k * 4 + 1] = rough[k * 4 + 2] = 245; rough[k * 4 + 3] = 255;
  }
  return {
    map: canvasTex(size, (img) => img.data.set(col), true),
    bump: canvasTex(size, (img) => img.data.set(bump), false),
    rough: canvasTex(size, (img) => img.data.set(rough), false),
  };
}

/** Large-scale grime/weathering, sampled at ~1/12 of the surface UVs so brick tiling is broken up. */
let grimeTex: THREE.Texture | null = null;
export function grime() {
  if (grimeTex) return grimeTex;
  const size = 512, n = fbm(size, 211, [2, 4, 8, 16, 32]), streak = fbm(size, 223, [64, 2]);
  grimeTex = canvasTex(size, (img) => {
    for (let k = 0; k < size * size; k++) {
      const v = 255 * Math.min(1, 0.62 + 0.55 * n[k] - 0.18 * streak[k]);
      img.data[k * 4] = v; img.data[k * 4 + 1] = v * 0.99; img.data[k * 4 + 2] = v * 0.96; img.data[k * 4 + 3] = 255;
    }
  }, false);
  return grimeTex;
}

/** Multiply a material's albedo by the large-scale grime map (world-ish scale via the metre UVs). */
export function addGrime(m: THREE.MeshStandardMaterial, scale = 1 / 12) {
  const g = grime();
  m.onBeforeCompile = (sh) => {
    sh.uniforms.grimeMap = { value: g };
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", "#include <common>\nuniform sampler2D grimeMap;")
      .replace(
        "#include <map_fragment>",
        `#include <map_fragment>\n#ifdef USE_MAP\n diffuseColor.rgb *= texture2D(grimeMap, vMapUv * ${scale.toFixed(4)}).rgb;\n#endif`,
      );
  };
  m.customProgramCacheKey = () => "grime" + scale;
  return m;
}

/**
 * Court paving: bricks laid on edge in rectangular compartments framed by brick-on-edge partitions
 * (Monastery 10: "brick paving in 16 rectangular compartments of brick-on-edge partitions"). Tile = 2 × 2 m.
 */
function paving(size = 2048): Surface {
  const b = brickSize();
  const TILE = 2, rows = Math.round(TILE / (b.thickness + 0.006)), per = Math.round(TILE / (b.length + 0.006));
  const rh = size / rows, bw = size / per, border = Math.round(size * 0.06);
  const n = fbm(size, 61), grain = fbm(size, 67, [64, 128, 256]);
  const r = rng(71);
  const tint = Array.from({ length: rows * per + 64 }, () => [r(), r()]);
  const col = new Uint8ClampedArray(size * size * 4), bump = new Uint8ClampedArray(size * size * 4), rough = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const k = (y * size + x) * 4, nn = n[y * size + x], gg = grain[y * size + x];
      const inBorder = x < border || y < border;
      let edge: number, t0: number, t1: number;
      if (inBorder) {
        // partition: bricks on edge running the other way
        const u = x < border ? y : x, v = x < border ? x : y;
        const bi = Math.floor(u / (border * 0.5));
        edge = Math.min(u % (border * 0.5), border * 0.5 - (u % (border * 0.5)), v, border - v);
        [t0, t1] = tint[(bi % 64) + rows * per];
      } else {
        const row = Math.floor(y / rh), off = row % 2 ? bw / 2 : 0, xs = (x + off) % size, bi = Math.floor(xs / bw);
        edge = Math.min(y - row * rh, rh - (y - row * rh), xs - bi * bw, bw - (xs - bi * bw));
        [t0, t1] = tint[row * per + (bi % per)];
      }
      let R, G, B, h;
      if (edge < 2) { const m = 120 + 30 * nn; R = m; G = m * 0.9; B = m * 0.76; h = 60; }
      else {
        const worn = 0.85 + 0.2 * gg;
        R = (176 + 40 * t0 + 20 * nn) * worn; G = (104 + 24 * t0 + 14 * nn) * worn * (0.95 + 0.08 * t1); B = (76 + 16 * t1 + 10 * nn) * worn;
        h = 170 + 40 * gg;
      }
      col[k] = R; col[k + 1] = G; col[k + 2] = B; col[k + 3] = 255;
      bump[k] = bump[k + 1] = bump[k + 2] = h; bump[k + 3] = 255;
      rough[k] = rough[k + 1] = rough[k + 2] = 215 + 30 * gg; rough[k + 3] = 255;
    }
  return {
    map: canvasTex(size, (img) => img.data.set(col), true),
    bump: canvasTex(size, (img) => img.data.set(bump), false),
    rough: canvasTex(size, (img) => img.data.set(rough), false),
  };
}

const painted: Record<string, () => Surface> = {
  brick: () => brick(1024),
  // lime plaster and lime concrete: warm cream, never pure white
  stucco: () => plain([206, 190, 160], 0.25, 31),
  floor: () => plain([200, 182, 150], 0.25, 37, 512, [8, 16, 32, 64]),
  paving: () => paving(),
  // lacquered timber, "pearl-red" pillars (Xuanzang; inferred)
  pillar: () => plain([138, 44, 30], 0.3, 59, 512, [2, 64, 256]),
  // terracotta roof tiles and painted woodwork ("eaves coloured", Xuanzang; inferred)
  tile: () => plain([150, 70, 44], 0.35, 73, 512, [16, 32, 128]),
  paint: () => plain([120, 36, 28], 0.25, 79, 512, [4, 64, 256]),
  stone: () => plain([150, 144, 132], 0.3, 41),
  earth: () => plain([138, 112, 78], 0.35, 43),
  timber: () => plain([96, 64, 40], 0.4, 47, 512, [2, 64, 256]),
  roof: () => plain([192, 176, 148], 0.3, 53),
  ground: () => ground(),
};
const paintedCache = new Map<string, Surface>();
export function paintedSurface(kind: string) {
  let surface = paintedCache.get(kind);
  if (!surface) {
    surface = painted[kind]();
    paintedCache.set(kind, surface);
  }
  return surface;
}

/**
 * Photo-scanned CC0 materials from Poly Haven (polyhaven.com; authors in ATTRIBUTION.md), 1K maps in public/tex.
 * Each covers ~2 × 2 m, so with metre UVs the repeat is 1/size. The painted textures above remain as fallbacks.
 */
const PHOTO: Record<string, { id: string; size: number; tint?: string }> = {
  brick: { id: "medieval_red_brick", size: 2, tint: "rgb(1.18,1.01,0.88)" },
  paving: { id: "worn_brick_floor", size: 2, tint: "rgb(1.3,1.05,0.9)" },
  stucco: { id: "clay_plaster", size: 2, tint: "#f2e6cc" },
  floor: { id: "clay_plaster", size: 2, tint: "#e8dcc4" },
  roof: { id: "clay_plaster", size: 2, tint: "#d8ccb4" },
  earth: { id: "clay_plaster", size: 2, tint: "#a88a64" },
  timber: { id: "weathered_brown_planks", size: 1.8, tint: "#8a6a50" },
  pillar: { id: "weathered_brown_planks", size: 1.8, tint: "#b0442c" },
  paint: { id: "clay_plaster", size: 2, tint: "#a8402c" },
  tile: { id: "clay_roof_tiles_02", size: 2.5 },
  ground: { id: "leafy_grass", size: 2, tint: "rgb(1.05,1.12,0.88)" },
};
const loader = new THREE.TextureLoader();
let terrainSoilMap: THREE.Texture | undefined;
/** The same ground scan under the campus turf and on the surfaces of the burial relief. */
export function terrainSoil() {
  if (terrainSoilMap) return terrainSoilMap;
  const soil = loader.load(`${import.meta.env.BASE_URL}tex/dirt_diff.jpg`);
  soil.wrapS = soil.wrapT = THREE.RepeatWrapping;
  soil.anisotropy = 8;
  soil.colorSpace = THREE.SRGBColorSpace;
  return terrainSoilMap = soil;
}
const photoCache = new Map<string, { map: THREE.Texture; normal: THREE.Texture; rough: THREE.Texture }>();
export function photo(kind: string, uvSpanMetres = 1) {
  const p = PHOTO[kind];
  if (!p) return null;
  const repeat = uvSpanMetres / p.size;
  const key = p.id + ":" + repeat;
  let t = photoCache.get(key);
  if (!t) {
    const base = `${import.meta.env.BASE_URL}tex/${p.id}`;
    const ld = (suf: string, srgb: boolean) => {
      const x = loader.load(`${base}_${suf}.jpg`);
      x.wrapS = x.wrapT = THREE.RepeatWrapping;
      x.repeat.set(repeat, repeat);
      x.anisotropy = 8;
      if (srgb) x.colorSpace = THREE.SRGBColorSpace;
      return x;
    };
    t = { map: ld("diff", true), normal: ld("nor", false), rough: ld("rough", false) };
    photoCache.set(key, t);
  }
  // tints may exceed 1 (brightening in linear space): parse "rgb(r,g,b)" with raw floats
  const m = /^rgb\(([\d.]+),([\d.]+),([\d.]+)\)$/.exec(p.tint ?? "");
  const tint = m ? new THREE.Color(+m[1], +m[2], +m[3]) : new THREE.Color(p.tint ?? "#ffffff");
  return { ...t, size: p.size, tint };
}

/**
 * Weathering in world space, on top of the grime map: large patches where bricks were fired a little lighter or
 * darker, a damp, darker band at the foot of the walls, and faint vertical rain streaks from the wall heads.
 * Atmosphere, applied evenly to every wall; it adds no claim about any particular building.
 */
export const wetClay={value:0};
export function addWeathering(m: THREE.MeshStandardMaterial, strength = 1) {
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    prev?.call(m, sh, r);
    sh.uniforms.uWetClay=wetClay;
    sh.vertexShader = sh.vertexShader
      .replace("#include <common>", "#include <common>\nvarying vec3 vWxPos;")
      .replace("#include <begin_vertex>", "#include <begin_vertex>\nvWxPos = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader
      .replace("#include <common>", `#include <common>
uniform float uWetClay;
varying vec3 vWxPos;
float wxH(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wxN(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(wxH(i), wxH(i + vec2(1, 0)), f.x), mix(wxH(i + vec2(0, 1)), wxH(i + vec2(1, 1)), f.x), f.y); }`)
      .replace("#include <map_fragment>", `#include <map_fragment>
{
  vec3 P = vWxPos;
  float k = ${strength.toFixed(2)};
  // firing patches (a few metres across)
  float patchy = wxN(P.xz * 0.21 + P.y * 0.17) * 0.6 + wxN(P.xz * 0.6 + P.y * 0.5) * 0.4;
  diffuseColor.rgb *= 1.0 + k * (patchy - 0.5) * 0.22;
  // rising damp: darker and a little greener near the ground
  float damp = 1.0 - smoothstep(0.0, 1.4 + wxN(P.xz * 0.8) * 0.8, P.y);
  diffuseColor.rgb *= mix(vec3(1.0), vec3(0.74, 0.76, 0.7), k * damp * 0.8);
  // vertical streaks running down from the wall heads
  float s = wxN(vec2((P.x + P.z) * 2.3, P.y * 0.06));
  diffuseColor.rgb *= 1.0 - k * smoothstep(0.62, 0.95, s) * 0.16;
  diffuseColor.rgb *= 1.0-uWetClay*(.11+.19*damp+.09*patchy);
}`).replace("#include <roughnessmap_fragment>",`#include <roughnessmap_fragment>
  if(uWetClay>0.001){
    vec3 N=normalize(cross(dFdx(vWxPos),dFdy(vWxPos)));
    float film=smoothstep(.13,.74,wxN(vWxPos.xz*1.72)+.14*wxN(vWxPos.xz*11.));
    roughnessFactor=mix(roughnessFactor,.21,uWetClay*(.11+.76*abs(N.y)*film));
  }`);
  };
  const key = m.customProgramCacheKey?.() ?? "";
  m.customProgramCacheKey = () => key + "|weather" + strength;
  return m;
}
