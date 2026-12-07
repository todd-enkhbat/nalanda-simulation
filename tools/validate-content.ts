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
  schedules: "schedule", personas: "persona", questions: "question",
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
  }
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
  if (kind === "phase") mustExist(file, data.place, "place");
  if (kind === "person") for (const r of data.roles) mustExist(file, r, "role");
}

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
