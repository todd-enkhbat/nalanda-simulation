import { describe, expect, it } from "vitest";
import { db } from "../content";
import { claimFromSearch, claimUrl, filterClaims, sourcesOf } from "./claimQuery";

describe("claim explorer query", () => {
  it("returns every claim with no filters", () => {
    expect(filterClaims({}).length).toBe(db.claims.length);
  });
  it("filters by certainty and status", () => {
    const r = filterClaims({ certainty: ["conjecture"] });
    expect(r.length).toBeGreaterThan(0);
    expect(r.every((c) => c.certainty === "conjecture")).toBe(true);
    const d = filterClaims({ status: ["disputed"] });
    expect(d.every((c) => c.status === "disputed" && c.alternatives.length > 0)).toBe(true);
  });
  it("filters by subject kind, subject and source", () => {
    expect(filterClaims({ kind: "person" }).every((c) => c.subject.startsWith("person:"))).toBe(true);
    const x = filterClaims({ subject: "person:xuanzang" });
    expect(x.length).toBeGreaterThan(0);
    const beal = filterClaims({ source: "source:beal-1911-life" });
    expect(beal.length).toBeGreaterThan(0);
    expect(beal.every((c) => sourcesOf(c).includes("source:beal-1911-life"))).toBe(true);
  });
  it("finds words in names and values, ignoring diacritics and case", () => {
    const r = filterClaims({ text: "silabhadra" });
    expect(r.some((c) => c.subject === "person:silabhadra")).toBe(true);
    expect(filterClaims({ text: "ŚĪLABHADRA" }).length).toBe(r.length);
  });
  it("keeps undated claims for a year unless only dated ones are asked for", () => {
    const all = filterClaims({ year: 680 });
    const dated = filterClaims({ year: 680, dated: true });
    expect(dated.length).toBeLessThan(all.length);
    for (const c of dated) {
      expect(c.valid!.start.earliest).toBeLessThanOrEqual(680);
      expect(c.valid!.end?.latest ?? Infinity).toBeGreaterThanOrEqual(680);
    }
  });
  it("makes a citable link that reads back to the same claim", () => {
    const id = db.claims[0].id;
    const url = claimUrl(id, "https://example.org/walk/?visit=temple#y=680");
    expect(url).toBe(`https://example.org/walk/?claim=${id.slice(6)}`);
    expect(claimFromSearch(new URL(url).search)).toBe(id);
    expect(claimFromSearch("?claim=no.such.claim")).toBeNull();
  });
});
