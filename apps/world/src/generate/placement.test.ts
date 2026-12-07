import { describe, expect, it, vi } from "vitest";
import { BUILT, stateAt } from "./chronology";
import { monasteryFloor, monasteryTreads, toLocal, toWorld } from "./placement";
import type { MonasteryPlan } from "./structures";
import { FAR_GRID, farSurface, farVertexHeight, ringRadius } from "../scene/farTerrain";
import { groundVertex, meshHeight, GROUND } from "../scene/terrain";

vi.mock("../scene/dem", () => ({ DEM_REF: 80, demAt: () => 76, demFar: (x: number, z: number) => 90 + Math.sin(x / 45) * Math.cos(z / 21) * 8 }));
vi.mock("./structures", () => ({ buildStructures: () => [] }));

const plan: MonasteryPlan = {
  hx: 24, hz: 28, L0: 1, COURT: 0.5, court: { x: 10, z: 12 }, ring: { x: 12, z: 14 },
  galleryStair: {east: -11.8, south: 11.8, north: 7.5, courtWall: -10.55},
  hallFront: -29.5, hallWidth: 13, treads: monasteryTreads(-29.5, 10, 4.2, 1, 0.5),
  front: -33, shrineX: 24, doors: [], floors: [1], cellDepth: 4, hearths: [], well: null,
};

describe("Monastery 1 throughout its dated interval", () => {
  const monastery = { built: BUILT["place:monastery-1"], excavatedIn: 1924 };
  it("uses the standing floor mesh for both possible and later dates", () => {
    expect(stateAt(monastery, 479).state).toBe("absent");
    expect(stateAt(monastery, 510)).toEqual({ state: "standing", uncertainDate: true });
    expect(stateAt(monastery, 510, "latest")).toEqual({ state: "absent", uncertainDate: true });
    expect(stateAt(monastery, 540, "latest").state).toBe("standing");
    expect(stateAt(monastery, 540)).toEqual({ state: "standing", uncertainDate: false });
    expect(monasteryFloor(plan, -plan.hx - 2.6, 2.4)).toBe(1);
    expect([1190, 1235, 1924].map(year => stateAt(monastery, year).state)).toEqual(["ruin", "mound", "ruin"]);
  });
  it("keeps circulation on each rendered tread through the entrance, court and verandah", () => {
    for (const tread of plan.treads) expect(monasteryFloor(plan, tread.x, 0)).toBe(tread.top);
    expect(monasteryFloor(plan, 0, 0)).toBe(plan.COURT);
    expect(monasteryFloor(plan, plan.ring.x, 0)).toBe(plan.L0);
    expect(monasteryFloor(plan, plan.front, 0)).toBeUndefined();
    expect(monasteryFloor(plan, plan.hallFront + 1, 8)).toBeUndefined();
  });
  it("round-trips an attachment through a rotated building frame", () => {
    const frame = { x: 49.3, z: -40.8, rot: -7.5 };
    const world = toWorld(frame, -26.6, 2.4);
    const local = toLocal(frame, world.x, world.y);
    expect(local.x).toBeCloseTo(-26.6, 10);
    expect(local.y).toBeCloseTo(2.4, 10);
  });
});

describe("rendered ground contact", () => {
  it.each([[0.22, 0.39], [0.67, 0.81]])("interpolates the near terrain triangle at %f,%f", (u, v) => {
    const ix = 240, iz = 372;
    const a = groundVertex(ix, iz), b = groundVertex(ix, iz + 1), c = groundVertex(ix + 1, iz + 1), d = groundVertex(ix + 1, iz);
    const expected = u + v <= 1 ? a + u * (d - a) + v * (b - a) : c + (1-u) * (b-c) + (1-v) * (d-c);
    expect(meshHeight(GROUND.x0 + (ix + u) * GROUND.cell, GROUND.z0 + (iz + v) * GROUND.cell)).toBeCloseTo(expected, 8);
  });
  it.each([[33, 319, false], [37, 7, true], [2, 90, true]] as const)("samples the rendered triangle in ring %i, sector %i", (ring, sector, outer) => {
    const next = (sector + 1) % FAR_GRID.sectors;
    const verts = outer ? [[ring, next], [ring + 1, sector], [ring + 1, next]] : [[ring, sector], [ring, next], [ring + 1, sector]];
    let x = 0, z = 0, h = 0;
    verts.forEach(([i,j], k) => {
      const w = [0.2, 0.3, 0.5][k], r = ringRadius(i), a = j * Math.PI * 2 / FAR_GRID.sectors;
      x += w * (FAR_GRID.x + r * Math.cos(a)); z += w * (FAR_GRID.z + r * Math.sin(a));
      h += w * farVertexHeight(i,j);
    });
    expect(farSurface(x,z)).toBeCloseTo(h, 6);
  });
});
