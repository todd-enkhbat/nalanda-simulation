import { describe, expect, it } from "vitest";
import { db } from "./content";
import { stops, type Response } from "./sim/visit";
import { campusEras } from "./sim/campusEras";
import { FOLIOS } from "./sim/folios";

describe("narration in the evidence database", () => {
  it("has a scene for every student-day stop and a line for every response", () => {
    for (const stop of stops) expect(db.narration.get(`narration:student-day.${stop}`)?.excerpts.length, stop).toBeGreaterThan(0);
    for (const r of ["accept", "definition", "objection"] as Response[]) expect(db.narration.has(`narration:student-day.reply-${r}`), r).toBe(true);
  });

  it("gives every timeline stop a title, a date label and text", () => {
    for (const era of campusEras) {
      expect(era.title, String(era.year)).not.toBe("");
      expect(era.date, String(era.year)).not.toBe("");
      expect(era.text.length, String(era.year)).toBeGreaterThan(40);
    }
  });

  it("titles every folio that quotes an excerpt from its narration, and covers the evening walk and the decline inquiry", () => {
    for (const f of FOLIOS.filter((x) => x.excerpt)) expect(db.narration.get(`narration:folio.${f.id}`)?.excerpts, f.id).toEqual([f.excerpt]);
    for (let i = 1; i <= 6; i++) expect(db.narration.get(`narration:evening-walk.${i}`)?.claims.length, `evening ${i}`).toBe(1);
    for (const slug of ["who-named-nalanda", "empty-after", "library-picture", "first-fire"])
      expect(db.narration.get(`narration:decline.${slug}`)?.claims.length, slug).toBeGreaterThan(0);
  });

  it("rests every narration on claims or excerpts that exist", () => {
    for (const n of db.narration.values()) {
      for (const c of n.claims) expect(db.claimsById.has(c), `${n.id} → ${c}`).toBe(true);
      for (const e of n.excerpts) expect(db.excerpts.has(e), `${n.id} → ${e}`).toBe(true);
    }
  });
});
