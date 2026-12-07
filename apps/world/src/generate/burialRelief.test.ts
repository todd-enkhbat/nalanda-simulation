import { describe, expect, it } from "vitest";
import { burialRelief } from "./burialRelief";

describe("interpretive burial relief", () => {
  it("keeps each footprint distinct and stable across visits", () => {
    const points = (id: string) => burialRelief(id, 30, 6.5, 26).getAttribute("position").array;
    expect(points("place:monastery-8")).toEqual(points("place:monastery-8"));
    expect(points("place:monastery-8")).not.toEqual(points("place:monastery-9"));
  });

  it("tapers below grade around the whole perimeter, with an upward face and a bounded crest", () => {
    const relief = burialRelief("place:temple-3", 24, 20, 26);
    relief.computeBoundingBox();
    expect(relief.boundingBox!.max.y).toBeCloseTo(20);
    const points = relief.getAttribute("position"), normals = relief.getAttribute("normal");
    const edge = relief.getIndex()!;
    const counts = new Map<string, number>();
    for (let i = 0; i < edge.count; i += 3) {
      for (let j = 0; j < 3; j++) {
        const a = edge.getX(i + j), b = edge.getX(i + (j + 1) % 3);
        const sides = [Math.min(a, b), Math.max(a, b)].join(",");
        counts.set(sides, (counts.get(sides) ?? 0) + 1);
      }
    }
    const perimeter = [...counts].filter(([, count]) => count === 1).flatMap(([pair]) => pair.split(",").map(Number));
    expect(perimeter.length).toBeGreaterThan(10);
    for (const i of perimeter) expect(points.getY(i)).toBeLessThan(-0.3);
    for (let i = 0; i < normals.count; i++) expect(normals.getY(i)).toBeGreaterThan(0);
  });
});
