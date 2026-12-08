import { describe, expect, it } from "vitest";
import { db } from "../content";
import { PATHS, pathQuestions, placeOfQuestion } from "./studyPaths";

describe("placeOfQuestion", () => {
  it("returns a known place or nothing, for every path question", () => {
    for (const id of PATHS.flatMap(pathQuestions)) {
      const p = placeOfQuestion(id);
      if (p) expect(db.places.has(p), id).toBe(true);
    }
  });
  it("finds the place for a question about a building", () => {
    expect(placeOfQuestion("question:end.cell-charcoal")).toBe("place:monastery-11");
  });
  it("is undefined for an unknown question", () => {
    expect(placeOfQuestion("question:nope")).toBeUndefined();
  });
});
