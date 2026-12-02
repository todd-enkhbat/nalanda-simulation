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
