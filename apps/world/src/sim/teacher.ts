import { presence } from "@nalanda/timeline";
import type { Claim } from "@nalanda/schema";

/** The anonymous teacher can point to passages about the resident's day. Topic words
 * index the original witnesses. Only dated, accepted, reviewed claims can answer. */
const topics = [
  ["bathing bath bathe pools water washing cloth gong signal morning", "daily-routine-c690.bathing-time.takakusu-1896-yijing", "takakusu-1896-yijing.16"],
  ["sweep sweeping clean courtyard duty serve teacher pupil chores", "upadhyaya.duties.takakusu-1896-yijing", "takakusu-1896-yijing.34"],
  ["clock clepsydra time tell bowl drum hours noon conch", "daily-routine-c690.timekeeping.takakusu-1896-yijing", "takakusu-1896-yijing.21"],
  ["food meal eat lunch meals noon eating hungry", "daily-routine-c690.meal-time.takakusu-1896-yijing", "takakusu-1896-yijing.22"],
  ["chant chanting procession twilight evening flowers incense precentor", "daily-routine-c690.chanting-time.takakusu-1896-yijing", "takakusu-1896-yijing.28"],
  ["education grammar learn reading primer siddham study young student age", "student.education-stages.takakusu-1896-yijing", "takakusu-1896-yijing.31"],
  ["classes lecture teaching seats pulpit lectures", "nalanda-site.lectures-per-day.beal-1911-life", "beal-1911-life.14"],
  ["study learned subjects logic medicine curriculum grammar dialectic", "nalanda-site.curriculum.beal-1911-life", "beal-1911-life.13"],
  ["room rooms residence assigned assign accommodation living sleep cell", "daily-routine-c690.room-assignment.takakusu-1896-yijing", "takakusu-1896-yijing.12"],
  ["teeth brush twig toothbrush chewing toothwood hygiene", "daily-routine-c690.tooth-cleaning.takakusu-1896-yijing", "takakusu-1896-yijing.toothwood"],
] as const;

export interface SavedQuestion { question: string; year: number }
export const questionLimit = 250;
export function isSavedQuestion(value: unknown): value is SavedQuestion {
  const item = value as Partial<SavedQuestion> | null;
  return !!item && typeof item.question === "string" && item.question.trim().length > 0 &&
    item.question.length <= questionLimit && Number.isInteger(item.year) && item.year! >= 380 && item.year! <= 2026;
}

export function teacherReading(question: string, year: number, claims: ReadonlyMap<string, Claim>) {
  const askedYear = question.match(/\b(\d{3,4})\s*(?:CE|AD)\b/i);
  if (askedYear && Number(askedYear[1]) !== year) return { kind: "no-match" } as const;
  const tokens = new Set(question.slice(0, questionLimit).toLowerCase().normalize("NFD")
    .replace(/\p{M}/gu, "").split(/[^a-z]+/).filter(Boolean));
  for (const token of [...tokens]) if (token.endsWith("s")) tokens.add(token.slice(0, -1));
  const matches = topics.flatMap(([terms, id, passage]) => {
    const claim = claims.get(`claim:${id}`);
    const excerpt = `excerpt:${passage}`;
    if (!claim?.valid || presence(claim.valid, year) === 0 || claim.status !== "accepted" || !claim.evidence.includes(excerpt)) return [];
    const score = terms.split(" ").filter(term => tokens.has(term)).length;
    return score ? [{ claim, excerpt, score }] : [];
  }).sort((a, b) => b.score - a.score || a.claim.id.localeCompare(b.claim.id));
  const match = matches[0];
  if (!match) return { kind: "no-match" } as const;
  return { kind: match.claim.review.state === "draft" ? "draft" : "reviewed", claim: match.claim, excerpt: match.excerpt } as const;
}
