/**
 * Loads the evidence database (content/*.json) at build time and indexes it.
 * Everything historical the app shows comes through here.
 */
import type { Claim } from "@nalanda/schema";
import { indexClaims } from "@nalanda/timeline";
import layoutJson from "../../../data/layout/placeholder-local.json";

type Json = Record<string, any>;
const load = (mods: Record<string, unknown>) => Object.values(mods).map((m: any) => (m.default ?? m) as Json);

const claims = load(import.meta.glob("../../../content/claims/*.json", { eager: true })) as Claim[];
const excerpts = load(import.meta.glob("../../../content/excerpts/*.json", { eager: true }));
const sources = load(import.meta.glob("../../../content/sources/*.json", { eager: true }));
const places = load(import.meta.glob("../../../content/places/*.json", { eager: true }));

export const db = {
  claims,
  claimIndex: indexClaims(claims),
  excerpts: new Map(excerpts.map((e) => [e.id as string, e])),
  sources: new Map(sources.map((s) => [s.id as string, s])),
  places: new Map(places.map((p) => [p.id as string, p])),
  layout: layoutJson as {
    certainty: string;
    structures: { id: string; x: number; z: number; rot: number; fallbackSize?: [number, number] }[];
  },
};

export const counts = {
  claims: claims.length,
  excerpts: excerpts.length,
  sources: sources.length,
};

/** Short "Author, Title (Year), locator" citation for an excerpt or source id. */
export function cite(id: string): { label: string; text?: string; url?: string } {
  const ex = db.excerpts.get(id);
  const src = db.sources.get(ex ? ex.source : id);
  if (!src) return { label: id };
  const c = src.citation;
  const who = c.translators?.length ? `${c.authors?.[0] ?? ""}, tr. ${c.translators[0]}` : c.authors?.[0] ?? "";
  const label = `${who ? who + ", " : ""}${c.title} (${c.year})${ex ? `, ${ex.locator}` : ""}`;
  return { label, text: ex?.text, url: src.access?.online ?? c.url };
}

/** First 4-digit year (1800–2100) appearing anywhere in a claim value. */
export function firstModernYear(v: unknown): number | undefined {
  const m = JSON.stringify(v ?? "").match(/\b(18|19|20)\d{2}\b/);
  return m ? Number(m[0]) : undefined;
}
