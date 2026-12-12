import type { Claim, Excerpt, Source } from "@nalanda/schema";

/**
 * The open dataset: every claim, passage and source, in formats a scholar can load (CSV, JSON) and cite from
 * (BibTeX, CSL-JSON). Pure: the app builds downloads from its loaded content, and tools/export-dataset.ts writes the
 * same files at build time under /data/. Quotations go out only where the source allows it; the rest keep their
 * locator so the passage can be found.
 */
export const SITE = "https://walk-nalanda.vercel.app/";

export const LICENCE_NOTICE = [
  "Walk Nālandā dataset. An unofficial student project.",
  "The project's own work in this dataset (the claims, their structure, certainty ratings, statuses and notes, and the passages written in the project's words: paraphrases, measurements and figure descriptions) is offered under the Creative Commons Attribution 4.0 International licence (CC BY 4.0): https://creativecommons.org/licenses/by/4.0/. Credit: “Walk Nālandā (unofficial student project)”, with the edition below.",
  "Quotations from public-domain works are in the public domain. Quotations from sources whose rights are unknown or restricted are left out (text_withheld); their locators are given so the passage can be found. Source records describe publications; the publications keep their own rights.",
  "Every record is a draft unless its review field says otherwise. Certainty: attested, inferred, analogy, conjecture.",
].join("\n\n");

export interface DatasetInput {
  claims: Claim[];
  excerpts: Excerpt[];
  sources: Source[];
  corrections?: unknown[];
  edition: string;
}

const OPEN = new Set(["public-domain", "cc0", "cc-by", "cc-by-sa"]);
/** The passage text this dataset may carry, or null when it is a quotation whose rights do not allow it. */
export function excerptText(e: Excerpt, source: Source | undefined): string | null {
  if (!e.text) return null;
  if (e.kind !== "quote") return e.text; // the project's own wording
  if (!source) return null;
  return OPEN.has(source.license.status) || source.license.allowed === "full-text" ? e.text : null;
}

const byId = <T extends { id: string }>(xs: T[]) => [...xs].sort((a, b) => (a.id < b.id ? -1 : a.id > b.id ? 1 : 0));
export const claimLink = (id: string, site = SITE) => `${site}?claim=${encodeURIComponent(id.replace(/^claim:/, ""))}`;

