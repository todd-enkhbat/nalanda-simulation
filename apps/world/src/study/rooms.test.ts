import { describe, expect, it } from "vitest";
import collection from "./collection.json";
import { cellDesign, layouts } from "./cells";
import { labels, roomIds, rooms } from "./rooms";
import { objectNotes } from "../sim/objectNotes";

describe("study catalogue", () => {
  it("gives each door an explicit, stable treatment on both storeys", () => {
    const ids = new Set<string>(),
      staging = new Set<string>(),
      types = new Set<string>();
    for (const [name, floors] of Object.entries(layouts)) {
      expect(floors).toHaveLength(2);
      expect(floors[0].replaceAll(" ", "").length).toBe(floors[1].replaceAll(" ", "").length);
      floors.forEach((cells, level) =>
        [...cells.replaceAll(" ", "")].forEach((code, index) => {
          const plan = cellDesign("place:" + name, level, index);
          expect(plan.kind).toBe(code.toLowerCase());
          expect(plan.title).toBeTruthy();
          expect(plan.finish).toBeGreaterThanOrEqual(0);
          expect(plan.finish).toBeLessThan(10);
          ids.add(plan.id);
          staging.add([plan.kind, plan.side, plan.angle, plan.inset, plan.finish, plan.depth].join(","));
          types.add(plan.kind);
        }),
      );
    }
    expect(ids.size).toBe(724);
    expect(staging.size).toBe(ids.size);
    expect(types.size).toBe(14);
  });
  it("links comparisons and object notes to real records", () => {
    expect(roomIds).toHaveLength(12);
    const ids = new Set(collection.map((item) => item.id));
    const claims = import.meta.glob("../../../../content/claims/*.json");
    const check = (id: string) => expect("../../../../content/claims/" + id + ".json" in claims, id).toBe(true);
    for (const key of roomIds) {
      const r = rooms[key];
      r.sources.forEach(check);
      expect(r.plates.length).toBeGreaterThanOrEqual(2);
      r.plates.forEach((id) => expect(ids.has(id), id).toBe(true));
      r.inspect.forEach((id) => expect(labels[id]).toBeTruthy());
    }
    for (const note of Object.values(objectNotes)) check(note[2]);
  });
  it("pins the approved image, attribution, links and derivative digest", () => {
    expect(collection).toHaveLength(300);
    expect(new Set(collection.map((i) => i.id)).size).toBe(300);
    expect(collection.filter((i) => i.scan)).toHaveLength(26);
    for (const row of collection) {
      expect(row.id).toMatch(/^(commons|cma)-[0-9]+$/);
      expect(row.original).toMatch(/^[a-f0-9]{64}$/);
      expect(row.digest).toMatch(/^[a-f0-9]{64}$/);
      expect(row.author.trim()).not.toBe("");
      expect(row.rights).toMatch(/^https:\/\/creativecommons\.org\//);
      expect(row.license).toMatch(/^CC( BY(-SA)? |0)/);
      expect(row.page).toMatch(/^https:\/\/(commons\.wikimedia\.org|www\.clevelandart\.org)\//);
      if (row.scan) expect(row.scan).toMatch(/^https:\/\/sketchfab\.com\/models\/[a-f0-9]+$/);
    }
  });
});
