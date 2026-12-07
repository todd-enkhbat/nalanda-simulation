import { describe, expect, it } from "vitest";
import { db } from "./content";
import { PATHS, pathQuestions } from "./sim/studyPaths";

describe("study questions in the evidence database", () => {
  it.each(PATHS.map((p) => [p.title, p] as const))("every question on %s exists and rests on claims whose evidence holds its passage", (_, path) => {
    for (const id of pathQuestions(path)) {
      const q = db.questions.get(id);
      expect(q, id).toBeDefined();
      expect(q!.claims.some((c) => db.claimsById.get(c)?.evidence.includes(q!.passage)), id).toBe(true);
      expect(db.excerpts.get(q!.passage)?.text, id).toBeTruthy();
    }
  });

  it("every place a path stands at is in the database, and no question is asked twice", () => {
    const all = PATHS.flatMap(pathQuestions);
    expect(new Set(all).size).toBe(all.length);
    for (const p of PATHS) for (const s of p.steps) {
      expect(!!s.stop !== !!s.place, `${p.id}: a step has a stop or a place`).toBe(true);
      if (s.place) expect(db.places.has(s.place), s.place).toBe(true);
    }
  });
});
