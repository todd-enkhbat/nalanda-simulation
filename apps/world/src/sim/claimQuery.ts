import type { Certainty, Claim } from "@nalanda/schema";
import { db } from "../content";
import { entityName } from "./connections";

/**
 * The Claim Explorer's query: every claim in content/, filtered by what it is about, what it says, how sure it is,
 * where it comes from and when it holds. Pure, so it can be tested and shared by link.
 */
export interface ClaimQuery {
  /** Words to find in the subject's name, the property, the value or the note. */
  text?: string;
  /** Kind of subject: place, person, text, role, schedule. */
  kind?: string;
  subject?: string;
  property?: string;
  certainty?: Certainty[];
  status?: string[];
  source?: string;
  /** Holds in this year (claims with no dates hold for their subject's whole life, and are kept unless `dated`). */
  year?: number | null;
  dated?: boolean;
  /** Only claims with alternative readings. */
  alternatives?: boolean;
}

export const CERTAINTIES: Certainty[] = ["attested", "inferred", "analogy", "conjecture"];
export const STATUSES = ["accepted", "disputed", "legend"] as const;

const kindOf = (id: string) => id.split(":")[0];
/** "advancedStudyDuration" → "Advanced study duration". */
export const propertyLabel = (p: string) => p.replace(/([A-Z])/g, " $1").replace(/_/g, " ").toLowerCase().replace(/^./, (c) => c.toUpperCase()).trim();
export const sourceOf = (ref: string) => (ref.startsWith("source:") ? ref : db.excerpts.get(ref)?.source);
/** Every source a claim rests on, its alternatives' included. */
export const sourcesOf = (c: Claim) =>
  [...new Set([...c.evidence, ...c.alternatives.flatMap((a) => a.evidence)].map(sourceOf).filter((s): s is string => !!s))];

const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();
const haystack = new Map<string, string>();
function textOf(c: Claim) {
  let h = haystack.get(c.id);
  if (!h) {
    h = fold([entityName(c.subject), c.subject, c.property, propertyLabel(c.property), JSON.stringify(c.value ?? ""), c.note ?? ""].join(" "));
    haystack.set(c.id, h);
  }
  return h;
}

function holdsIn(c: Claim, year: number) {
  if (!c.valid) return null;
  const start = c.valid.start.earliest, end = c.valid.end?.latest ?? Infinity;
  return year >= start && year <= end;
}

export function filterClaims(q: ClaimQuery, claims: Claim[] = db.claims): Claim[] {
  const words = q.text ? fold(q.text).split(/\s+/).filter(Boolean) : [];
  return claims.filter((c) => {
    if (q.kind && kindOf(c.subject) !== q.kind) return false;
    if (q.subject && c.subject !== q.subject) return false;
    if (q.property && c.property !== q.property) return false;
    if (q.certainty?.length && !q.certainty.includes(c.certainty)) return false;
    if (q.status?.length && !q.status.includes(c.status)) return false;
    if (q.alternatives && !c.alternatives.length) return false;
    if (q.source && !sourcesOf(c).includes(q.source)) return false;
    if (q.year != null && Number.isFinite(q.year)) {
      const h = holdsIn(c, q.year);
      if (h === false || (h === null && q.dated)) return false;
    }
    if (words.length) { const h = textOf(c); if (!words.every((w) => h.includes(w))) return false; }
    return true;
  });
}

/** How many of these claims fall under each value of a field, for the filter counts. */
export function tally<K extends string>(claims: Claim[], key: (c: Claim) => K): Map<K, number> {
  const m = new Map<K, number>();
  for (const c of claims) m.set(key(c), (m.get(key(c)) ?? 0) + 1);
  return m;
}

/** The citable address of one claim: the page with `?claim=<slug>`, which opens the explorer on it. */
export function claimUrl(id: string, base = location.href) {
  const u = new URL(base);
  u.search = "";
  u.hash = "";
  u.searchParams.set("claim", id.replace(/^claim:/, ""));
  return u.href;
}
/** The claim a `?claim=` address names, if it exists. */
export function claimFromSearch(search: string): string | null {
  const slug = new URLSearchParams(search).get("claim");
  if (!slug) return null;
  const id = `claim:${slug.replace(/^claim:/, "")}`;
  return db.claimsById.has(id) ? id : null;
}
