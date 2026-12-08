import { useEffect } from "react";
import { create } from "zustand";

/** Whether the command palette is open, and what it was opened with. Kept tiny: the palette itself loads on demand. */
export const usePalette = create<{ open: boolean; query: string; pin?: string }>(() => ({ open: false, query: "" }));

/** Open the palette; `pin` opens one record's detail (an id in its index) straight away. */
export function openPalette(query = "", pin?: string) {
  if (document.pointerLockElement) document.exitPointerLock();
  usePalette.setState({ open: true, query, pin });
}
export const closePalette = () => usePalette.setState({ open: false });

const typing = (t: EventTarget | null) =>
  t instanceof HTMLElement && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName));

/** `/` or ⌘K / Ctrl+K opens the palette from anywhere except a text field. */
export function usePaletteKeys() {
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const combo = (e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k";
      if (!combo && (e.key !== "/" || typing(e.target) || e.metaKey || e.ctrlKey || e.altKey)) return;
      e.preventDefault();
      if (usePalette.getState().open) closePalette();
      else openPalette();
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
}
