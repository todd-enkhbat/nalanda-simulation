import { db } from "../content";

/**
 * Real ground elevation around Nālandā from the AWS Terrain Tiles (Mapzen "terrarium" encoding, SRTM-derived, open
 * data; tiles z13 x6039–6041, y3504–3505 in public/geo). height = R·256 + G + B/256 − 32768 (metres).
 * SRTM records today's surface (villages, trees, the excavated mounds), so it is used only outside the precinct.
 */
const Z = 13, X0 = 6039, Y0 = 3504, NX = 3, NY = 2, T = 256;
const grid = new Float32Array(NX * T * NY * T);

async function load() {
  for (let i = 0; i < NX; i++)
    for (let j = 0; j < NY; j++) {
      const res = await fetch(`${import.meta.env.BASE_URL}geo/t_${X0 + i}_${Y0 + j}.png`);
      const bmp = await createImageBitmap(await res.blob());
      const c = new OffscreenCanvas(T, T), ctx = c.getContext("2d")!;
      ctx.drawImage(bmp, 0, 0);
      const d = ctx.getImageData(0, 0, T, T).data;
      for (let y = 0; y < T; y++)
        for (let x = 0; x < T; x++) {
          const k = (y * T + x) * 4;
          grid[(j * T + y) * NX * T + i * T + x] = d[k] * 256 + d[k + 1] + d[k + 2] / 256 - 32768;
        }
    }
}
await load().catch(() => grid.fill(0));

/** Wider, coarser grid (z11, ~76 m/px, x1508–1511, y875–877): the plain out to ~30 km, with the Rajgir hills. */
const FZ = 11, FX0 = 1508, FY0 = 875, FNX = 4, FNY = 3;
const far = new Float32Array(FNX * T * FNY * T);
async function loadFar() {
  await Promise.all(Array.from({ length: FNX * FNY }, async (_, k) => {
    const i = k % FNX, j = Math.floor(k / FNX);
    const res = await fetch(`${import.meta.env.BASE_URL}geo/z11_${FX0 + i}_${FY0 + j}.png`);
    const bmp = await createImageBitmap(await res.blob());
    const c = new OffscreenCanvas(T, T), ctx = c.getContext("2d")!;
    ctx.drawImage(bmp, 0, 0);
    const d = ctx.getImageData(0, 0, T, T).data;
    for (let y = 0; y < T; y++)
      for (let x = 0; x < T; x++) {
        const q = (y * T + x) * 4;
        far[(j * T + y) * FNX * T + i * T + x] = d[q] * 256 + d[q + 1] + d[q + 2] / 256 - 32768;
      }
  }));
}
await loadFar().catch(() => far.fill(0));

const lat0 = db.layout.origin?.lat ?? 25.1357, lon0 = db.layout.origin?.lon ?? 85.4436;
const KX = 111320 * Math.cos((lat0 * Math.PI) / 180), KY = 111320;

/** Elevation (m) at a local point (+x east, +z south, metres from the layout origin), bilinear. */
export function demAt(x: number, z: number) {
  const lat = lat0 - z / KY, lon = lon0 + x / KX;
  const n = 2 ** Z;
  const px = ((lon + 180) / 360) * n * T - X0 * T;
  const r = (lat * Math.PI) / 180;
  const py = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n * T - Y0 * T;
  const W = NX * T, H = NY * T;
  const fx = Math.min(W - 1.001, Math.max(0, px)), fy = Math.min(H - 1.001, Math.max(0, py));
  const ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, v = fy - iy;
  const g = (a: number, b: number) => grid[b * W + a];
  return (g(ix, iy) * (1 - u) + g(ix + 1, iy) * u) * (1 - v) + (g(ix, iy + 1) * (1 - u) + g(ix + 1, iy + 1) * u) * v;
}
/** Elevation (m) from the wide z11 grid, same local frame. */
export function demFar(x: number, z: number) {
  const lat = lat0 - z / KY, lon = lon0 + x / KX;
  const n = 2 ** FZ;
  const px = ((lon + 180) / 360) * n * T - FX0 * T;
  const r = (lat * Math.PI) / 180;
  const py = ((1 - Math.log(Math.tan(r) + 1 / Math.cos(r)) / Math.PI) / 2) * n * T - FY0 * T;
  const W = FNX * T, H = FNY * T;
  const fx = Math.min(W - 1.001, Math.max(0, px)), fy = Math.min(H - 1.001, Math.max(0, py));
  const ix = Math.floor(fx), iy = Math.floor(fy), u = fx - ix, v = fy - iy;
  const g = (a: number, b: number) => far[b * W + a];
  return (g(ix, iy) * (1 - u) + g(ix + 1, iy) * u) * (1 - v) + (g(ix, iy + 1) * (1 - u) + g(ix + 1, iy + 1) * u) * v;
}

/** Reference level: median-ish height of the plain around the site. */
export const DEM_REF = (() => {
  const s: number[] = [];
  for (let a = 0; a < 16; a++) s.push(demAt(40 + Math.cos(a) * 700, -260 + Math.sin(a) * 700));
  return s.sort((p, q) => p - q)[8];
})();
