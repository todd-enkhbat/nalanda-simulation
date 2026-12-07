import { describe, expect, it } from "vitest";
import { entry, fold, parseQuery, search } from "./search";

const entries = [
  entry("place", "place:temple-3", "Temple 3", "Temple"),
  entry("place", "place:temple-12", "Temple 12", "Temple"),
  entry("place", "place:monastery-1", "Monastery 1", "Monastery"),
  entry("person", "person:xuanzang", "Xuánzàng", "Pilgrim"),
  entry("claim", "claim:monastery-1.finds", "Monastery 1 · Finds sculpture", "Bronze Buddhas at the Devapala level"),
  entry("source", "source:asi", "Annual Report 1927-28", "Archaeological Survey of India"),
];

describe("command palette search", () => {
  it("folds diacritics and punctuation", () => {
    expect(fold("Nālandā Mahāvihāra")).toBe("nalanda mahavihara");
    expect(fold("Abhidharmakośa—Vasubandhu")).toBe("abhidharmakosa vasubandhu");
  });

  it("finds a person without typing the diacritics", () => {
    expect(search(entries, "xuanzang").hits[0].entry.id).toBe("person:xuanzang");
  });

  it("reads a year in the timeline range as a year, not as text to match", () => {
    const { query, hits } = search(entries, "temple 3 650 CE");
    expect(query).toEqual({ terms: ["temple", "3"], year: 650 });
    expect(hits[0].entry.id).toBe("place:temple-3");
  });

  it("does not treat small numbers or years outside the timeline as years", () => {
    expect(parseQuery("monastery 1").year).toBeNull();
    expect(parseQuery("cells 12").terms).toEqual(["cells", "12"]);
    expect(parseQuery("3000").year).toBeNull();
  });

  it("requires every term and ranks the place above claims about it", () => {
    const hits = search(entries, "monastery 1").hits.map((h) => h.entry.id);
    expect(hits[0]).toBe("place:monastery-1");
    expect(hits).toContain("claim:monastery-1.finds");
    expect(search(entries, "monastery bronze").hits.map((h) => h.entry.id)).toEqual(["claim:monastery-1.finds"]);
  });

  it("searches claim values and source titles", () => {
    expect(search(entries, "devapala").hits[0].entry.id).toBe("claim:monastery-1.finds");
    expect(search(entries, "devapala bronzes").hits[0].entry.id).toBe("claim:monastery-1.finds");
    expect(search(entries, "archaeological survey").hits[0].entry.id).toBe("source:asi");
  });

  it("indexes nested and list-valued fields from records", () => {
    const e = entry("person", "person:x", "Śīlabhadra", "Person", { sa: "Śīlabhadra", zh: ["戒賢"] }, 12, null);
    expect(e.hay).toContain("silabhadra");
    expect(e.hay).toContain("戒賢");
    expect(e.hay).toContain("12");
  });

  it("returns nothing for an empty or year-only query", () => {
    expect(search(entries, "  ").hits).toEqual([]);
    expect(search(entries, "650").hits).toEqual([]);
  });
});
