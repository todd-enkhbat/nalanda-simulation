import { describe, expect, it } from "vitest";
import { db } from "../content";
import { ARGUMENT_CLAIMS, faults, judge, members, options } from "./argument";

describe("walk the argument", () => {
  it("reads everything from claims that exist", () => {
    for (const id of ARGUMENT_CLAIMS) expect(db.claimsById.has(id), id).toBe(true);
  });
  it("accepts the treatise's own proof", () => {
    const m = members();
    const v = judge({ holds: true, reason: m.reason, similar: m.similar, dissimilar: m.dissimilar });
    expect(v.valid).toBe(true);
    expect(v.textbook).toBe(true);
    expect(v.similarOk).toBe(true);
    expect(v.dissimilarOk).toBe(true);
  });
  it("names each of the treatise's false reasons for its own example", () => {
    expect(judge({ holds: true, reason: "visible" }).fault?.id).toBe("unestablished");
    expect(judge({ holds: false, reason: "knowable" }).fault?.id).toBe("inconclusive");
    expect(judge({ holds: false, reason: "produced" }).fault?.id).toBe("contradictory");
  });
  it("gives every thesis and reason on offer a verdict", () => {
    const { reasons } = options();
    for (const holds of [true, false]) for (const reason of reasons) {
      const v = judge({ holds, reason });
      expect(v.valid || !!v.fault, `${holds} ${reason}`).toBe(true);
    }
  });
  it("flags examples put in the wrong place", () => {
    const m = members();
    const v = judge({ holds: true, reason: m.reason, similar: m.dissimilar, dissimilar: m.similar });
    expect(v.similarOk).toBe(false);
    expect(v.dissimilarOk).toBe(false);
  });
  it("each false reason says which marks it breaks", () => {
    for (const f of faults()) expect(f.fails.length).toBeGreaterThan(0);
  });
});
