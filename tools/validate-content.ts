/**
 * Validates every file in content/ against the Zod schema and checks cross-references.
 * Run: npm run validate   (exits 1 on any error)
 */
import { readdirSync, readFileSync, existsSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";
import { schemaByKind, type EntityKind } from "@nalanda/schema";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "content");

const DIR_TO_KIND: Record<string, EntityKind> = {
  sources: "source", excerpts: "excerpt", claims: "claim", places: "place", phases: "phase",
  people: "person", texts: "text", events: "event", periods: "period", roles: "role",
  schedules: "schedule", personas: "persona", questions: "question", narration: "narration", terms: "term", subjects: "subject", relations: "relation",
};

type Rec = { file: string; kind: EntityKind; data: any };
const errors: string[] = [];
const warnings: string[] = [];
const records: Rec[] = [];
const byId = new Map<string, Rec>();

for (const [dir, kind] of Object.entries(DIR_TO_KIND)) {
  const path = join(ROOT, dir);
  if (!existsSync(path)) continue;
  for (const name of readdirSync(path).filter((n) => n.endsWith(".json"))) {
    const file = `${dir}/${name}`;
    let raw: unknown;
    try {
      raw = JSON.parse(readFileSync(join(path, name), "utf8"));
    } catch (e) {
      errors.push(`${file}: invalid JSON (${(e as Error).message})`);
      continue;
    }
    const result = schemaByKind[kind].safeParse(raw);
    if (!result.success) {
      for (const issue of result.error.issues) {
        errors.push(`${file}: ${issue.path.join(".") || "(root)"} — ${issue.message}`);
      }
      continue;
    }
    const data = result.data as any;
    if (!data.id.startsWith(`${kind}:`)) errors.push(`${file}: id ${data.id} is not a ${kind}`);
    if (byId.has(data.id)) errors.push(`${file}: duplicate id ${data.id} (also ${byId.get(data.id)!.file})`);
    const rec = { file, kind, data };
    records.push(rec);
    byId.set(data.id, rec);
  }
}

// Who may move a record past draft (content/reviewers.json). AI agents are never listed.
const roster = existsSync(join(ROOT, "reviewers.json"))
  ? (JSON.parse(readFileSync(join(ROOT, "reviewers.json"), "utf8")).reviewers as { handle: string; levels: string[] }[])
  : [];
const checkReview = (file: string, review: { state: string; by?: string; date?: string } | undefined) => {
  if (!review || review.state === "draft") return;
  const who = roster.find((r) => r.handle === review.by);
  if (!who) errors.push(`${file}: review state ${review.state} needs "by" naming a reviewer in content/reviewers.json (got ${review.by ?? "none"})`);
  else if (!who.levels.includes(review.state)) errors.push(`${file}: ${review.by} may not set review state ${review.state}`);
  if (!/^\d{4}-\d{2}-\d{2}$/.test(review.date ?? "")) errors.push(`${file}: review state ${review.state} needs a date (YYYY-MM-DD)`);
};
/** Entity ids written inside a claim's value (e.g. a list of scholars), which must point at real records. */
const ID_IN_VALUE = /^(person|place|text|event|role|source|period|phase|excerpt):[a-z0-9][a-z0-9.-]*$/;
const idsIn = (v: unknown): string[] =>
  typeof v === "string" ? (ID_IN_VALUE.test(v) ? [v] : v.match(/\b(person|place|text|event):[a-z0-9][a-z0-9-]*/g) ?? [])
  : Array.isArray(v) ? v.flatMap(idsIn) : v && typeof v === "object" ? Object.values(v).flatMap(idsIn) : [];

const mustExist = (file: string, ref: string | undefined, what: string, level: "error" | "warn" = "error") => {
  if (!ref || byId.has(ref)) return;
  (level === "error" ? errors : warnings).push(`${file}: ${what} ${ref} does not exist`);
};

