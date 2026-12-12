import { create } from "zustand";
import { useStore, WALKING_CLOCK } from "../store";
import { useVisit } from "./visit";
import { visitTempleCourt } from "./templeArrival";

export const useArrival = create(() => ({ playing: false, ready: false }));
export function firstArrival() {
  try {
    return (
      !location.search &&
      !location.hash &&
      !localStorage.getItem("nalanda.welcomed") &&
      !matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  } catch {
    return false;
  }
}
export function arrive() {
  visitTempleCourt();
  useStore.setState({ hour: 7, dayOfYear: 235, weather: "mist", playing: false });
  useVisit.setState({ restore: null });
  useArrival.setState({ playing: true, ready: false });
}
export function finishArrival() {
  if (!useArrival.getState().playing) return;
  try {
    localStorage.setItem("nalanda.welcomed", "1");
  } catch {
    /* private browsing */
  }
  useArrival.setState({ playing: false, ready: false });
  useStore.setState({ playing: true, speed: WALKING_CLOCK });
}
