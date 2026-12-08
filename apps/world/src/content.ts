/**
 * Loads the evidence database (content/*.json) at build time and indexes it.
 * Everything historical the app shows comes through here.
 */
import type { Claim, Excerpt, Narration, Question, Relation, Schedule, Source, Subject, Term } from "@nalanda/schema";
import { indexClaims } from "@nalanda/timeline";
import layoutJson from "../../../data/layout/site-local.json";
import osmJson from "../../../data/geo/osm-nalanda-ruins.geojson?raw";

type Json = Record<string, any>;
const load = (mods: Record<string, unknown>) => Object.values(mods).map((m: any) => (m.default ?? m) as Json);

const claims = load(import.meta.glob("../../../content/claims/*.json", { eager: true })) as Claim[];
const excerpts = load(import.meta.glob("../../../content/excerpts/*.json", { eager: true })) as Excerpt[];
const sources = load(import.meta.glob("../../../content/sources/*.json", { eager: true })) as Source[];
const places = load(import.meta.glob("../../../content/places/*.json", { eager: true }));

const schedules = load(import.meta.glob("../../../content/schedules/*.json", { eager: true })) as Schedule[];
const roles = load(import.meta.glob("../../../content/roles/*.json", { eager: true }));
const narration = load(import.meta.glob("../../../content/narration/*.json", { eager: true })) as Narration[];
const terms = load(import.meta.glob("../../../content/terms/*.json", { eager: true })) as Term[];
const questions = load(import.meta.glob("../../../content/questions/*.json", { eager: true })) as Question[];
const events = load(import.meta.glob("../../../content/events/*.json", { eager: true }));
const subjects = load(import.meta.glob("../../../content/subjects/*.json", { eager: true })) as Subject[];
const relations = load(import.meta.glob("../../../content/relations/*.json", { eager: true })) as Relation[];

export const db = {
  schedules,
  roles: new Map(roles.map((r) => [r.id as string, r])),
  claims,
  claimIndex: indexClaims(claims),
  claimsById: new Map(claims.map((claim) => [claim.id, claim])),
  excerpts: new Map(excerpts.map((e) => [e.id as string, e])),
  sources: new Map(sources.map((s) => [s.id as string, s])),
  places: new Map(places.map((p) => [p.id as string, p])),
  /** Retrieval questions for study paths, each resting on claims. */
  questions: new Map(questions.map((q) => [q.id, q])),
  /** Our connecting text (scenes, timeline stops, scripted lines), each resting on claims or excerpts. */
  narration: new Map(narration.map((n) => [n.id, n])),
  /** Glossary terms, each defined in our words from cited passages. */
  terms: new Map(terms.map((t) => [t.id, t])),
  /** Subjects of study, as the sources name them. */
  subjects: new Map(subjects.map((x) => [x.id, x])),
  /** Teacher and pupil, who studied what, where: each link resting on claims. */
  relations,
  /** Events marked sensitive: kept out of light, daily or shareable views. */
  sensitive: new Set(events.filter((e) => e.sensitive).map((e) => e.id as string)),
  layout: layoutJson as {
    origin: { lat: number; lon: number };
    structures: {
      id: string;
      x: number;
      z: number;
      rot: number;
      surveyRing?: [number,number][];
      fallbackSize?: [number, number];
      footprint?: { osm: string; length: number; width: number };
      identification: { certainty: string; reasoning: string };
    }[];
  },
  /** OSM ruin outlines in local metres (x east, z south), for comparison overlays. */
  footprints: toLocal(JSON.parse(osmJson), layoutJson.origin),
};

function toLocal(gj: any, origin: { lat: number; lon: number }) {
  const ky = 111320, kx = 111320 * Math.cos((origin.lat * Math.PI) / 180);
  return (gj.features as any[])
    .filter((f) => f.properties.historic === "ruins")
    .map((f) => ({
      osm: f.properties.osm_id as string,
      points: (f.geometry.coordinates[0] as [number, number][]).map(
        ([lon, lat]) => [(lon - origin.lon) * kx, -(lat - origin.lat) * ky] as [number, number],
      ),
    }));
}

export const counts = {
  claims: claims.length,
  excerpts: excerpts.length,
  sources: sources.length,
};

/** Short "Author, Title (Year), locator" citation for an excerpt or source id. */
/** A narration record; a missing id is a build error caught by tests, so fail loudly. */
export function narrationOf(id: string): Narration {
  const n = db.narration.get(id);
  if (!n) throw new Error(`missing ${id} in content/narration`);
  return n;
}

export function cite(id: string): { label: string; text?: string; url?: string } {
  const ex = db.excerpts.get(id);
  const src = db.sources.get(ex ? ex.source : id);
  if (!src) return { label: id };
  const c = src.citation;
  const who = c.translators?.length ? `${c.authors?.[0] ?? ""}, tr. ${c.translators[0]}` : c.authors?.[0] ?? "";
  const label = `${who ? who + ", " : ""}${c.title} (${c.year})${ex ? `, ${ex.locator}` : ""}`;
  return { label, text: ex?.text, url: ex?.url ?? src.access?.online ?? c.url };
}

/** First 4-digit year (1800–2100) appearing anywhere in a claim value. */
export function firstModernYear(v: unknown): number | undefined {
  const m = JSON.stringify(v ?? "").match(/\b(18|19|20)\d{2}\b/);
  return m ? Number(m[0]) : undefined;
}
