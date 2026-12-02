import { describe, expect, it } from "vitest";
import { decodeView, validView, type Viewpoint } from "./visit";
const view: Viewpoint = {
  eye: [3, 2, -9],
  angles: [-0.1, 2],
  year: 680,
  hour: 9.5,
  day: 40,
  place: "place:monastery-4",
};
describe("portable viewpoints", () => {
  it("reads old viewpoints and preserves a claim and dating interpretation", () => {
    for (const item of [
      view,
      {
        ...view,
        cameraEye: [3, 1.05, -9],
        seated: true,
        dating: "latest",
        claim: "claim:monastery-4.phase-level-height.asi-ar-1922-23",
      },
    ]) {
      expect(
        decodeView("#" + new URLSearchParams({ view: JSON.stringify(item) })),
      ).toEqual(item);
    }
  });
  it("ignores malformed links and impossible camera coordinates", () => {
    expect(decodeView("#view=%7B")).toBeNull();
    for (const bad of [
      { eye: [0, 1, Infinity] },
      { year: 200 },
      { place: "https://elsewhere.invalid" },
      { angles: [1] },
      { cameraEye: [2, 0] },
      { seated: "yes" },
      { dating: "unknown" },
    ])
      expect(validView({ ...view, ...bad })).toBe(false);
  });
});
