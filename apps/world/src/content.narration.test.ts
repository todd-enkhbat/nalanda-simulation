import { describe, expect, it } from "vitest";
import { db } from "./content";
import { stops, type Response } from "./sim/visit";
import { campusEras } from "./sim/campusEras";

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

  it("rests every narration on claims or excerpts that exist", () => {
    for (const n of db.narration.values()) {
      for (const c of n.claims) expect(db.claimsById.has(c), `${n.id} → ${c}`).toBe(true);
      for (const e of n.excerpts) expect(db.excerpts.has(e), `${n.id} → ${e}`).toBe(true);
    }
  });
});
