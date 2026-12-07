import { expect, it } from "vitest";
import { Vector2 } from "three";
import { bathingLane, bankFrame, wadingPoint } from "./shore";
import { routeSurface } from "./bathingRoute";
import { bakeBathPath } from "./recastBath";

it("routes around a bend in the bathing corridor and preserves both ground anchors", async () => {
  const surface = routeSurface([[0, 0], [0, 10], [12, 10]], 3, (x) => x * 0.02);
  const route = await bakeBathPath(surface);
  expect(route?.[0]).toEqual([0, 0]);
  expect(route?.at(-1)).toEqual([12, 10]);
  expect(route?.some(([x,z]) => x < 2 && z > 8)).toBe(true);
});

it("rejects an interrupted corridor", async () => {
  const surface = routeSurface([[0, 0], [0, 20]], 3, () => 0);
  const indices: number[] = [];
  for (let k = 0; k < surface.indices.length; k += 3) {
    const z = surface.positions[surface.indices[k] * 3 + 2];
    if (z < 7 || z > 13) indices.push(...surface.indices.slice(k, k + 3));
  }
  surface.indices = new Uint32Array(indices);
  expect(await bakeBathPath(surface)).toBeNull();
});

it("separates outward and returning walkers without moving the bank or gate anchors", () => {
  const track = [new Vector2(10,0),new Vector2(6,1),new Vector2(1,2)];
  const left = bathingLane(track,0.46), right = bathingLane(track,-0.46);
  expect(left[0]).toEqual(right[0]);
  expect(left.at(-1)).toEqual(right.at(-1));
  expect(left[1].distanceTo(right[1])).toBeCloseTo(0.92);
});

it("places waders on the sloping bed at a chosen depth even near the corner of the pond", () => {
  const pond = { x:0,z:0,w:60,d:80,certainty:"conjecture" as const,note:"test" };
  const end = new Vector2(31.5,34);
  const bank = bankFrame(pond,end);
  expect(bank.lip.x).toBe(30);
  expect(bank.normal.x).toBe(-1);
  const bed = (x:number) => (x-30)*0.31;
  const spot = wadingPoint(pond,end,-18,0.53,-0.5,bed);
  expect(-0.5 - bed(spot.x)).toBeCloseTo(0.53,2);
  expect(Math.abs(spot.y)).toBeLessThan(pond.d/2);
});
