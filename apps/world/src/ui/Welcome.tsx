import {firstArrival} from "../sim/arrival";
import { useEffect, useRef } from "react";
import { create } from "zustand";
import type { Certainty } from "@nalanda/schema";
import { CERTAINTY_MEANING } from "@nalanda/schema/certainty";
import { CERT_COLOURS } from "../scene/World";
import { counts } from "../content";
import { useStore } from "../store";

const SEEN = "nalanda.welcomed";
const firstVisit = (() => {
  try {
    // benchmarks and shared research links skip the introduction
    if (firstArrival() || location.search || location.hash) return false;
    return !localStorage.getItem(SEEN);
  } catch { return false; }
})();

/** Whether the introduction is showing. Opens on a first visit; Settings can reopen it. */
export const useWelcome = create<{ open: boolean }>(() => ({ open: firstVisit }));
export const openWelcome = () => useWelcome.setState({ open: true });
function dismiss() {
  try { localStorage.setItem(SEEN, "1"); } catch { /* private mode */ }
  useWelcome.setState({ open: false });
}

/** Swatch plus a pattern letter, so certainty never depends on colour alone. */
export function CertaintyMark({ level }: { level: Certainty }) {
  return <i className="cert-mark" style={{ background: CERT_COLOURS[level] }} aria-hidden="true">{level[0].toUpperCase()}</i>;
}

/**
 * First-run introduction: what this is, how sure the reconstruction is, and how to move.
 * It states only how the experience works; historical content stays in the evidence database.
 */
export function Welcome() {
  const open = useWelcome((s) => s.open);
  const year = useStore((s) => s.year);
  const ref = useRef<HTMLDivElement>(null);
  const start = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!open) return;
    if (document.pointerLockElement) document.exitPointerLock();
    const before = document.activeElement as HTMLElement | null;
    start.current?.focus({ preventScroll: true });
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); dismiss(); return; }
      if (e.key !== "Tab" || !ref.current) return;
      // keep keyboard focus inside the dialog while it is open
      const items = [...ref.current.querySelectorAll<HTMLElement>("button, [href], [tabindex]:not([tabindex='-1'])")];
      const first = items[0], last = items[items.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    };
    // capture, so walking keys and other Escape handlers do not act underneath the dialog
    window.addEventListener("keydown", key, true);
    return () => { window.removeEventListener("keydown", key, true); before?.focus?.({ preventScroll: true }); };
  }, [open]);
  if (!open) return null;
  return (
    <div className="welcome-scrim">
      <div ref={ref} className="welcome" role="dialog" aria-modal="true" aria-labelledby="welcome-title" aria-describedby="welcome-lead">
        <p className="welcome-over">Unofficial student project</p>
        <h2 id="welcome-title">Walk Nālandā</h2>
        <p id="welcome-lead" className="welcome-lead">
          You are standing in a reconstruction of the monastery as it may have looked in {year} CE. Every wall, person and
          line of dialogue is generated from {counts.claims} claims that cite {counts.sources} sources. Each one says how sure it is.
        </p>
        <section aria-labelledby="welcome-cert">
          <h3 id="welcome-cert">How sure is what you see?</h3>
          <ul className="welcome-cert">
            {(Object.keys(CERTAINTY_MEANING) as Certainty[]).map((level) => (
              <li key={level}><CertaintyMark level={level} /><b>{level}</b><span>{CERTAINTY_MEANING[level]}</span></li>
            ))}
          </ul>
          <p className="welcome-note">Traditions without supporting evidence are always labelled <b>legend</b>. Switch to the Evidence view at any time to colour the buildings by certainty.</p>
        </section>
        <section aria-labelledby="welcome-keys">
          <h3 id="welcome-keys">Getting around</h3>
          <dl className="welcome-keys">
            <dt>Drag</dt><dd>look around</dd>
            <dt>W A S D</dt><dd>walk (Shift to run)</dd>
            <dt>Click</dt><dd>read about a person or building</dd>
            <dt>M</dt><dd>map</dd>
            <dt>/ or ⌘K</dt><dd>search places, people, claims and sources</dd>
            <dt>Esc</dt><dd>close what is open</dd>
          </dl>
          <p className="welcome-note">On a touch screen, use the arrows at the bottom. All controls are listed under Settings.</p>
        </section>
        <div className="welcome-actions">
          <button ref={start} className="welcome-primary" onClick={dismiss}>Start walking</button>
          <button onClick={() => { useStore.getState().setMode("evidence"); dismiss(); }}>Show the evidence view</button>
        </div>
      </div>
    </div>
  );
}
