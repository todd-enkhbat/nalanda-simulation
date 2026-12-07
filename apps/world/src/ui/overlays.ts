import { useEffect } from "react";
import { useStore } from "../store";

/**
 * One Escape for every card: closes the topmost open overlay. Panels and pop-outs that handle Escape themselves
 * (the workspace sheet, Settings, the resident card, the introduction) mark the event handled, and this yields to them.
 * Order is top of the stack first.
 */
const CARDS = [
  { open: () => !!useStore.getState().folio, close: () => useStore.setState({ folio: null }) },
  { open: () => !!useStore.getState().artifact, close: () => useStore.setState({ artifact: null }) },
  { open: () => !!useStore.getState().selected, close: () => useStore.getState().select(null) },
  { open: () => useStore.getState().guide, close: () => useStore.getState().setGuide(false) },
  { open: () => useStore.getState().map, close: () => useStore.setState({ map: false }) },
  { open: () => useStore.getState().journal, close: () => useStore.setState({ journal: false }) },
];

export function closeTopOverlay() {
  const top = CARDS.find((c) => c.open());
  top?.close();
  return !!top;
}

export function useEscapeCloses() {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // let handlers registered after this one run first, then act only if none of them took the key
      setTimeout(() => { if (!e.defaultPrevented) closeTopOverlay(); });
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
}
