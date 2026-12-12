import { describe, expect, it } from "vitest";
import { db } from "../content";
import { claimsCsv, datasetFiles, excerptText, sourcesBibtex, sourcesCsl } from "./dataset";

const input = { claims: db.claims, excerpts: [...db.excerpts.values()], sources: [...db.sources.values()], edition: "test" };

describe("open dataset", () => {
  it("withholds quotations from sources whose rights do not allow them, and keeps our own wording", () => {
    for (const e of db.excerpts.values()) {
      const s = db.sources.get(e.source);
      const t = excerptText(e, s);
      if (e.kind !== "quote") expect(t).toBe(e.text ?? null);
      else if (s && ["copyrighted", "unknown"].includes(s.license.status) && s.license.allowed !== "full-text") expect(t).toBeNull();
    }
    const withheld = [...db.excerpts.values()].filter((e) => e.text && excerptText(e, db.sources.get(e.source)) === null);
    expect(withheld.length).toBeGreaterThan(0);
  });
  it("writes one CSV row per claim, quoting fields that need it", () => {
    const text = claimsCsv(db.claims, db.excerpts);
    const rows = text.trim().split("\r\n");
    expect(rows[0].startsWith("id,subject,subject_kind,property,value")).toBe(true);
    // records may span lines inside quotes, so count claim ids at the start of a record instead
    expect(text.match(/(^|\r\n)claim:/g)!.length).toBe(db.claims.length);
  });
  it("carries every claim, excerpt and source in the JSON, with no withheld text", () => {
    const files = datasetFiles(input);
    const data = JSON.parse(files["walk-nalanda-dataset.json"]);
    expect(data.claims.length).toBe(db.claims.length);
    expect(data.sources.length).toBe(db.sources.size);
    for (const e of data.excerpts) if (e.text_withheld) expect(e.text).toBeUndefined();
    expect(data.licence.project).toBe("CC-BY-4.0");
  });
  it("cites every source in BibTeX and CSL-JSON", () => {
    const bib = sourcesBibtex(input.sources);
    expect(bib.match(/^@\w+\{/gm)!.length).toBe(db.sources.size);
    const csl = JSON.parse(sourcesCsl(input.sources));
    expect(csl.length).toBe(db.sources.size);
    expect(csl.every((x: { title?: string; type?: string }) => x.title && x.type)).toBe(true);
  });
});
