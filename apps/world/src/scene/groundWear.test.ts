import { Box3, BoxGeometry, Vector3 } from "three";
import { expect, it, vi } from "vitest";
import type { Structure } from "../generate/structures";
import { buildPaths } from "../sim/paths";
import { paintGroundWear } from "./groundWear";

vi.mock("../generate/kit", () => ({ kit: new Map(), RUN: 4 }));

it("restores turf when a rotated footprint disappears, without erasing a surviving path", () => {
  const grid = { x0: -40, z0: -40, cell: 1, n: 80 };
  const values = new Float32Array(81 ** 2);
  const at = (x: number, z: number) => values[(z+40)*81+x+40];
  const s = { x: 8, z: -5 } as Structure;
  const fp = { s, bb: new Box3(new Vector3(0,0,-2), new Vector3(18,4,2)), c: 0, sn: 1, margin: 0 };
  const paths = [{ kind: "avenue" as const, pts: [[-25,0],[-25,30]] as [number,number][], w: 7 }];
  const former = paintGroundWear(values, grid, [fp], paths);
  expect(at(8,-16)).toBeCloseTo(0.85);
  expect(at(22,-5)).toBe(0);
  expect(at(-25,14)).toBe(1);
  const built = paintGroundWear(values, grid, [], paths, former);
  expect(at(8,-16)).toBe(0);
  expect(at(-25,14)).toBe(1);
  expect(paintGroundWear(values, grid, [], [], built)).toBeUndefined();
  expect(values.some(v => v !== 0)).toBe(false);
});

it("keeps preoccupation and covered mounds free of historical routes and extends the avenue with the occupied row", () => {
  const geometry = new BoxGeometry(20,4,20);
  const building = (id: string, z: number, from: number, to: number): Structure => ({
    id, name:id, x:50, z, rot:0, built:{from,to,certainty:"conjecture",basis:"test fixture"},
    excavatedIn:1925, usedClaims:[], states:{standing:[{geometry,kind:"brick",certainty:"conjecture"}],ruin:[],mound:[]},
  });
  const early = building("place:monastery-1", -40, 450, 480), later = building("place:monastery-10", -400, 810, 850);
  const site = [early,later], route = (year: number, dating: "earliest" | "latest" = "earliest") => buildPaths(site,year,dating);
  expect(route(400)).toEqual([]);
  expect(route(450,"latest")).toBe(route(400));
  expect(route(450)[0].pts.at(-1)?.[1]).toBe(-40);
  expect(route(811)[0].pts.at(-1)?.[1]).toBe(-400);
  expect(route(811,"latest")).toBe(route(680));
  expect(route(1500)).toEqual([]);
  expect(route(1925)).toEqual([]);
});
