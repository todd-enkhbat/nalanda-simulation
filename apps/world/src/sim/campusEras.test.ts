import { expect, it } from "vitest";
import { Claim, Excerpt, Source } from "@nalanda/schema";
import { campusEras, closestEra } from "./campusEras";

const claims = import.meta.glob("../../../../content/claims/*.json", { eager: true, import: "default" });
const excerpts = import.meta.glob("../../../../content/excerpts/*.json", { eager: true, import: "default" });
const sources = import.meta.glob("../../../../content/sources/*.json", { eager: true, import: "default" });

it("resolves every timeline stop to a unique year, a claim and page-located evidence", () => {
  expect([...new Set(campusEras.map(e => e.year))].sort((a,b) => a-b)).toEqual(campusEras.map(e => e.year));
  for (const era of campusEras) {
    expect(closestEra(era.year)).toEqual(era);
    const claim = Claim.parse(claims[`../../../../content/claims/${era.claim}.json`]);
    expect(claim.id).toBe("claim:" + era.claim);
    for (const ref of claim.evidence) {
      const e = Excerpt.parse(excerpts[`../../../../content/excerpts/${ref.slice("excerpt:".length)}.json`]);
      expect(e.id).toBe(ref);
      expect(e.locator.trim()).not.toBe("");
      const s = Source.parse(sources[`../../../../content/sources/${e.source.slice("source:".length)}.json`]);
      expect(s.id).toBe(e.source);
      expect(s.access.online ?? s.citation.url).toMatch(/^https?:\/\//);
    }
  }
});

it("retains the distinct regnal witness and excavated pavement evidence", () => {
  expect(closestEra(1170).claim).toBe("nalanda-site.manuscript-witness.weissenborn-2012-publisher");
  expect(closestEra(1924).claim).toBe("monastery-4.phase-level-height-court-pavements.asi-ar-1923-24");
});
