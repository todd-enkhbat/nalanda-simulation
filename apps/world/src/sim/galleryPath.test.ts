import { Vector2 } from "three";
import { expect, it } from "vitest";
import { clearGalleryStair } from "./galleryPath";

it("leaves room for both shoulders in the western stair aisle in both directions", () => {
  const plan = {ring:{x:24,z:19},galleryStair:{north:12,south:16,east:-23.1,courtWall:-22.25}};
  const points = [new Vector2(-18,19),new Vector2(-24,19),new Vector2(-24,0)];
  const outward = clearGalleryStair(plan,points), returning = clearGalleryStair(plan,[...points].reverse());
  expect(returning).toEqual([...outward].reverse());
  expect(outward[0]).toEqual(points[0]);
  expect(outward.at(-1)).toEqual(points.at(-1));
  expect(outward.some(p=>p.equals(points[1]))).toBe(false);
  for(let i=1;i<outward.length;i++) {
    for(let t=0;t<=1;t+=0.025) {
      const p=outward[i-1].clone().lerp(outward[i],t);
      if(p.y<plan.galleryStair.north || p.y>plan.galleryStair.south)continue;
      expect(p.x-0.24).toBeGreaterThan(plan.galleryStair.east);
      expect(p.x+0.24).toBeLessThan(plan.galleryStair.courtWall);
    }
  }
});
