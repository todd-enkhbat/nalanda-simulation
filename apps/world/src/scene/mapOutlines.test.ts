import { expect, it } from "vitest";
import { localPoint, bounds, signedDistance, nearestBank, marginPoint, tanks, villageCore, type Point } from "./mapOutlines";

it("uses the campus datum and WGS84 east/south convention",()=>{
  expect(localPoint(85.442666,25.134835)).toEqual([0,-0]);
  const [east,south]=localPoint(85.443666,25.133835);
  expect(east).toBeCloseTo(100.78,0);expect(south).toBeCloseTo(111.32,2);
});
it("keeps the bank and normal on the edge of a concave tank",()=>{
  const ring:Point[]=[[0,0],[10,0],[10,3],[3,3],[3,10],[0,10]];
  expect(signedDistance(ring,6,6)).toBe(3);
  expect(signedDistance(ring,2,6)).toBe(-1);
  const b=nearestBank(ring,7,4);
  expect([b.x,b.z]).toEqual([7,3]);
  expect(signedDistance(ring,b.x+b.nx,b.z+b.nz)).toBeLessThan(0);
  for(const t of [0.15,0.35,0.63,0.85]) expect(signedDistance(ring,...marginPoint(ring,t,1))).toBeCloseTo(1);
});
it("keeps local households inside the mapped settlement and uses the intended tank",()=>{
  for(const v of [villageCore("115310950",116,-760),villageCore("115311018",257,420)]) {
    expect(signedDistance(v.outline,v.x,v.z)).toBeLessThan(0);
    expect(signedDistance(v.core,v.x,v.z)).toBeLessThan(0);
    expect(bounds(v.core).w/bounds(v.outline).w).toBeCloseTo(Math.sqrt(.4));
  }
  expect(tanks.get("way/115310937")!.length).toBeGreaterThan(20);
});
