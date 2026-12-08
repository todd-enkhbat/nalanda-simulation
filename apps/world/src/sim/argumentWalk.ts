import { create } from "zustand";
import { toWorld } from "../generate/placement";
import { buildStructures, standingBounds } from "../generate/structures";
import { STONES, type Choice } from "./argument";
import { useVisit } from "./visit";

/** Where the stones stand: open ground in front of Monastery 4's entrance, beside the inference folio. Our staging. */
export const STONE_PLACE = "place:monastery-4";

/** The four stones in walking order, in world x/z, 2.6 m apart in a line across the approach. */
export function stoneSpots(): { x: number; z: number }[] {
  const s = buildStructures().find((x) => x.id === STONE_PLACE);
  if (!s) return [];
  const bb = standingBounds(s);
  return STONES.map((_, i) => { const p = toWorld(s, bb.min.x - 6, (i - 1.5) * 2.6); return { x: p.x, z: p.y }; });
}

interface Walk {
  open: boolean;
  /** The stone being worked on (0–3), or 4 for the verdict. */
  at: number;
  choice: Choice;
  setAt: (at: number) => void;
  pick: (c: Partial<Choice>) => void;
  start: () => void;
  close: () => void;
}

export const useWalk = create<Walk>((set) => ({
  open: false,
  at: 0,
  choice: {},
  setAt: (at) => set({ at, open: true }),
  pick: (c) => set((s) => ({ choice: { ...s.choice, ...c } })),
  // the card sits where the journal does, so starting a walk closes the journal
  start: () => { useVisit.setState({ panel: null }); set({ open: true, at: 0, choice: {} }); },
  close: () => set({ open: false }),
}));
