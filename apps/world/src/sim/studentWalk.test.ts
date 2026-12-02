import { Vector2 } from "three";
import { expect, it, vi } from "vitest";
import type { Structure } from "../generate/structures";
import { studentCellExit, walkingDirection } from "./studentWalk";

vi.mock("../generate/kit", () => ({ kit: new Map(), RUN: 4 }));

it("keeps the student in the original cell and clears the overlapping jamb before the southwest stair", () => {
  const home = { x:0,z:0,rot:0,plan:{
    hx:31,front:-40,ring:{x:24,z:18.7},
    galleryStair:{east:-23.1,courtWall:-22.25,south:16.2,north:12},
    doors:[{x:-23.22,z:19.42,nx:0,nz:-1}],
  }} as Structure;
  const route=studentCellExit(home);
  expect(route.cell.x).toBe(-23.22);
  expect(route.cell.y).toBeCloseTo(21.52);
  expect(route.aligned.distanceTo(route.cell)).toBeCloseTo(0.19);
  expect(route.aligned.x).toBeCloseTo(route.doorPoint.x);
  expect(route.through[0].x-0.35).toBeGreaterThan(home.plan!.galleryStair.east);
  expect(route.through[0].x+0.35).toBeLessThan(home.plan!.galleryStair.courtWall);
});

it("follows long segments to the corner and skips duplicate doorway points only after reaching it", () => {
  const path=[[0,0],[100,0],[100,0],[100,8]].map(([x,z])=>({p:new Vector2(x,z),cue:"walk"}));
  expect(walkingDirection(path,96,0).target.toArray()).toEqual([100,0]);
  expect(walkingDirection(path,100,0).target.toArray()).toEqual([100,8]);
  expect(walkingDirection(path,100,8).distance).toBe(0);
});
