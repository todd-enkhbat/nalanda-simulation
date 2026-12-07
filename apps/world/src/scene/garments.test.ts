import { describe, expect, it } from "vitest";
import { InterleavedBuffer, InterleavedBufferAttribute, PlaneGeometry, Vector3 } from "three";
import { fitGarment } from "./garments";

describe("fitting the delivered character garment", () => {
  it("preserves unit normals on small triangles with compressed signed-byte normals", () => {
    const geometry = new PlaneGeometry(0.008, 0.3, 2, 2);
    const count = geometry.getAttribute("position").count;
    const bytes = new Int8Array(count * 4);
    for (let i = 0; i < count; i++) bytes[i * 4 + 2] = 127;
    geometry.setAttribute("normal", new InterleavedBufferAttribute(new InterleavedBuffer(bytes, 4), 3, 0, true));
    // Leave the final corner isolated, as happens at an authored seam.
    const indices = geometry.index!;
    for (let i = 0; i < indices.count; i++) {
      if (indices.getX(i) === count - 1) indices.setX(i, count - 2);
    }

    const normals = fitGarment(geometry, true).getAttribute("normal");
    const direction = new Vector3();
    for (let i = 0; i < count; i++) {
      expect(direction.fromBufferAttribute(normals, i).length()).toBeCloseTo(1, 5);
    }
  });
});

it("pins the waist and lets the moving hem settle after a turn",async()=>{
  const {clothStrip}=await import("./garments");
  const s=clothStrip();
  let row=s.advance(1/60,0,0);
  for(let i=0;i<40;i++)row=s.advance(1/60,i*.02,1);
  expect(row[0]).toBe(0);
  expect(Math.abs(row[3])).toBeGreaterThan(.001);
  for(let i=0;i<300;i++)row=s.advance(1/60,.78,0);
  expect(Math.abs(row[3])).toBeLessThan(.001);
});
