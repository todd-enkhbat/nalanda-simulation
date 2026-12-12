import type { useStore } from "../store";

type Quality = ReturnType<typeof useStore.getState>["quality"];
const tiers: Quality[] = ["low", "medium", "high"];
export function frameBudget() {
  let seconds = 0,
    frames = 0,
    slow = 0,
    fast = 0,
    recovery = false;
  // Require sustained pressure. Avoid shuffling assets in response to
  // a single compile or when switching back from another browser tab.
  return (dt: number, current: Quality, ceiling: Quality): Quality => {
    if (dt <= 0 || dt > 1) return current;
    seconds += dt;
    frames++;
    if (seconds < 3) return current;
    const fps = frames / seconds;
    frames = seconds = 0;
    slow = fps < 29 ? slow + 1 : 0;
    fast = fps > 54 ? fast + 1 : 0;
    const index = tiers.indexOf(current);
    if (slow >= 2 && index > 0) {
      slow = 0;
      recovery = true;
      return tiers[index - 1];
    }
    if (fast >= (recovery ? 10 : 4) && index < tiers.indexOf(ceiling)) {
      fast = 0;
      return tiers[index + 1];
    }
    return current;
  };
}
