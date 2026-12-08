/**
 * Walk Nālandā — evidence schema.
 *
 * This file is the contract between research (content/) and every subsystem
 * (geometry, timeline, simulation, UI, LLM edge). See docs/ARCHITECTURE.md §3.
 *
 * Rule: entities hold identity and structure; every historical FACT is a Claim.
 */
import { z } from "zod";

/* ───────────────────────── identifiers ───────────────────────── */

export const ENTITY_KINDS = [
  "source", "excerpt", "claim",
  "place", "phase", "person", "text", "event", "period", "role", "schedule", "persona",
  "question", "narration", "term", "subject", "relation",
] as const;
export type EntityKind = (typeof ENTITY_KINDS)[number];

/** `kind:slug`, e.g. `place:monastery-1`, `person:xuanzang`, `phase:temple-3.p5`. */
export const Id = z
  .string()
  .regex(/^[a-z]+:[a-z0-9][a-z0-9.\-]*$/, "id must look like kind:slug");

export const idOf = (kind: EntityKind) =>
  Id.refine((s) => s.startsWith(`${kind}:`), `expected a ${kind}: id`);

/* ───────────────────────── fuzzy time ───────────────────────── */

/** A year (CE; negative = BCE) known only within a window. */
export const YearBound = z
  .object({ earliest: z.number().int(), latest: z.number().int() })
  .refine((b) => b.earliest <= b.latest, "earliest must be <= latest");

/** A span whose start and end are each fuzzy. `end` omitted = still standing / ongoing. */
export const TimeSpan = z.object({
  start: YearBound,
  end: YearBound.optional(),
  note: z.string().optional(),
});
export type TimeSpan = z.infer<typeof TimeSpan>;

/* ───────────────────────── certainty ───────────────────────── */

/** How directly the evidence supports a value. Drives the Evidence render mode. */
export const Certainty = z.enum([
  "attested",   // excavated, measured, or directly observed by a reliable witness
  "inferred",   // follows from excavated evidence by reasoning
  "analogy",    // borrowed from comparable sites or periods
  "conjecture", // our best guess; shown as such
]);
export type Certainty = z.infer<typeof Certainty>;

export { CERTAINTY_MEANING } from "./certainty";

/** Scholarly standing of the claim as a whole. */
export const ClaimStatus = z.enum([
  "accepted", // mainstream scholarly view
  "disputed", // scholars disagree; alternatives[] must be non-empty
  "legend",   // tradition without supporting evidence; always labelled in the UI
]);

/* ───────────────────────── sources ───────────────────────── */

export const Reliability = z.enum([
  "primary-archaeological", // excavation reports, site measurements
  "primary-textual",        // eyewitness or near-contemporary texts (Xuanzang, Yijing)
  "later-tradition",        // later histories and hagiography (Tāranātha)
  "secondary-scholarly",    // peer-reviewed scholarship
  "tertiary",               // encyclopedias, guidebooks, signboards
  "popular",                // blogs, journalism
]);

export const License = z.object({
  status: z.enum([
    "public-domain", "cc0", "cc-by", "cc-by-sa", "cc-by-nc", "cc-by-nc-nd",
    "copyrighted", "unknown",
  ]),
  /** What the repo may contain from this source. */
  allowed: z.enum(["full-text", "short-quotes", "citation-and-paraphrase-only", "link-only"]),
  notes: z.string().optional(),
});

export const Source = z.object({
  id: idOf("source"),
  type: z.enum([
    "book", "chapter", "article", "report", "excavation-report", "translation", "manuscript",
    "dissertation", "map-or-plan", "signboard", "website", "dataset", "image", "audio",
  ]),
  /** CSL-JSON-like minimal citation. */
  citation: z.object({
    title: z.string(),
    authors: z.array(z.string()).default([]),
    editors: z.array(z.string()).optional(),
    translators: z.array(z.string()).optional(),
    year: z.string(), // string to allow "1884" or "1915–1937"
    publisher: z.string().optional(),
    place: z.string().optional(),
    container: z.string().optional(), // journal / series
    volume: z.string().optional(),
    pages: z.string().optional(),
    url: z.string().url().optional(),
  }),
  reliability: Reliability,
  license: License,
  access: z.object({
    clio: z
      .object({ bibId: z.string().optional(), callNumber: z.string().optional(), location: z.string().optional(), url: z.string().url().optional() })
      .optional(),
    online: z.string().url().optional(),
    status: z.enum(["to-find", "requested", "in-hand", "read", "extracted"]),
  }),
  notes: z.string().optional(),
});
export type Source = z.infer<typeof Source>;

