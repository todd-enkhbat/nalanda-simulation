/**
 * The review desk: what to check next, everything needed to check one record, and recording the result.
 *
 *   npm run review                         queue: unreviewed claims, the ones learners meet first
 *   npm run review -- show <id>            a claim or question beside the passages and pages it cites
 *   npm run review -- mark <id> --by <handle> [--level checked|expert-reviewed]
 *
 * Only people listed in content/reviewers.json may mark. AI agents must never run `mark` (see AGENTS.md).
 * Steps for reviewers are in docs/REVIEWING.md.
 */
import { readdirSync, readFileSync, writeFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = join(dirname(fileURLToPath(import.meta.url)), "..", "content");
type Rec = { file: string; data: any };
const byId = new Map<string, Rec>();
for (const dir of readdirSync(ROOT, { withFileTypes: true }).filter((d) => d.isDirectory())) {
  for (const name of readdirSync(join(ROOT, dir.name)).filter((n) => n.endsWith(".json"))) {
    const file = join(ROOT, dir.name, name);
    const data = JSON.parse(readFileSync(file, "utf8"));
    if (data.id) byId.set(data.id, { file, data });
  }
}
const all = (kind: string) => [...byId.values()].filter((r) => r.data.id.startsWith(kind + ":")).map((r) => r.data);
const claims = all("claim"), questions = all("question"), schedules = all("schedule");

/** Where learners meet a claim: questions first (they are quizzed on it), then the daily schedule, then claims about people. */
function priority(id: string, subject: string): [number, string] {
  const q = questions.filter((x) => x.claims.includes(id)).length;
  if (q) return [0, `${q} question${q > 1 ? "s" : ""}`];
  if (schedules.some((s) => s.entries.some((e: any) => e.claims.includes(id)))) return [1, "daily schedule"];
  if (subject.startsWith("person:")) return [2, "about a person"];
  return [3, subject];
}

function citeExcerpt(id: string) {
  const ex = byId.get(id)?.data;
  const src = byId.get(ex?.source ?? id)?.data;
  const c = src?.citation ?? {};
  return {
    label: `${(c.authors ?? [])[0] ?? ""} ${c.title ?? id} (${c.year ?? "n.d."})${ex ? `, ${ex.locator}` : ""}`.trim(),
    url: ex?.url ?? src?.access?.online ?? c.url,
    kind: ex?.kind,
    text: ex?.text,
  };
}

const [cmd = "queue", id, ...rest] = process.argv.slice(2);
const flag = (name: string) => { const i = rest.indexOf(`--${name}`); return i >= 0 ? rest[i + 1] : undefined; };

if (cmd === "queue") {
  const states: Record<string, number> = {};
  for (const r of [...claims, ...questions]) states[r.review?.state ?? "draft"] = (states[r.review?.state ?? "draft"] ?? 0) + 1;
  console.log("review states (claims and questions):", states);
  const open = claims.filter((c) => (c.review?.state ?? "draft") === "draft")
    .map((c) => ({ c, p: priority(c.id, c.subject) }))
    .sort((a, b) => a.p[0] - b.p[0] || a.c.id.localeCompare(b.c.id));
  const n = Number(flag("limit") ?? 25);
  console.log(`\nnext ${Math.min(n, open.length)} of ${open.length} draft claims (npm run review -- show <id>):`);
  for (const { c, p } of open.slice(0, n)) console.log(`  ${c.id}  ·  ${c.certainty}  ·  ${p[1]}`);
} else if (cmd === "show" && id) {
  const r = byId.get(id)?.data;
  if (!r) { console.error(`no record ${id}`); process.exit(1); }
  const show = (c: any) => {
    console.log(`\n${c.id}\n  ${c.property} = ${JSON.stringify(c.value)}${c.unit ? " " + c.unit : ""}`);
    console.log(`  certainty ${c.certainty} · status ${c.status} · review ${c.review?.state ?? "draft"}`);
    if (c.note) console.log(`  note: ${c.note}`);
    for (const a of c.alternatives ?? []) console.log(`  alternative: ${JSON.stringify(a.value)} (${a.certainty}) ${a.evidence.join(", ")}`);
    for (const ev of c.evidence) {
      const e = citeExcerpt(ev);
      console.log(`\n  ▸ ${ev} [${e.kind ?? "source"}]\n    ${e.label}${e.url ? `\n    ${e.url}` : ""}${e.text ? `\n    “${e.text}”` : ""}`);
    }
  };
  if (id.startsWith("question:")) {
    console.log(`${r.id}\n  ${r.prompt}`);
    r.choices.forEach((c: any) => console.log(`  ${c.correct ? "✓" : "·"} ${c.text}${c.why ? `  (why: ${c.why})` : ""}`));
    console.log(`  passage shown: ${r.passage}`);
    r.claims.forEach((cid: string) => byId.has(cid) && show(byId.get(cid)!.data));
  } else show(r);
  console.log(`\nCheck against the page itself, not only the excerpt (docs/REVIEWING.md). Then: npm run review -- mark ${id} --by <handle>`);
} else if (cmd === "mark" && id) {
  const by = flag("by"), level = flag("level") ?? "checked";
  const roster = JSON.parse(readFileSync(join(ROOT, "reviewers.json"), "utf8")).reviewers as { handle: string; levels: string[] }[];
  const who = roster.find((r) => r.handle === by);
  if (!who) { console.error(`--by must be a handle in content/reviewers.json`); process.exit(1); }
  if (!who.levels.includes(level)) { console.error(`${by} may not set ${level}`); process.exit(1); }
  const rec = byId.get(id);
  if (!rec || !("review" in rec.data)) { console.error(`no reviewable record ${id}`); process.exit(1); }
  const date = new Date().toISOString().slice(0, 10);
  const raw = readFileSync(rec.file, "utf8");
  const review = JSON.stringify({ state: level, by, date });
  // replace only the review object, so the rest of the file keeps its layout
  const next = raw.replace(/"review"\s*:\s*\{[^{}]*\}/, `"review": ${review.replace(/,/g, ", ").replace(/:/g, ": ")}`);
  if (next === raw) { console.error(`could not find the review field in ${rec.file}`); process.exit(1); }
  writeFileSync(rec.file, next);
  console.log(`${id}: ${level} by ${by} on ${date}. Run npm run validate, then commit with what you compared.`);
} else {
  console.log("usage: npm run review [-- show <id> | mark <id> --by <handle> [--level checked|expert-reviewed]]");
}
