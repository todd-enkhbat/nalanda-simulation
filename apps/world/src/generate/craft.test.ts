import { describe, it, expect } from "vitest";
import * as T from "three";
import { courtSlab, openingCells, wellMasonry, waterDepth } from "./well";
import { dryingRobe, folioPacket, rolledCloth, writtenLeaf, dado, doorReturn, thrown } from "./furnishings";
import { restPanel, seatedPanel } from "../scene/drape";
import { clearWell } from "../sim/wellPath";

describe("close camera geometry", () => {
  it("keeps the well open at the centre and across rotated plans", () => {
    for (const point of [
      { x: 0, z: 0 },
      { x: 4, z: -6 },
    ]) {
      const material = new T.MeshBasicMaterial({ side: T.DoubleSide });
      const slab = new T.Mesh(courtSlab({ x: 10, z: 10 }, 0.5, point), material);
      const ray = new T.Raycaster(new T.Vector3(point.x, 2, point.z), new T.Vector3(0, -1, 0));
      expect(ray.intersectObject(slab)).toHaveLength(0);
      ray.ray.origin.x += 1.5;
      expect(ray.intersectObject(slab)[0].point.y).toBeCloseTo(0.5);
      slab.geometry.dispose();
    }
    expect(openingCells([{ x: 8, z: 8 }], { x0: 0, z0: 0, n: 10, cell: 4 })).toEqual(new Set([12, 13, 23, 24]));
    const shaft = wellMasonry(false);
    shaft.computeBoundingBox();
    expect(shaft.boundingBox!.min.y).toBeLessThan(-waterDepth);
  });
  it("keeps both generated folds continuous and every prop finite", () => {
    expect(seatedPanel(49, 43).every(Number.isFinite)).toBe(true);
    for (const high of [true, false])
      for (const [w, h] of [
        [49, 43],
        [29, 22],
      ]) {
        const points = restPanel(high, w, h);
        expect(points).toHaveLength(w * h * 3);
        expect(points.every(Number.isFinite)).toBe(true);
        if (high) {
          let largest = 0;
          for (let j = 1; j < h; j++)
            for (let i = 0; i < w; i++) {
              const p = (j * w + i) * 3;
              largest = Math.max(
                largest,
                new T.Vector3().fromArray(points, p).distanceTo(new T.Vector3().fromArray(points, p - w * 3)),
              );
            }
          expect(largest).toBeLessThan(0.17);
        }
      }
    for (const g of [
      dryingRobe(),
      dado(),
      doorReturn(),
      folioPacket(true),
      folioPacket(),
      rolledCloth(),
      writtenLeaf(),
      thrown("pot"),
      thrown("bowl"),
      wellMasonry(true),
    ]) {
      for (const a of Object.values(g.attributes)) expect(a.array.every(Number.isFinite)).toBe(true);
      g.dispose();
    }
  });
  it("takes a water carrier around the wall in either direction", () => {
    const p = (x: number, z = 0) => new T.Vector3(x, 0.5, z);
    const route = [p(-7), p(2.15), p(0), p(-8)];
    const result = clearWell(route, 0, 0, 0.5);
    for (let i = 1; i < result.length; i++) {
      const line = new T.Line3(result[i - 1], result[i]);
      expect(line.closestPointToPoint(p(0), true, p(0)).length()).toBeGreaterThan(1.88);
    }
    expect(route).toHaveLength(4);
    const untouched = [p(-4, 3), p(4, 3)];
    expect(clearWell(untouched, 0, 0, 0.5)).toBe(untouched);
  });
});
