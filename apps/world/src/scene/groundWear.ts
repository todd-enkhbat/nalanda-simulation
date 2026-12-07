import { MathUtils } from "three";
import type { Footprint } from "./terrain";
import type { PathLine } from "../sim/paths";

interface Grid { x0: number; z0: number; cell: number; n: number }
export interface WearRange { start: number; end: number }

/** Repaint only vertices near exposed buildings and travelled paths. The terrain tiles share this attribute. */
export function paintGroundWear(values: Float32Array, grid: Grid, buildings: Footprint[], paths: PathLine[], previous?: WearRange) {
  if (previous) values.fill(0, previous.start, previous.end);
  let start = values.length, end = 0;
  function stamp(x0: number, z0: number, x1: number, z1: number, strength: (x: number, z: number) => number) {
    const left = Math.max(0, Math.ceil((x0 - grid.x0) / grid.cell)), right = Math.min(grid.n, Math.floor((x1 - grid.x0) / grid.cell));
    const top = Math.max(0, Math.ceil((z0 - grid.z0) / grid.cell)), bottom = Math.min(grid.n, Math.floor((z1 - grid.z0) / grid.cell));
    for (let row = top; row <= bottom; row++) for (let col = left; col <= right; col++) {
      const value = strength(grid.x0 + col * grid.cell, grid.z0 + row * grid.cell);
      if (value <= 0) continue;
      const i = row * (grid.n + 1) + col;
      values[i] = Math.max(values[i], value);
      start = Math.min(start, i); end = Math.max(end, i + 1);
    }
  }
  for (const { s, bb, c, sn } of buildings) {
    const cx = (bb.min.x + bb.max.x) / 2, cz = (bb.min.z + bb.max.z) / 2;
    const hx = (bb.max.x - bb.min.x) / 2, hz = (bb.max.z - bb.min.z) / 2;
    const x = s.x + cx * c + cz * sn, z = s.z - cx * sn + cz * c;
    const rx = hx * Math.abs(c) + hz * Math.abs(sn) + 6, rz = hx * Math.abs(sn) + hz * Math.abs(c) + 6;
    stamp(x-rx, z-rz, x+rx, z+rz, (px, pz) => {
      const dx = px - x, dz = pz - z;
      const distance = Math.hypot(Math.max(0, Math.abs(dx*c-dz*sn)-hx), Math.max(0, Math.abs(dx*sn+dz*c)-hz));
      return 0.85 * (1 - MathUtils.smoothstep(distance, 0.5, 6));
    });
  }
  for (const path of paths) {
    if (path.kind === "spur" || path.kind === "walk") continue;
    const avenue = path.kind === "avenue", reach = avenue ? 11 : path.w / 2 + 3;
    for (let n = 1; n < path.pts.length; n++) {
      const [ax, az] = path.pts[n-1], [bx, bz] = path.pts[n], dx = bx-ax, dz = bz-az;
      const length2 = dx*dx + dz*dz || 1;
      stamp(Math.min(ax,bx)-reach, Math.min(az,bz)-reach, Math.max(ax,bx)+reach, Math.max(az,bz)+reach, (x,z) => {
        const t = MathUtils.clamp(((x-ax)*dx + (z-az)*dz)/length2, 0, 1);
        const d = Math.hypot(x-ax-t*dx, z-az-t*dz);
        return (avenue ? 1 : 0.7) * (1 - MathUtils.smoothstep(d, avenue ? 3 : path.w/2-1, reach));
      });
    }
  }
  return end > start ? { start, end } : undefined;
}
