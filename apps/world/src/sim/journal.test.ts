import { describe, expect, it } from "vitest";
import { db } from "../content";
import { journalMarkdown, journalSummary, type JournalInput } from "./journal";
import { FOLIOS } from "./folios";
import { PATHS, pathQuestions } from "./studyPaths";

const blank: JournalInput = { cards: {}, visited: [], found: [], residents: 0, claims: [], terms: [], argument: "", answers: {}, now: 0 };

describe("journalSummary", () => {
  it("is empty before anything is done, and still lists every path", () => {
    const s = journalSummary(blank);
    expect(s.empty).toBe(true);
    expect(s.paths.map((p) => p.id)).toEqual(PATHS.map((p) => p.id));
    expect(s.sources).toEqual([]);
  });

  it("counts answered and remembered questions per path, and questions due", () => {
    const [a, b] = pathQuestions(PATHS[0]);
    const s = journalSummary({ ...blank, now: 1000, cards: {
      [a]: { box: 2, due: 5000, right: 2, wrong: 0, last: 0 },
      [b]: { box: 0, due: 500, right: 0, wrong: 1, last: 1 },
    } });
    expect(s.paths[0]).toMatchObject({ answered: 2, remembered: 1 });
    expect(s.due).toBe(1);
    expect(s.empty).toBe(false);
  });

  it("names folios, terms and claims, ignores unknown ids, and cites their sources once", () => {
    const claim = db.claims.find((c) => c.evidence?.length)!;
    const term = [...db.terms.values()][0];
    const s = journalSummary({ ...blank, found: [FOLIOS[0].id, "nope"], terms: [term.id, "term:nope"], claims: [claim.id, claim.id + "x"] });
    expect(s.folios).toHaveLength(1);
    expect(s.terms).toEqual([{ id: term.id, name: term.names.iast ?? term.names.en }]);
    expect(s.claims.map((c) => c.id)).toEqual([claim.id]);
    expect(s.sources.length).toBeGreaterThan(0);
    expect(new Set(s.sources.map((x) => x.label)).size).toBe(s.sources.length);
  });

  it("counts only real stops and keeps only written answers", () => {
    const s = journalSummary({ ...blank, visited: ["cell", "water", "elsewhere"], answers: { q1: "  ", q2: "mine" } });
    expect(s.stops.visited).toBe(2);
    expect(s.answers).toEqual([["q2", "mine"]]);
  });
});

describe("journalMarkdown", () => {
  it("includes writing, words, evidence and sources", () => {
    const claim = db.claims.find((c) => c.evidence?.length)!;
    const term = [...db.terms.values()][0];
    const md = journalMarkdown(journalSummary({ ...blank, argument: "My reading.", terms: [term.id], claims: [claim.id], answers: { "Why?": "Because." } }), new Date("2026-12-07"));
    expect(md).toContain("Exported 2026-12-07");
    expect(md).toContain("My reading.");
    expect(md).toContain("**Why?**");
    expect(md).toContain(term.id);
    expect(md).toContain(claim.id);
    expect(md).toContain("## Sources");
  });
});
