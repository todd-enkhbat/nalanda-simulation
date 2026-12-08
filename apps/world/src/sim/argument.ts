import { db } from "../content";

/**
 * Walk the argument: a rule engine for the Nyāyapraveśa's proof. It holds no logic of its own about sound, pots or
 * space: what each thing is (produced, knowable …), the three marks of a good reason and the kinds of false reason
 * are read from claims in content/. The code only applies the marks to what the visitor chose. No model speaks.
 */
const C = {
  members: "claim:nyayapravesa.members.dsbc-nyayapravesaka",
  marks: "claim:nyayapravesa.three-marks.dsbc-nyayapravesaka",
  faults: "claim:nyayapravesa.false-reasons.dsbc-nyayapravesaka",
  table: "claim:nyayapravesa.example-properties.dsbc-nyayapravesaka",
} as const;
export const ARGUMENT_CLAIMS = Object.values(C);

interface Members { subject: string; property: string; reason: string; similar: string; dissimilar: string; statements: Record<"thesis" | "reason" | "similar" | "dissimilar", string> }
export interface Mark { id: string; name: string; text: string }
export interface Fault { id: string; name: string; en: string; fails: string[]; example: string }
interface Table { labels: Record<string, string>; things: Record<string, Record<string, boolean>> }

const value = <T,>(id: string) => db.claimsById.get(id)?.value as T;
export const members = () => value<Members>(C.members);
export const marks = () => value<{ marks: Mark[]; similar: string; dissimilar: string }>(C.marks);
export const faults = () => value<Fault[]>(C.faults);
const table = () => value<Table>(C.table);
export const label = (k: string) => table().labels[k] ?? k;

/** What the visitor has set down at each stone. `holds`: true for "S is P", false for "S is not P" (permanent). */
export interface Choice { holds?: boolean; reason?: string; similar?: string; dissimilar?: string }

/** The things a thesis may be about, other than its subject, and the reasons on offer: everything the table knows. */
export function options() {
  const t = table(), m = members();
  const others = Object.keys(t.things).filter((k) => k !== m.subject);
  const reasons = [...new Set(Object.values(t.things).flatMap((p) => Object.keys(p)))].filter((k) => k !== m.property);
  return { subject: m.subject, property: m.property, others, reasons };
}

/** true, false, or null when the sources do not say. */
const has = (thing: string, prop: string): boolean | null => table().things[thing]?.[prop] ?? null;
/** Does this thing have what is to be proved (P, or not-P for a negative thesis)? */
const proves = (thing: string, holds: boolean) => { const v = has(thing, members().property); return v === null ? null : v === holds; };

export interface Verdict {
  /** Each mark: kept, broken, or null when the sources do not settle it. */
  marks: { mark: Mark; ok: boolean | null }[];
  fault?: Fault;
  valid: boolean;
  /** Were the two examples put in the right places? */
  similarOk: boolean | null;
  dissimilarOk: boolean | null;
  /** The treatise's own proof, chosen exactly. */
  textbook: boolean;
}

export function judge(c: Required<Pick<Choice, "holds" | "reason">> & Choice): Verdict {
  const { subject, others } = options();
  const similar = others.filter((x) => proves(x, c.holds) === true);
  const dissimilar = others.filter((x) => proves(x, c.holds) === false);
  const inSubject = has(subject, c.reason);
  const sims = similar.map((x) => has(x, c.reason));
  const dis = dissimilar.map((x) => has(x, c.reason));
  const inSimilar = sims.some((v) => v === true) ? true : sims.every((v) => v === false) ? false : null;
  const absentDissimilar = dis.every((v) => v === false) ? true : dis.some((v) => v === true) ? false : null;
  const ok: Record<string, boolean | null> = { "in-subject": inSubject, "in-similar": inSimilar, "absent-dissimilar": absentDissimilar };
  const ms = marks().marks.map((mark) => ({ mark, ok: ok[mark.id] ?? null }));
  const broken = new Set(ms.filter((m) => m.ok === false).map((m) => m.mark.id));
  // the false reason whose broken marks are exactly these; failing that, the first whose marks are all broken
  const fs = faults();
  const fault = broken.size
    ? fs.find((f) => f.fails.length === broken.size && f.fails.every((x) => broken.has(x))) ?? fs.find((f) => f.fails.every((x) => broken.has(x)))
    : undefined;
  const check = (x: string | undefined, want: boolean) => (x === undefined ? null : proves(x, c.holds) === want && has(x, c.reason) === want);
  const m = members();
  return {
    marks: ms, fault, valid: ms.every((x) => x.ok === true),
    similarOk: check(c.similar, true), dissimilarOk: check(c.dissimilar, false),
    textbook: c.holds && c.reason === m.reason && c.similar === m.similar && c.dissimilar === m.dissimilar,
  };
}

/** The four stones, in walking order. */
export const STONES = ["thesis", "reason", "similar", "dissimilar"] as const;
export type Stone = (typeof STONES)[number];
