/**
 * Search over the evidence database for the command palette: places, claims, people, texts, sources, glossary terms and commands.
 * Pure functions, so the ranking can be tested without the app.
 */

export type Kind = "place" | "claim" | "person" | "text" | "source" | "term" | "subject" | "command";

export interface Entry {
  kind: Kind;
  id: string;
  title: string;
  subtitle?: string;
  /** Folded search text: title first, then everything else that should match. */
  hay: string;
  /** Folded title alone, for prefix bonuses. */
  key: string;
}

export interface Hit { entry: Entry; score: number }
export interface Query { terms: string[]; year: number | null }

/** Lower case, strip diacritics (Nālandā → nalanda, Xuánzàng → xuanzang), collapse punctuation to spaces. */
export function fold(s: string) {
  return s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase().replace(/[^\p{L}\p{N}]+/gu, " ").trim();
}

/** Flatten any record field (string, number, list, nested names) into searchable text. */
function text(v: unknown): string {
  if (v === null || v === undefined) return "";
  if (typeof v === "string" || typeof v === "number") return String(v);
  if (Array.isArray(v)) return v.map(text).join(" ");
  if (typeof v === "object") return Object.values(v).map(text).join(" ");
  return "";
}

export function entry(kind: Kind, id: string, title: string, subtitle: string | undefined, ...more: unknown[]): Entry {
  const key = fold(title);
  return { kind, id, title, subtitle, key, hay: [key, ...[subtitle, ...more].map(text).filter(Boolean).map(fold)].join(" ") };
}

/** The timeline's range; a number in it is read as "show me this year", not as text that must match. */
export const YEAR_MIN = 380, YEAR_MAX = 2026;

export function parseQuery(raw: string): Query {
  let year: number | null = null;
  const terms: string[] = [];
  for (const t of fold(raw).split(" ")) {
    if (!t || t === "ce" || t === "ad") continue;
    const n = /^\d{3,4}$/.test(t) ? Number(t) : NaN;
    if (year === null && n >= YEAR_MIN && n <= YEAR_MAX) year = n;
    else terms.push(t);
  }
  return { terms, year };
}

/** Kinds people usually mean first when a query matches several. */
const KIND_WEIGHT: Record<Kind, number> = { command: 6, place: 5, person: 4, text: 4, term: 4, subject: 4, source: 2, claim: 0 };

function scoreOne(e: Entry, terms: string[]): number {
  let score = 0;
  for (const t of terms) {
    let at = e.hay.indexOf(t);
    // forgive a plural: "bronzes" finds "bronze", "cells" finds "cell"
    if (at < 0 && t.length > 3 && t.endsWith("s")) at = e.hay.indexOf(t.endsWith("es") && e.hay.indexOf(t.slice(0, -2)) >= 0 ? t.slice(0, -2) : t.slice(0, -1));
    if (at < 0) return -1; // every term must match somewhere
    const wordStart = at === 0 || e.hay[at - 1] === " ";
    if (e.key.startsWith(t)) score += 30;
    else if (at < e.key.length) score += wordStart ? 20 : 10; // in the title
    else score += wordStart ? 6 : 2; // in the body
  }
  if (e.key === terms.join(" ")) score += 40;
  // shorter titles are more specific matches
  return score + KIND_WEIGHT[e.kind] - Math.min(10, e.key.length / 12);
}

export function search(entries: Entry[], raw: string, limit = 40): { query: Query; hits: Hit[] } {
  const query = parseQuery(raw);
  if (!query.terms.length) return { query, hits: [] };
  const hits: Hit[] = [];
  for (const e of entries) {
    const score = scoreOne(e, query.terms);
    if (score >= 0) hits.push({ entry: e, score });
  }
  hits.sort((a, b) => b.score - a.score || a.entry.title.localeCompare(b.entry.title));
  return { query, hits: hits.slice(0, limit) };
}
