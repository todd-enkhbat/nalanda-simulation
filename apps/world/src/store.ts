import { create } from "zustand";

export type Mode = "reconstruction" | "evidence" | "plan";

interface State {
  year: number;
  dayOfYear: number;
  hour: number;
  mode: Mode;
  selected: string | null;
  locked: boolean;
  /** Free flight (no gravity/collision) vs walking on the ground. */
  flying: boolean;
  setFlying: (f: boolean) => void;
  /** One-shot camera jump request (world x,z of a structure). */
  flyTo: { x: number; z: number; n: number } | null;
  goTo: (x: number, z: number) => void;
  setYear: (y: number) => void;
  setDay: (d: number) => void;
  setHour: (h: number) => void;
  setMode: (m: Mode) => void;
  select: (id: string | null) => void;
  setLocked: (l: boolean) => void;
}

export const useStore = create<State>((set) => ({
  year: 650,
  dayOfYear: 40, // early February: dry season, clear light
  hour: 8.5,
  mode: "reconstruction",
  selected: null,
  locked: false,
  flying: false,
  setFlying: (flying) => set({ flying }),
  flyTo: null,
  goTo: (x, z) => set((s) => ({ flyTo: { x, z, n: (s.flyTo?.n ?? 0) + 1 }, mode: s.mode === "plan" ? "reconstruction" : s.mode })),
  setYear: (year) => set({ year }),
  setDay: (dayOfYear) => set({ dayOfYear }),
  setHour: (hour) => set({ hour }),
  setMode: (mode) => set({ mode }),
  select: (selected) => set({ selected }),
  setLocked: (locked) => set({ locked }),
}));
