import { describe, expect, it } from "vitest";
import { db } from "./content";
import { allTerms, glossPieces } from "./ui/glossary";

describe("glossary terms", () => {
  it("every term rests on passages that exist, and its links resolve", () => {
    expect(db.terms.size).toBeGreaterThan(0);
    for (const t of db.terms.values()) {
      expect(t.claims.length + t.excerpts.length, t.id).toBeGreaterThan(0);
      for (const e of t.excerpts) expect(db.excerpts.has(e), `${t.id} → ${e}`).toBe(true);
      for (const c of t.claims) expect(db.claimsById.has(c), `${t.id} → ${c}`).toBe(true);
      for (const r of t.related) expect(db.terms.has(r), `${t.id} → ${r}`).toBe(true);
      expect(t.review.state, t.id).toBe("draft");
      expect(t.matches.length, t.id).toBeGreaterThan(0);
    }
  });

  it("no spelling links to two different terms", () => {
    const owner = new Map<string, string>();
    for (const t of db.terms.values()) for (const m of t.matches) {
      const k = m.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
      expect(owner.get(k) ?? t.id, `"${m}" in ${t.id} and ${owner.get(k)}`).toBe(t.id);
      owner.set(k, t.id);
    }
  });

  it("every term is found by its own spellings", () => {
    for (const t of allTerms()) for (const m of t.matches) {
      const linked = glossPieces(`See ${m} here.`).filter((p) => typeof p !== "string");
      expect(linked.length, `${t.id}: "${m}"`).toBe(1);
    }
  });
});

describe("glossPieces", () => {
  const term = allTerms()[0];
  const word = term.matches[0];

  it("keeps the text intact", () => {
    const text = `Before ${word}, after ${word} again.`;
    const pieces = glossPieces(text);
    expect(pieces.map((p) => (typeof p === "string" ? p : p.text)).join("")).toBe(text);
  });

  it("links only the first mention, also across paragraphs that share a set", () => {
    const seen = new Set<string>();
    expect(glossPieces(`${word} and ${word}`, seen).filter((p) => typeof p !== "string")).toHaveLength(1);
    expect(glossPieces(`${word} once more`, seen).filter((p) => typeof p !== "string")).toHaveLength(0);
  });

  it("matches whole words only", () => {
    expect(glossPieces(`x${word}x`).filter((p) => typeof p !== "string")).toHaveLength(0);
  });

  it("ignores diacritics and case", () => {
    const plain = word.normalize("NFD").replace(/\p{M}/gu, "").toUpperCase();
    expect(glossPieces(plain).filter((p) => typeof p !== "string")).toHaveLength(1);
  });
});
