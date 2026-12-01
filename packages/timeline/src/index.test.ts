import { describe, it, expect } from "vitest";
import type { Claim } from "@nalanda/schema";
import { presence, resolve, indexClaims, toMetres, sunPosition, sunVector } from "./index";

const span = (s0: number, s1: number, e0?: number, e1?: number) => ({
  start: { earliest: s0, latest: s1 },
  ...(e0 !== undefined ? { end: { earliest: e0, latest: e1! } } : {}),
});

describe("presence", () => {
  it("ramps up, holds, ramps down", () => {
    const s = span(400, 450, 1190, 1230);
    expect(presence(s, 399)).toBe(0);
    expect(presence(s, 425)).toBeCloseTo(0.5);
    expect(presence(s, 650)).toBe(1);
    expect(presence(s, 1210)).toBeCloseTo(0.5);
    expect(presence(s, 1231)).toBe(0);
  });
  it("open-ended spans stay present", () => {
    expect(presence(span(1934, 1935), 2026)).toBe(1);
  });
  it("exact years behave as steps", () => {
    expect(presence(span(516, 516), 515)).toBe(0);
    expect(presence(span(516, 516), 516)).toBe(1);
  });
});

const claim = (o: Partial<Claim> & Pick<Claim, "id" | "value">): Claim =>
  ({
    subject: "place:monastery-1",
    property: "storeys",
    certainty: "inferred",
    status: "accepted",
    evidence: ["source:x"],
    alternatives: [],
    review: { state: "draft" },
    ...o,
  }) as Claim;

describe("resolve", () => {
  const idx = indexClaims([
    claim({ id: "claim:a", value: 2, certainty: "inferred" }),
    claim({ id: "claim:b", value: 9, status: "legend", certainty: "attested" }),
    claim({ id: "claim:c", value: 3, certainty: "attested", valid: span(800, 820, 1190, 1200) }),
  ]);
  it("legend never beats accepted", () => {
    expect(resolve(idx, "place:monastery-1", "storeys", 650)?.value).toBe(2);
  });
  it("higher certainty wins when present in time", () => {
    expect(resolve(idx, "place:monastery-1", "storeys", 1000)?.value).toBe(3);
  });
  it("returns undefined for unknown properties", () => {
    expect(resolve(idx, "place:monastery-1", "colour", 650)).toBeUndefined();
  });
});

describe("toMetres", () => {
  it("parses ASI-style measurements", () => {
    expect(toMetres(203, "ft")).toBeCloseTo(61.87, 1);
    expect(toMetres("6 ft 6 in")).toBeCloseTo(1.98, 2);
    expect(toMetres(`208'1"`)).toBeCloseTo(63.42, 1);
    expect(toMetres({ feet: 9, inches: 3 })).toBeCloseTo(2.82, 2);
    expect(toMetres({ value: 32, unit: "ft" })).toBeCloseTo(9.75, 2);
  });
});

describe("sun", () => {
  it("is high at the June solstice noon and low in December", () => {
    const june = sunPosition(172, 12).altitude;
    const dec = sunPosition(355, 12).altitude;
    expect(june).toBeGreaterThan(85); // lat 25.1° ≈ tropic
    expect(dec).toBeGreaterThan(40);
    expect(dec).toBeLessThan(43);
  });
  it("rises in the east", () => {
    const v = sunVector(80, 7);
    expect(v.x).toBeGreaterThan(0.5);
    expect(v.y).toBeGreaterThan(0);
  });
});
