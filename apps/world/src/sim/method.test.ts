import { describe, expect, it } from "vitest";
import { db } from "../content";
import { corrections } from "./bibliography";
import { correctionsByDate, methodCounts, methodFromSearch, methodUrl } from "./method";

describe("method page", () => {
  it("counts every claim once under certainty, status and review", () => {
    const m = methodCounts();
    const sum = (x: Map<string, number>) => [...x.values()].reduce((a, b) => a + b, 0);
    expect(sum(m.certainty)).toBe(db.claims.length);
    expect(sum(m.status)).toBe(db.claims.length);
    expect(sum(m.reviewed.find((r) => r.kind === "claims")!.states)).toBe(db.claims.length);
  });
  it("lists corrections newest first", () => {
    const d = correctionsByDate().map((c) => c.date);
    expect(d).toEqual([...d].sort().reverse());
  });
  it("every correction points at claims and passages that exist", () => {
    for (const c of corrections) {
      for (const id of c.claims) expect(db.claimsById.has(id), `${c.id} → ${id}`).toBe(true);
      for (const id of c.evidence) expect(db.excerpts.has(id) || db.sources.has(id), `${c.id} → ${id}`).toBe(true);
    }
  });
  it("makes links that read back", () => {
    const id = corrections[0].id;
    expect(methodFromSearch(new URL(methodUrl(id, "https://x.org/a/?claim=b#y=1")).search)).toEqual({ correction: id });
    expect(methodFromSearch(new URL(methodUrl(undefined, "https://x.org/")).search)).toEqual({ correction: null });
    expect(methodFromSearch("?visit=temple")).toBeNull();
  });
});