/** A page-located piece of a source. Copyrighted sources: paraphrase or short quote only. */
export const Excerpt = z.object({
  id: idOf("excerpt"),
  source: idOf("source"),
  url: z.string().url().optional(), // link to the specific page or plate when available
  locator: z.string(), // "vol. II p. 170", "pl. XII", "fol. 23a"
  kind: z.enum(["quote", "paraphrase", "measurement", "figure-description"]),
  text: z.string(),
  language: z.string().default("en"),
  addedBy: z.string().optional(),
});
export type Excerpt = z.infer<typeof Excerpt>;

/* ───────────────────────── claims ───────────────────────── */

export const Alternative = z.object({
  value: z.unknown(),
  certainty: Certainty,
  evidence: z.array(Id).default([]), // excerpt or source ids
  note: z.string().optional(),
});

export const Claim = z
  .object({
    id: idOf("claim"),
    subject: Id,           // any entity id
    property: z.string(),  // camelCase, from the property vocabulary in content/vocab.json
    value: z.unknown(),
    unit: z.string().optional(), // "m", "cells", "people", "storeys"
    valid: TimeSpan.optional(),  // when the value holds; omitted = for the subject's whole life
    certainty: Certainty,
    status: ClaimStatus,
    evidence: z.array(Id).min(1, "every claim needs at least one excerpt or source"),
    alternatives: z.array(Alternative).default([]),
    note: z.string().optional(),
    review: z.object({
      state: z.enum(["draft", "checked", "expert-reviewed"]),
      by: z.string().optional(),
      date: z.string().optional(),
    }),
  })
  .refine((c) => c.status !== "disputed" || c.alternatives.length > 0, {
    message: "disputed claims must list alternatives",
  });
export type Claim = z.infer<typeof Claim>;

/* ───────────────────────── entities ───────────────────────── */

export const Names = z.object({
  en: z.string(),
  iast: z.string().optional(),
  zh: z.string().optional(),
  bo: z.string().optional(),
  alt: z.array(z.string()).default([]),
});

export const Place = z.object({
  id: idOf("place"),
  type: z.enum([
    "site", "monastery", "temple", "stupa", "library", "gate", "wall", "passage",
    "well", "tank", "mound", "village", "road", "terrain",
  ]),
  names: Names,
  /** ASI numbering, e.g. "Monastery 1", "Temple 3". */
  asiDesignation: z.string().optional(),
  wikidata: z.string().regex(/^Q\d+$/).optional(),
  partOf: idOf("place").optional(),
  /** Feature id inside data/geo/*.geojson. */
  footprint: z.string().optional(),
  phases: z.array(idOf("phase")).default([]),
});

export const Phase = z.object({
  id: idOf("phase"),
  place: idOf("place"),
  ordinal: z.number().int(), // 1 = earliest
  label: z.string(),
  span: TimeSpan,
  /** Generated or hand-made model for this phase. */
  model: z.object({ asset: z.string(), node: z.string().optional() }).optional(),
  /** Generator parameters come from claims; listed here for traceability. */
  claims: z.array(idOf("claim")).default([]),
});

export const VoicePolicy = z.enum([
  "named-agent",   // may hold live, source-grounded conversation
  "scripted-only", // pre-written, reviewed lines only
  "revered-author",// appears in texts/lectures, never speaks
  "never-voiced",  // e.g. the Buddha
]);

export const Person = z.object({
  id: idOf("person"),
  names: Names,
  wikidata: z.string().regex(/^Q\d+$/).optional(),
  bdrc: z.string().optional(),
  roles: z.array(idOf("role")).default([]),
  floruit: TimeSpan.optional(),
  /** Spans when this person was physically at Nālandā. Empty = never present (e.g. Nāgārjuna). */
  presence: z.array(z.object({ place: idOf("place"), span: TimeSpan, claims: z.array(idOf("claim")).default([]) })).default([]),
  voice: VoicePolicy,
  persona: idOf("persona").optional(),
});

