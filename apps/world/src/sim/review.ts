import { create } from "zustand";
import { persist } from "zustand/middleware";

/**
 * Spaced review of retrieval questions (a Leitner schedule): a question answered correctly comes back after a longer
 * gap each time; a wrong answer sends it back to the start and it returns within the visit. No streaks, nothing lost
 * for a missed day: a due question simply waits.
 */
export interface Card {
  /** 0 = just missed, 1 … 5 = answered correctly that many times in a row. */
  box: number;
  /** When it is next due (ms since the epoch). */
  due: number;
  right: number;
  wrong: number;
  /** What the learner picked last time, as a choice index in the question's own order. */
  last: number;
}

const MIN = 60_000, DAY = 86_400_000;
/** Gap before the next review, by box. */
export const GAPS = [10 * MIN, DAY, 3 * DAY, 7 * DAY, 21 * DAY, 60 * DAY];

export function schedule(card: Card | undefined, correct: boolean, choice: number, now: number): Card {
  const box = correct ? Math.min(GAPS.length - 1, (card?.box ?? 0) + 1) : 0;
  return {
    box, due: now + GAPS[box], last: choice,
    right: (card?.right ?? 0) + (correct ? 1 : 0),
    wrong: (card?.wrong ?? 0) + (correct ? 0 : 1),
  };
}

export const dueIds = (cards: Record<string, Card>, now: number) =>
  Object.entries(cards).filter(([, c]) => c.due <= now).sort((a, b) => a[1].due - b[1].due).map(([id]) => id);

/** "tomorrow", "in 3 days", "in 10 minutes" */
export function untilText(due: number, now: number) {
  const ms = due - now;
  if (ms <= 0) return "now";
  if (ms < DAY) return ms < 90 * MIN ? `in ${Math.max(1, Math.round(ms / MIN))} minutes` : "later today";
  const days = Math.round(ms / DAY);
  return days === 1 ? "tomorrow" : `in ${days} days`;
}

export const useReview = create<{
  cards: Record<string, Card>;
  /** The review deck is open in the journal. */
  reviewing: boolean;
  /** The study path open in the journal. */
  path: string;
  answer(id: string, correct: boolean, choice: number): void;
}>()(
  persist(
    (set) => ({
      cards: {},
      reviewing: false,
      path: "path:day-680",
      answer: (id, correct, choice) => set((s) => ({ cards: { ...s.cards, [id]: schedule(s.cards[id], correct, choice, Date.now()) } })),
    }),
    { name: "nalanda.review", version: 1, partialize: (s) => ({ cards: s.cards, path: s.path }) },
  ),
);
