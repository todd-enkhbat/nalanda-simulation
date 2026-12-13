import type { Dating } from "./generate/chronology";
import { create } from "zustand";
import { persist, createJSONStorage } from "zustand/middleware";

export type Mode = "reconstruction" | "evidence" | "plan";
/** Clock settings use simulated minutes per real second. */
export const WALKING_CLOCK = 1 / 60;

interface State {
  surveyOutline: boolean;
  surveyStatus: "idle" | "loading" | "ready" | "failed";
  year: number;
  dating: Dating;
  dayOfYear: number;
  hour: number;
  mode: Mode;
  selected: string | null;
  locked: boolean;
  /** Clock: when playing, the hour advances at `speed` game-minutes per real second. */
  playing: boolean;
  speed: number;
  setPlaying: (p: boolean) => void;
  setSpeed: (s: number) => void;
  /** A person picked by clicking (index into the current population). */
  person: number | null;
  sound: boolean;
  setSound: (b: boolean) => void;
  weather: import("./sim/weather").WeatherKind;
  setWeather: (w: import("./sim/weather").WeatherKind) => void;
  /** Floating place labels and the guide panel */
  labels: boolean;
  adaptive: boolean;
  quality: "low" | "medium" | "high";
  view: "first" | "third";
  map: boolean;
  lang: "en" | "sa";
  artifact: string | null;
  folio: string | null;
  found: string[];
  journal: boolean;
  subtitle: { who: string; text: string; sa?: string; src: string } | null;
  guide: boolean;
  setLabels: (b: boolean) => void;
  setGuide: (b: boolean) => void;
  setPerson: (p: number | null) => void;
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

function readFound(): string[] {
  try {
    const found: unknown = JSON.parse(localStorage.getItem("nalanda.found") ?? "[]");
    return Array.isArray(found) ? found.filter((id): id is string => typeof id === "string") : [];
  } catch { return []; }
}

/** Preferences that survive a reload. Position, era, time and camera come from the link or the arrival instead. */
const PERSISTED = ["adaptive", "quality", "sound", "lang", "labels"] as const;

export const useStore = create<State>()(persist((set) => ({
  year: 680,
  dating: "earliest",
  dayOfYear: 100, // a spring morning; saved visits restore their own season
  hour: 8.5,
  surveyOutline: false,
  surveyStatus: "idle",
  mode: "reconstruction",
  selected: null,
  locked: false,
  flying: false,
  playing: true,
  speed: WALKING_CLOCK,
  setPlaying: (playing) => set({ playing }),
  setSpeed: (speed) => set({ speed }),
  person: null,
  sound: true,
  setSound: (sound) => set({ sound }),
  weather: "auto",
  setWeather: (weather) => set({ weather }),
  labels: false,
  adaptive: true,
  quality: typeof navigator !== "undefined" && navigator.hardwareConcurrency >= 8 &&
    typeof matchMedia !== "undefined" && matchMedia("(min-width: 960px) and (pointer: fine)").matches
      ? "medium" : "low",
  view: "first",
  map: false,
  lang: "en",
  artifact: null,
  folio: null,
  found: readFound(),
  journal: false,
  subtitle: null,
  guide: false,
  setLabels: (labels) => set({ labels }),
  setGuide: (guide) => set({ guide }),
  setPerson: (person) => set({ person }),
  setFlying: (flying) => set({ flying }),
  flyTo: null,
  goTo: (x, z) => set((s) => ({ flyTo: { x, z, n: (s.flyTo?.n ?? 0) + 1 }, mode: s.mode === "plan" ? "reconstruction" : s.mode })),
  setYear: (year) => set({ year }),
  setDay: (dayOfYear) => set({ dayOfYear }),
  setHour: (hour) => set({ hour }),
  setMode: (mode) => set({ mode }),
  select: (selected) => set({ selected }),
  setLocked: (locked) => set({ locked }),
}), {
  name: "nalanda.settings",
  version: 1,
  storage: createJSONStorage(() => localStorage),
  merge: (data,defaults)=>{
    const saved=(data??{}) as Partial<State>;
    return {...defaults,...saved,adaptive:saved.adaptive??!saved.quality};
  },
  partialize: (s) => Object.fromEntries(PERSISTED.map((k) => [k, s[k]])) as Partial<State>,
}));
if (import.meta.env.DEV) (window as any).__store = useStore;