export const Text = z.object({
  id: idOf("text"),
  titles: Names,
  authors: z.array(idOf("person")).default([]),
  tengyur: z.object({ toh: z.string().optional(), section: z.string().optional() }).optional(),
  links: z
    .object({
      "84000": z.string().url().optional(),
      aibs: z.string().url().optional(),
      sourceLibrary: z.string().url().optional(),
      bdrc: z.string().url().optional(),
      suttaCentral: z.string().url().optional(),
    })
    .default({}),
});

export const Event = z.object({
  id: idOf("event"),
  label: z.string(),
  span: TimeSpan,
  places: z.array(idOf("place")).default([]),
  people: z.array(idOf("person")).default([]),
  claims: z.array(idOf("claim")).default([]),
  /** Sensitive events (destruction) get sober presentation rules. */
  sensitive: z.boolean().default(false),
});

export const Period = z.object({
  id: idOf("period"),
  label: z.string(),
  span: TimeSpan,
  summary: z.string(),
  defaultYear: z.number().int().optional(),
  claims: z.array(idOf("claim")).default([]),
});

export const Role = z.object({
  id: idOf("role"),
  label: z.string(),       // "upādhyāya (preceptor)"
  description: z.string(),
  claims: z.array(idOf("claim")).default([]),
});

export const Schedule = z.object({
  id: idOf("schedule"),
  role: idOf("role"),
  valid: TimeSpan,
  /** Minutes after local sunrise, so it follows the season automatically.
   *  May be empty while the routine exists only as claims (subject = this schedule). */
  entries: z.array(
    z.object({
      startMin: z.number().int(),
      endMin: z.number().int(),
      activity: z.string(),        // "bathing", "chanting", "lecture", "meal", "debate"
      place: idOf("place").optional(),
      signal: z.string().optional(), // "bell", "drum", "water-clock"
      claims: z.array(idOf("claim")).default([]),
    }),
  ),
});

export type Schedule = z.infer<typeof Schedule>;

export const Persona = z.object({
  id: idOf("persona"),
  person: idOf("person"),
  /** Year the conversation is set; knowledge after this is forbidden. */
  knowledgeHorizon: z.number().int(),
  attestedFacts: z.array(idOf("claim")),
  school: z.string().optional(),
  speechStyle: z.string(),
  forbidden: z.array(z.string()).default([]), // anachronisms and taboo topics
  retrievalScope: z.array(idOf("source")),    // only these sources may be retrieved
  fallbackLines: z.array(z.string()).min(1),
  review: z.object({ state: z.enum(["draft", "checked", "expert-reviewed"]), by: z.string().optional() }),
});

/* ───────────────────────── learning ───────────────────────── */

/**
 * A retrieval question for study paths. It teaches nothing of its own: the answer must be settled by its claims, and
 * `passage` (one of their evidence excerpts) is what the learner is shown afterwards. Prompts and choices are our
 * wording; attribute the account in the prompt ("In Yijing's account…") rather than stating it as bare fact.
 */
export const Question = z.object({
  id: idOf("question"),
  prompt: z.string(),
  choices: z
    .array(z.object({
      text: z.string(),
      correct: z.boolean().default(false),
      /** Shown after a wrong pick: what the source says instead (our wording). */
      why: z.string().optional(),
    }))
    .min(2)
    .refine((cs) => cs.filter((c) => c.correct).length === 1, "exactly one choice must be correct"),
  claims: z.array(idOf("claim")).min(1, "every question must rest on at least one claim"),
  passage: idOf("excerpt"),
  /** Places, schedules or other entities the question belongs to, for finding it from the world. */
  about: z.array(Id).default([]),
  review: z.object({ state: z.enum(["draft", "checked", "expert-reviewed"]), by: z.string().optional(), date: z.string().optional() }),
});
export type Question = z.infer<typeof Question>;

/**
 * Our own connecting text shown in the app: a scene in the student's day, a stop on the timeline, a teacher's scripted
 * line. It states no fact of its own: every sentence must be backed by its claims or excerpts, and wording that describes
 * the model's staging ("the model follows one student…") says so. Kept here, not in app code, so it is reviewed like a claim.
 */