for (const { file, kind, data } of records) {
  if (kind === "excerpt") mustExist(file, data.source, "source");
  if (kind === "claim") {
    mustExist(file, data.subject, "subject", "warn");
    for (const ev of data.evidence) mustExist(file, ev, "evidence");
    for (const alt of data.alternatives) for (const ev of alt.evidence) mustExist(file, ev, "alternative evidence");
    for (const id of new Set(idsIn(data.value))) mustExist(file, id, "id in value");
  }
  if (["claim", "question", "persona", "narration", "term", "subject", "relation"].includes(kind)) checkReview(file, data.review);
  if (kind === "place") {
    mustExist(file, data.partOf, "partOf");
    for (const p of data.phases) mustExist(file, p, "phase");
  }
  if (kind === "schedule") {
    mustExist(file, data.role, "role");
    for (const entry of data.entries) {
      mustExist(file, entry.place, "place");
      if (entry.endMin <= entry.startMin) errors.push(`${file}: invalid interval for ${entry.activity}`);
      if (!entry.claims.length) errors.push(`${file}: missing claim for ${entry.activity}`);
      for (const id of entry.claims) mustExist(file, id, "schedule claim");
    }
  }
  if (kind === "question") {
    for (const id of data.claims) mustExist(file, id, "claim");
    mustExist(file, data.passage, "passage");
    // the passage shown after answering must be evidence for one of the question's own claims
    const cited = data.claims.some((id: string) => byId.get(id)?.data.evidence?.includes(data.passage));
    if (!cited) errors.push(`${file}: passage ${data.passage} is not evidence for any of its claims`);
    for (const id of data.about) mustExist(file, id, "about", "warn");
  }
  if (kind === "narration" || kind === "term") {
    for (const id of data.claims) mustExist(file, id, "claim");
    for (const id of data.excerpts) mustExist(file, id, "excerpt");
  }
  if (kind === "term") for (const id of data.related) mustExist(file, id, "related term");
  if (kind === "subject") {
    mustExist(file, data.term, "term");
    for (const id of data.claims) mustExist(file, id, "claim");
  }
  if (kind === "relation") {
    mustExist(file, data.from, "from");
    mustExist(file, data.to, "to");
    for (const id of data.claims) mustExist(file, id, "claim");
    // the link must be what a claim is about, or named in a claim's value: a relation never says more than its claims
    const anchored = data.claims.some((id: string) => {
      const c = byId.get(id)?.data;
      if (!c) return false;
      const named = new Set([c.subject, ...idsIn(c.value)]);
      return named.has(data.from) || named.has(data.to);
    });
    if (!anchored) errors.push(`${file}: none of its claims is about ${data.from} or ${data.to}, or names either`);
  }
  if (kind === "phase") mustExist(file, data.place, "place");
  if (kind === "person") for (const r of data.roles) mustExist(file, r, "role");
}

// The public correction record (docs/corrections.json): each entry dated, and pointing at claims and passages that exist.
const LEDGER = join(ROOT, "..", "docs", "corrections.json");
if (existsSync(LEDGER)) {
  const ledger = JSON.parse(readFileSync(LEDGER, "utf8")) as { corrections: { id: string; date: string; claims: string[]; evidence: string[] }[] };
  const seenIds = new Set<string>();
  for (const c of ledger.corrections) {
    const where = `docs/corrections.json ${c.id}`;
    if (seenIds.has(c.id)) errors.push(`${where}: duplicate id`);
    seenIds.add(c.id);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(c.date)) errors.push(`${where}: date must be YYYY-MM-DD`);
    for (const id of c.claims) mustExist(where, id, "claim");
    for (const id of c.evidence) mustExist(where, id, "evidence");
  }
}

// Excerpts nothing in content/ cites. Some are still cited from app code until it moves into content (warning only).
const cited = new Set<string>();
for (const { kind, data } of records) {
  if (kind === "claim") { data.evidence.forEach((e: string) => cited.add(e)); data.alternatives.forEach((a: any) => a.evidence.forEach((e: string) => cited.add(e))); }
  if (kind === "question") cited.add(data.passage);
  if (kind === "narration" || kind === "term") data.excerpts.forEach((e: string) => cited.add(e));
}
const uncited = records.filter((r) => r.kind === "excerpt" && !cited.has(r.data.id));
if (uncited.length) warnings.push(`${uncited.length} excerpt(s) cited by no claim or question, e.g. ${uncited.slice(0, 3).map((r) => r.data.id).join(", ")}`);

const counts: Record<string, number> = {};
for (const r of records) counts[r.kind] = (counts[r.kind] ?? 0) + 1;
console.log("content:", counts);
const MAX = 40;
if (warnings.length) console.warn(`\n${warnings.length} warning(s):\n` + warnings.slice(0, MAX).join("\n") + (warnings.length > MAX ? "\n…" : ""));
if (errors.length) {
  console.error(`\n${errors.length} error(s):\n` + errors.slice(0, MAX).join("\n") + (errors.length > MAX ? "\n…" : ""));
  process.exit(1);
}
console.log("\n✓ all content valid");
