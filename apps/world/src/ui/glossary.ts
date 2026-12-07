import type { Term } from "@nalanda/schema";
import { db } from "../content";

const escape = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
const fold = (s: string) => s.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

/** Every spelling that links to a term, longest first so "pure men" wins over "pure". Folded for lookup. */
const bySpelling = new Map<string, Term>();
for (const t of db.terms.values()) for (const m of t.matches) bySpelling.set(fold(m), t);
const spellings = [...db.terms.values()].flatMap((t) => t.matches).sort((a, b) => b.length - a.length);
/** Whole words only; letters with diacritics count as letters. */
const pattern = spellings.length ? new RegExp(`(?<![\\p{L}\\p{M}])(${spellings.map(escape).join("|")})(?![\\p{L}\\p{M}])`, "giu") : null;

export type Piece = string | { text: string; term: Term };

/** Split text into plain runs and term mentions; only the first mention of each term is linked. */
export function glossPieces(text: string, seen = new Set<string>()): Piece[] {
  if (!pattern || !text) return [text];
  const out: Piece[] = [];
  let last = 0;
  for (const m of text.matchAll(pattern)) {
    const term = bySpelling.get(fold(m[0]));
    if (!term || seen.has(term.id)) continue;
    seen.add(term.id);
    if (m.index! > last) out.push(text.slice(last, m.index));
    out.push({ text: m[0], term });
    last = m.index! + m[0].length;
  }
  if (last < text.length) out.push(text.slice(last));
  return out;
}

export const allTerms = () => [...db.terms.values()].sort((a, b) => fold(a.names.en).localeCompare(fold(b.names.en)));
