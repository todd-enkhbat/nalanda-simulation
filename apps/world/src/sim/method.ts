import { db } from "../content";
import { corrections } from "./bibliography";

/** Live counts for the method page: how sure the claims are, their status, and how far review has got. */
export function methodCounts() {
  const count = <T,>(xs: T[], key: (x: T) => string) => xs.reduce((m, x) => m.set(key(x), (m.get(key(x)) ?? 0) + 1), new Map<string, number>());
  const reviewed: { kind: string; total: number; states: Map<string, number> }[] = [
    ["claims", db.claims], ["questions", [...db.questions.values()]], ["narration", [...db.narration.values()]],
    ["glossary terms", [...db.terms.values()]], ["subjects", [...db.subjects.values()]], ["links", db.relations],
  ].map(([kind, xs]) => ({ kind: kind as string, total: (xs as { review: { state: string } }[]).length, states: count(xs as { review: { state: string } }[], (x) => x.review.state) }));
  return {
    certainty: count(db.claims, (c) => c.certainty),
    status: count(db.claims, (c) => c.status),
    reviewed,
  };
}

export type Correction = (typeof corrections)[number];
/** Newest first. */
export const correctionsByDate = (): Correction[] => [...corrections].sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));

/** Citable addresses: `?page=method` for the page, `?correction=<id>` for one entry. */
export function methodUrl(correction?: string, base = location.href) {
  const u = new URL(base);
  u.search = "";
  u.hash = "";
  if (correction) u.searchParams.set("correction", correction);
  else u.searchParams.set("page", "method");
  return u.href;
}
/** What a `?page=method` or `?correction=` address asks for, if anything. */
export function methodFromSearch(search: string): { correction: string | null } | null {
  const q = new URLSearchParams(search);
  const c = q.get("correction");
  if (c) return corrections.some((x) => x.id === c) ? { correction: c } : { correction: null };
  return q.get("page") === "method" ? { correction: null } : null;
}
