import { describe, expect, it } from "vitest";
import { sectionPhase, sequenceClaim, templeMeasurements as m, templePhases } from "./templeSection";

describe("Temple 3 measured excavation section", () => {
  it("keeps both broken heights and scales the square nucleus in metres", () => {
    expect(m.core.side).toBeCloseTo(1.7272);
    expect(m.core.height).toBeCloseTo(1.2192);
    expect(m.core.otherHeight).toBeCloseTo(1.3716);
  });
  it("accumulates relative floors and preserves different east–west and north–south spans", () => {
    expect(m.foundations.map((f) => Math.round(f.level / 0.3048))).toEqual([1,5,6]);
    expect(m.foundations[1].width).toBeCloseTo(3.5052);
    expect(m.foundations[1].depth).toBeCloseTo(1.6764);
    expect(m.wall.span).toBeCloseTo(14.3256);
    expect(m.wall.setback).toBeCloseTo(3.048);
    expect(m.pavingInterval).toBeCloseTo(1.8288);
  });
  it("uses the two sourced dating windows and never invents a year for later shells", () => {
    expect(sectionPhase("year", 499, "earliest")).toBe(0);
    expect(sectionPhase("year", 550, "earliest")).toBe(1);
    expect(sectionPhase("year", 600, "earliest")).toBe(5);
    expect(sectionPhase("year", 699, "latest")).toBe(0);
    expect(sectionPhase("year", 799, "latest")).toBe(1);
    expect(sectionPhase("year", 800, "latest")).toBe(5);
    expect(sectionPhase("year", 1200, "earliest")).toBe(5);
    expect(sectionPhase(7, 600, "earliest")).toBe(7);
    expect(templePhases).toHaveLength(Number(sequenceClaim.value));
  });
});
