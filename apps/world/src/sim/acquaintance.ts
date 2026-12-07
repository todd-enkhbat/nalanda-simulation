import { create } from "zustand";
import { persist } from "zustand/middleware";

/** What you asked a resident about: the card's three questions. */
export type Asked = "task" | "why" | "next";

interface Met { first: string; last: string; times: number; asked: Asked[] }

/**
 * Residents you have spoken with, keyed by the same identity the journal uses (role, home, resident number, year),
 * so the card can say "you spoke earlier" — the app remembering you, not the resident.
 */
export const useAcquaintance = create<{ met: Record<string, Met>; meet(id: string, at: string): void; ask(id: string, q: Asked): void }>()(
  persist(
    (set) => ({
      met: {},
      meet: (id, at) => set((s) => {
        const m = s.met[id];
        return { met: { ...s.met, [id]: m ? { ...m, last: at, times: m.times + 1 } : { first: at, last: at, times: 1, asked: [] } } };
      }),
      ask: (id, q) => set((s) => {
        const m = s.met[id];
        if (!m || m.asked.includes(q)) return s;
        return { met: { ...s.met, [id]: { ...m, asked: [...m.asked, q] } } };
      }),
    }),
    { name: "nalanda.residents-met", version: 1 },
  ),
);