/* ───────────── CSV ───────────── */
const cell = (v: unknown) => {
  const s = v === undefined || v === null ? "" : typeof v === "string" ? v : typeof v === "object" ? JSON.stringify(v) : String(v);
  return /[",\n\r]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (head: string[], rows: unknown[][]) => [head, ...rows].map((r) => r.map(cell).join(",")).join("\r\n") + "\r\n";

export function claimsCsv(claims: Claim[], excerpts: Map<string, Excerpt>, site = SITE) {
  const sourceOf = (ref: string) => (ref.startsWith("source:") ? ref : excerpts.get(ref)?.source ?? "");
  return csv(
    ["id", "subject", "subject_kind", "property", "value", "unit", "certainty", "status", "valid_start_earliest", "valid_start_latest",
      "valid_end_earliest", "valid_end_latest", "evidence", "sources", "alternatives", "note", "review_state", "link"],
    byId(claims).map((c) => [
      c.id, c.subject, c.subject.split(":")[0], c.property, c.value, c.unit, c.certainty, c.status,
      c.valid?.start.earliest, c.valid?.start.latest, c.valid?.end?.earliest, c.valid?.end?.latest,
      c.evidence.join("; "), [...new Set(c.evidence.map(sourceOf).filter(Boolean))].join("; "),
      c.alternatives.length ? c.alternatives : "", c.note, c.review.state, claimLink(c.id, site),
    ]),
  );
}

export function excerptsCsv(excerpts: Excerpt[], sources: Map<string, Source>) {
  return csv(["id", "source", "kind", "language", "locator", "text", "text_withheld", "url"],
    byId(excerpts).map((e) => { const t = excerptText(e, sources.get(e.source)); return [e.id, e.source, e.kind, e.language, e.locator, t ?? "", t === null && !!e.text, e.url]; }));
}

export function sourcesCsv(sources: Source[]) {
  return csv(["id", "type", "title", "authors", "editors", "translators", "year", "publisher", "place", "container", "volume", "pages", "url", "reliability", "license_status", "license_allowed"],
    byId(sources).map((s) => { const c = s.citation; return [s.id, s.type, c.title, c.authors?.join("; "), c.editors?.join("; "), c.translators?.join("; "), c.year, c.publisher, c.place, c.container, c.volume, c.pages, c.url, s.reliability, s.license.status, s.license.allowed]; }));
}

/* ───────────── JSON ───────────── */
export function datasetJson(d: DatasetInput, generated = new Date().toISOString().slice(0, 10)) {
  const sources = new Map(d.sources.map((s) => [s.id, s]));
  return JSON.stringify({
    name: "Walk Nālandā dataset",
    edition: d.edition,
    generated,
    licence: { project: "CC-BY-4.0", url: "https://creativecommons.org/licenses/by/4.0/", notice: LICENCE_NOTICE },
    counts: { claims: d.claims.length, excerpts: d.excerpts.length, sources: d.sources.length },
    claims: byId(d.claims).map((c) => ({ ...c, link: claimLink(c.id) })),
    excerpts: byId(d.excerpts).map((e) => { const t = excerptText(e, sources.get(e.source)); return { ...e, text: t ?? undefined, text_withheld: t === null && !!e.text ? true : undefined }; }),
    sources: byId(d.sources),
    corrections: d.corrections ?? [],
  }, null, 2) + "\n";
}

/* ───────────── citations ───────────── */
const firstYear = (y: string) => /\d{3,4}/.exec(y)?.[0];
const keyOf = (id: string) => id.replace(/^source:/, "").replace(/[^A-Za-z0-9]+/g, "_");
const BIB_TYPE: Record<string, string> = { book: "book", translation: "book", article: "article", "excavation-report": "report", report: "report", website: "online", dataset: "dataset", image: "misc", "map-or-plan": "misc" };
const bibEscape = (s: string) => s.replace(/[\\{}]/g, (c) => `\\${c}`).replace(/([&%$#_])/g, "\\$1");
/** "Family, Given" splits into parts; any other name (an institution, a single name) is kept whole. */
const nameParts = (n: string) => { const m = /^([^,]+),\s*([^,]+)$/.exec(n.trim()); return m ? { family: m[1].trim(), given: m[2].trim() } : null; };
const bibNames = (xs?: string[]) => (xs?.length ? xs.map((n) => (nameParts(n) ? bibEscape(n) : `{${bibEscape(n)}}`)).join(" and ") : undefined);

export function sourcesBibtex(sources: Source[]) {
  return byId(sources).map((s) => {
    const c = s.citation, type = BIB_TYPE[s.type] ?? "misc";
    const f: [string, string | undefined][] = [
      ["title", `{${bibEscape(c.title)}}`], ["author", bibNames(c.authors)], ["editor", bibNames(c.editors)], ["translator", bibNames(c.translators)],
      ["year", firstYear(c.year)],
      [type === "article" ? "journal" : "series", c.container && bibEscape(c.container)], ["volume", c.volume && bibEscape(c.volume)],
      ["pages", c.pages && bibEscape(c.pages)], ["publisher", c.publisher && bibEscape(c.publisher)], ["address", c.place && bibEscape(c.place)],
      ["url", c.url], ["note", `${c.year !== firstYear(c.year) ? `${bibEscape(c.year)}. ` : ""}${s.id}; rights: ${s.license.status}`],
    ];
    return `@${type}{${keyOf(s.id)},\n${f.filter(([, v]) => v).map(([k, v]) => `  ${k} = {${v}}`).join(",\n")}\n}`;
  }).join("\n\n") + "\n";
}

const CSL_TYPE: Record<string, string> = { book: "book", translation: "book", article: "article-journal", "excavation-report": "report", report: "report", website: "webpage", dataset: "dataset", image: "graphic", "map-or-plan": "map" };
const literal = (xs?: string[]) => (xs?.length ? xs.map((n) => nameParts(n) ?? { literal: n }) : undefined);

export function sourcesCsl(sources: Source[]) {
  return JSON.stringify(byId(sources).map((s) => {
    const c = s.citation, y = firstYear(c.year);
    return Object.fromEntries(Object.entries({
      id: keyOf(s.id), type: CSL_TYPE[s.type] ?? "document", title: c.title,
      author: literal(c.authors), editor: literal(c.editors), translator: literal(c.translators),
      issued: y ? { "date-parts": [[Number(y)]] } : undefined,
      publisher: c.publisher, "publisher-place": c.place, "container-title": c.container, volume: c.volume, page: c.pages, URL: c.url,
      note: `${y !== c.year ? `${c.year}. ` : ""}${s.id}; rights: ${s.license.status}`,
    }).filter(([, v]) => v !== undefined));
  }), null, 2) + "\n";
}

/** Every file of the dataset, by name. */
export function datasetFiles(d: DatasetInput) {
  const ex = new Map(d.excerpts.map((e) => [e.id, e])), src = new Map(d.sources.map((s) => [s.id, s]));
  return {
    "walk-nalanda-dataset.json": datasetJson(d),
    "walk-nalanda-claims.csv": claimsCsv(d.claims, ex),
    "walk-nalanda-excerpts.csv": excerptsCsv(d.excerpts, src),
    "walk-nalanda-sources.csv": sourcesCsv(d.sources),
    "walk-nalanda-sources.bib": sourcesBibtex(d.sources),
    "walk-nalanda-sources.csl.json": sourcesCsl(d.sources),
    "LICENCE.txt": LICENCE_NOTICE + `\n\nEdition ${d.edition}.\n`,
  };
}
