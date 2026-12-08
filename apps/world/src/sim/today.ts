import { create } from "zustand";
import { persist } from "zustand/middleware";
import { db } from "../content";
import { PATHS, type Path, type Step } from "./studyPaths";

/**
 * Today at Nālandā: one place, one question and its source passage a day, a few minutes long. The pick rotates
 * through every path question in a fixed order, so all of them come round before any repeats. Sensitive paths, and
 * questions that touch a sensitive event, are left out. A week view counts the days you came; nothing is lost for a day missed.
 */
export interface TodayPick { question: string; path: Path; step: Step }

/** Local calendar day as YYYY-MM-DD. */
export const dayKey = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
/** Whole local days since 1970-01-01. */
const dayNumber = (d: Date) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86_400_000);
/** 1 … 365, for the in-world season. */
export const dayOfYear = (d: Date) => Math.min(365, dayNumber(d) - Math.floor(Date.UTC(d.getFullYear(), 0, 1) / 86_400_000) + 1);

/** A question touches a sensitive event if it is about one, or one of its claims is about or names one. */
export function touchesSensitive(id: string): boolean {
  const q = db.questions.get(id);
  if (!q) return true;
  if (q.about.some((a) => db.sensitive.has(a))) return true;
  return q.claims.some((c) => {
    const claim = db.claimsById.get(c);
    if (!claim) return false;
    const text = JSON.stringify(claim.value ?? "");
    return db.sensitive.has(claim.subject) || [...db.sensitive].some((e) => text.includes(e));
  });
}

/** Every question Today may ask, with the path step it belongs to, in a fixed mixed order. */
export function todayPool(): TodayPick[] {
  const all = PATHS.filter((path) => !path.sensitive).flatMap((path) => path.steps.flatMap((step) => step.questions.map((question) => ({ question, path, step }))))
    .filter((p) => db.questions.has(p.question) && !touchesSensitive(p.question));
  // interleave the paths (a, b, a, b …) so consecutive days alternate between them
  const byPath = PATHS.filter((p) => !p.sensitive).map((p) => all.filter((x) => x.path === p));
  const out: TodayPick[] = [];
  for (let i = 0; out.length < all.length; i++) for (const list of byPath) if (list[i]) out.push(list[i]);
  return out;
}

export function todayPick(d: Date, pool = todayPool()): TodayPick | null {
  return pool.length ? pool[((dayNumber(d) % pool.length) + pool.length) % pool.length] : null;
}

/** The seven days ending today, and whether each was visited. */
export function week(days: string[], d: Date): { key: string; label: string; came: boolean }[] {
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(d.getFullYear(), d.getMonth(), d.getDate() - 6 + i);
    const key = dayKey(day);
    return { key, label: day.toLocaleDateString(undefined, { weekday: "narrow" }), came: days.includes(key) };
  });
}

export const useToday = create<{ days: string[]; came(key: string): void }>()(
  persist(
    (set) => ({
      days: [],
      // keep about two months; enough for the week view and a little history
      came: (key) => set((s) => (s.days.includes(key) ? s : { days: [...s.days, key].slice(-60) })),
    }),
    { name: "nalanda.today", version: 1 },
  ),
);
