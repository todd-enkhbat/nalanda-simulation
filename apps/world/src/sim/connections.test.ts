import { describe, expect, it } from "vitest";
import { db } from "../content";
import { entityName, isPerson, isText, linksOf, studiedAt } from "./connections";

const exists = (id: string) => isPerson(id) || isText(id) || db.subjects.has(id) || db.places.has(id);

describe("subjects and relations", () => {
  it("every relation joins records that exist and rests on claims that exist", () => {
    expect(db.relations.length).toBeGreaterThan(0);
    for (const r of db.relations) {
      expect(exists(r.from), `${r.id} from`).toBe(true);
      expect(exists(r.to), `${r.id} to`).toBe(true);
      for (const c of r.claims) expect(db.claimsById.has(c), `${r.id} → ${c}`).toBe(true);
      expect(r.review.state).toBe("draft");
    }
  });

  it("every subject rests on claims that exist, and its glossary link resolves", () => {
    for (const s of db.subjects.values()) {
      for (const c of s.claims) expect(db.claimsById.has(c), `${s.id} → ${c}`).toBe(true);
      if (s.term) expect(db.terms.has(s.term), s.id).toBe(true);
    }
  });

  it("reads a link from both ends", () => {
    const fromTeacher = linksOf("person:dharmapala").find((l) => l.other === "person:silabhadra");
    const fromPupil = linksOf("person:silabhadra").find((l) => l.other === "person:dharmapala");
    expect(fromTeacher?.phrase).toBe("teacher of");
    expect(fromPupil?.phrase).toBe("studied under");
    expect(entityName("person:silabhadra")).toBe("Śīlabhadra");
  });

  it("a link is only as sure as its least sure claim", () => {
    for (const id of ["person:xuanzang", "subject:hetuvidya", "place:nalanda-site"]) {
      for (const l of linksOf(id)) {
        const levels = l.relation.claims.map((c) => db.claimsById.get(c)!.certainty);
        const order = ["attested", "inferred", "analogy", "conjecture"];
        expect(order.indexOf(l.certainty)).toBe(Math.max(...levels.map((x) => order.indexOf(x))));
      }
    }
  });

  it("names what was studied at the site, and nothing for a numbered building", () => {
    const site = studiedAt("place:nalanda-site");
    expect(site.subjects).toContain("subject:hetuvidya");
    expect(site.texts).toContain("text:yogacarabhumi");
    expect(studiedAt("place:monastery-1")).toEqual({ subjects: [], texts: [] });
  });
});
