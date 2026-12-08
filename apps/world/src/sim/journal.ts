import { cite, db } from "../content";
import { FOLIOS } from "./folios";
import { PATHS, pathQuestions } from "./studyPaths";
import { dueIds, type Card } from "./review";
import { stops } from "./visit";

/**
 * One journal over everything the visitor has done: paths and their questions, the day's stops, folios found,
 * residents met, words looked up, evidence opened, and what they wrote. It reads the existing stores and keeps
 * nothing of its own, so each part still lives where it is used.
 */
export interface JournalInput {
  cards: Record<string, Card>;
  visited: string[];
  found: string[];
  residents: number;
  claims: string[];
  terms: string[];
  argument: string;
  answers: Record<string, string>;
  now: number;
}

export interface PathProgress { id: string; title: string; answered: number; remembered: number; total: number }

export interface JournalSummary {
  paths: PathProgress[];
  due: number;
  stops: { visited: number; total: number };
  folios: { id: string; title: string }[];
  folioTotal: number;
  residents: number;
  terms: { id: string; name: string }[];
  claims: { id: string; label: string }[];
  /** Sources behind every claim opened and every term looked up, deduplicated, as citation labels. */
  sources: { label: string; url?: string }[];
  argument: string;
  answers: [string, string][];
  /** Nothing done yet. */
  empty: boolean;
}

const property = (p: string) => p.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase()).trim();
const readable = (id: string) => (id.split(":").pop() ?? id).replaceAll("-", " ");
function subjectName(id: string) {
  return db.places.get(id)?.names?.en ?? db.terms.get(id)?.names.en ?? readable(id);
}

export function journalSummary(i: JournalInput): JournalSummary {
  const paths = PATHS.map((p) => {
    const qs = pathQuestions(p);
    return {
      id: p.id, title: p.title, total: qs.length,
      answered: qs.filter((q) => i.cards[q]).length,
      remembered: qs.filter((q) => (i.cards[q]?.box ?? 0) >= 2).length,
    };
  });
  const folios = FOLIOS.filter((f) => i.found.includes(f.id)).map((f) => ({ id: f.id, title: f.title }));
  const terms = i.terms.map((id) => db.terms.get(id)).filter((t) => !!t).map((t) => ({ id: t!.id, name: t!.names.iast ?? t!.names.en }));
  const claims = i.claims.map((id) => db.claimsById.get(id)).filter((c) => !!c)
    .map((c) => ({ id: c!.id, label: `${subjectName(c!.subject)} · ${property(c!.property)}` }));
  const refs = [
    ...claims.flatMap((c) => db.claimsById.get(c.id)?.evidence ?? []),
    ...terms.flatMap((t) => { const r = db.terms.get(t.id)!; return [...r.excerpts, ...r.claims.flatMap((c) => db.claimsById.get(c)?.evidence ?? [])]; }),
  ];
  const seen = new Set<string>();
  const sources = refs.map(cite).filter((s) => !seen.has(s.label) && !!seen.add(s.label)).map(({ label, url }) => ({ label, url }));
  const answers = Object.entries(i.answers).filter(([, a]) => a.trim()) as [string, string][];
  return {
    paths, due: dueIds(i.cards, i.now).filter((id) => db.questions.has(id)).length,
    stops: { visited: i.visited.filter((s) => (stops as readonly string[]).includes(s)).length, total: stops.length },
    folios, folioTotal: FOLIOS.length, residents: i.residents, terms, claims, sources,
    argument: i.argument.trim(), answers,
    empty: !Object.keys(i.cards).length && !i.visited.length && !folios.length && !i.residents && !terms.length && !claims.length && !i.argument.trim() && !answers.length,
  };
}

/** The whole journal as Markdown, citations included, to keep or hand in. */
export function journalMarkdown(s: JournalSummary, date = new Date()): string {
  const out = [`# Walk Nālandā · journal`, `Exported ${date.toISOString().slice(0, 10)}. An unofficial student project; every record below links to its evidence.`];
  out.push("## Paths", ...s.paths.map((p) => `- ${p.title}: ${p.answered} of ${p.total} questions answered, ${p.remembered} remembered after a gap`));
  out.push(`- A day at Nālandā: ${s.stops.visited} of ${s.stops.total} scenes visited`);
  if (s.folios.length) out.push(`## Folios found (${s.folios.length} of ${s.folioTotal})`, ...s.folios.map((f) => `- ${f.title}`));
  if (s.residents) out.push("## Residents", `Spoke with ${s.residents} resident${s.residents === 1 ? "" : "s"}.`);
  if (s.argument) out.push("## Your argument", s.argument);
  if (s.answers.length) out.push("## Your answers", ...s.answers.map(([q, a]) => `**${q}**\n\n${a}`));
  if (s.terms.length) out.push("## Words looked up", ...s.terms.map((t) => `- ${t.name} (${t.id})`));
  if (s.claims.length) out.push("## Evidence opened", ...s.claims.map((c) => `- ${c.label} (${c.id})`));
  if (s.sources.length) out.push("## Sources", ...s.sources.map((x) => `- ${x.label}${x.url ? ` — ${x.url}` : ""}`));
  return out.join("\n\n") + "\n";
}
