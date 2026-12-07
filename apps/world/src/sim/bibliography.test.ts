import { expect, it } from "vitest";
import { Claim, Excerpt, Source } from "@nalanda/schema";
import { bibliography, corrections } from "./bibliography";

const parse = <T>(modules: Record<string, unknown>, decode: (item: unknown) => T) => Object.values(modules).map(decode);
const sources = parse(import.meta.glob("../../../../content/sources/*.json", { eager: true, import: "default" }), Source.parse);
const passages = parse(import.meta.glob("../../../../content/excerpts/*.json", { eager: true, import: "default" }), Excerpt.parse);
const claims = parse(import.meta.glob("../../../../content/claims/*.json", { eager: true, import: "default" }), Claim.parse);

it("exports every publication and passage with traceable corrections", () => {
  const file = bibliography(sources, passages, claims);
  for (const s of sources) expect(file.text).toContain(s.id);
  for (const p of passages) expect(file.text).toContain(p.id + " · " + p.locator);
  for (const correction of corrections) {
    expect(file.text).toContain(correction.id);
    for (const id of correction.evidence) expect(passages.some(p => p.id === id)).toBe(true);
    for (const id of correction.claims) expect(claims.some(c => c.id === id)).toBe(true);
  }
  expect(file.text).toContain("Rights · public-domain");
  expect(file.text).toContain("Access · extracted");
  expect(file.text).toContain("Translators · Takakusu");
});

it("keeps the version stable across record ordering and changes it when a locator is corrected", () => {
  const source = sources.find(s => s.id === "source:asi-ar-1923-24")!;
  const sample = passages.filter(p => p.source === source.id);
  const first = bibliography([source], sample, claims);
  expect(bibliography([source], [...sample].reverse(), [...claims].reverse())).toEqual(first);
  expect(bibliography([source], [{ ...sample[0], locator: "Revised locator" }, ...sample.slice(1)], claims).filename)
    .not.toEqual(first.filename);
});
