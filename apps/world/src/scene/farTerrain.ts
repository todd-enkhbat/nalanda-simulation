import { demFar, DEM_REF } from "./dem";

export const FAR_GRID = { x: 40, z: -260, inner: 1050, outer: 22000, rings: 170, sectors: 320 };
const step = 2 * Math.PI / FAR_GRID.sectors;
const stretch = Math.log(FAR_GRID.outer / FAR_GRID.inner) / (FAR_GRID.rings - 1);
const heights = new Float32Array(FAR_GRID.rings * FAR_GRID.sectors).fill(NaN);

export const ringRadius = (i: number) => FAR_GRID.inner * Math.exp(stretch * i);

export function farVertexHeight(i: number, j: number) {
  const k = i * FAR_GRID.sectors + j;
  if (Number.isNaN(heights[k])) {
    const r = ringRadius(i);
    const h = demFar(FAR_GRID.x + r * Math.cos(j * step), FAR_GRID.z + r * Math.sin(j * step)) - DEM_REF;
    const t = Math.min(1, Math.max(0, (r - FAR_GRID.inner) / 400));
    heights[k] = (h < 25 ? h * 0.25 : h) - 2 * (1 - t * t * (3 - 2 * t));
  }
  return heights[k];
}

/** Interpolate the two actual triangles between adjacent terrain rings, including the sunken seam. */
export function farSurface(x: number, z: number): number | undefined {
  const dx = x - FAR_GRID.x, dz = z - FAR_GRID.z;
  const r = Math.hypot(dx, dz);
  if (r < FAR_GRID.inner * Math.cos(step / 2) || r > FAR_GRID.outer) return;
  const angle = (Math.atan2(dz, dx) + 2 * Math.PI) % (2 * Math.PI);
  const j = Math.min(FAR_GRID.sectors - 1, Math.floor(angle / step)), next = (j + 1) % FAR_GRID.sectors;
  // Coefficients of the point in the two bounding radial directions.
  const a = r * Math.sin(step * (j + 1) - angle) / Math.sin(step);
  const b = r * Math.sin(angle - step * j) / Math.sin(step);
  const radial = a + b;
  if (radial < FAR_GRID.inner || radial > FAR_GRID.outer) return;
  const i = Math.max(0, Math.min(FAR_GRID.rings - 2, Math.floor(Math.log(radial / FAR_GRID.inner) / stretch)));
  const inner = ringRadius(i), outer = ringRadius(i + 1);
  const t = (radial - inner) / (outer - inner);
  if (b / inner <= 1 - t) {
    return (1 - t - b / inner) * farVertexHeight(i, j) + b / inner * farVertexHeight(i, next) + t * farVertexHeight(i + 1, j);
  }
  return (1 - t) * farVertexHeight(i, next) + a / outer * farVertexHeight(i + 1, j) + (t - a / outer) * farVertexHeight(i + 1, next);
}