export const Narration = z
  .object({
    id: idOf("narration"),
    title: z.string().optional(),
    /** A time label as shown ("Dawn", "c. 640 CE"). */
    when: z.string().optional(),
    /** A place label as shown ("Monastery 1 · your cell"). */
    where: z.string().optional(),
    /** The text; may be left out when the record is only a title (e.g. a folio's heading over its quoted excerpt). */
    text: z.string().optional(),
    claims: z.array(idOf("claim")).default([]),
    excerpts: z.array(idOf("excerpt")).default([]),
    review: z.object({ state: z.enum(["draft", "checked", "expert-reviewed"]), by: z.string().optional(), date: z.string().optional() }),
  })
  .refine((n) => n.claims.length + n.excerpts.length > 0, "narration must rest on at least one claim or excerpt")
  .refine((n) => !!(n.title || n.text), "narration needs a title or text");
export type Narration = z.infer<typeof Narration>;

/**
 * A glossary term. The definition is our paraphrase and says whose usage it describes ("In Yijing's account…"); it
 * must rest on claims or excerpts like any other text. `matches` are the spellings that, met in the app's text, link here.
 */
export const Term = z
  .object({
    id: idOf("term"),
    names: Names,
    definition: z.string(),
    matches: z.array(z.string()).default([]),
    related: z.array(idOf("term")).default([]),
    claims: z.array(idOf("claim")).default([]),
    excerpts: z.array(idOf("excerpt")).default([]),
    review: z.object({ state: z.enum(["draft", "checked", "expert-reviewed"]), by: z.string().optional(), date: z.string().optional() }),
  })
  .refine((t) => t.claims.length + t.excerpts.length > 0, "a term must rest on at least one claim or excerpt");
export type Term = z.infer<typeof Term>;

const Review = z.object({ state: z.enum(["draft", "checked", "expert-reviewed"]), by: z.string().optional(), date: z.string().optional() });

/**
 * A subject of study as the sources name it (grammar, logic, the Vinaya …). The description is our paraphrase of its
 * claims; `term` links the glossary entry when there is one. Where a subject was studied is a `relation`, not a field.
 */
export const Subject = z.object({
  id: idOf("subject"),
  names: Names,
  description: z.string(),
  term: idOf("term").optional(),
  claims: z.array(idOf("claim")).min(1, "a subject must rest on at least one claim"),
  review: Review,
});
export type Subject = z.infer<typeof Subject>;

/**
 * Which kinds each relation joins. A relation says no more than its claims: one of them must be about `from` or `to`,
 * or name one of them in its value; how sure it is comes from those claims, never from the relation.
 */
export const RELATION_ENDS = {
  "teacher-of": { from: ["person"], to: ["person"] },
  "relative-of": { from: ["person"], to: ["person"] },
  "studied": { from: ["person"], to: ["text", "subject"] },
  "taught": { from: ["person"], to: ["text", "subject"] },
  "author-of": { from: ["person"], to: ["text"] },
  "studied-at": { from: ["person", "text", "subject"], to: ["place"] },
} as const satisfies Record<string, { from: readonly EntityKind[]; to: readonly EntityKind[] }>;
export type RelationType = keyof typeof RELATION_ENDS;

export const Relation = z
  .object({
    id: idOf("relation"),
    type: z.enum(Object.keys(RELATION_ENDS) as [RelationType, ...RelationType[]]),
    from: Id,
    to: Id,
    /** What the claims say about the link, in our words, when the type alone is too thin ("heard it three times"). */
    note: z.string().optional(),
    claims: z.array(idOf("claim")).min(1, "a relation must rest on at least one claim"),
    review: Review,
  })
  .refine((r) => (RELATION_ENDS[r.type].from as readonly string[]).includes(r.from.split(":")[0]), { message: "from is the wrong kind for this relation type", path: ["from"] })
  .refine((r) => (RELATION_ENDS[r.type].to as readonly string[]).includes(r.to.split(":")[0]), { message: "to is the wrong kind for this relation type", path: ["to"] });
export type Relation = z.infer<typeof Relation>;

/* ───────────────────────── registry ───────────────────────── */

export const schemaByKind = {
  source: Source,
  excerpt: Excerpt,
  claim: Claim,
  place: Place,
  phase: Phase,
  person: Person,
  text: Text,
  event: Event,
  period: Period,
  role: Role,
  schedule: Schedule,
  persona: Persona,
  question: Question,
  narration: Narration,
  term: Term,
  subject: Subject,
  relation: Relation,
} as const;
