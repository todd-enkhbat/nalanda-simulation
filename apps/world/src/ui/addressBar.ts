import {useJourney} from "../sim/journey";
import {useArrival} from "../sim/arrival";
import { useEffect } from "react";
import { captureView } from "../scene/FieldVisit";
import { decodeView, encodeView, useVisit } from "../sim/visit";
import { usePalette } from "./paletteState";

/**
 * Keeps the address bar in step with where and when you are, so copying the URL at any moment shares this view and
 * a reload returns to it. Uses replaceState (no history entries) about once a second, and starts only after the
 * arrival or an incoming shared view has been applied, so it never overwrites the link you opened.
 */
export function useViewInAddress() {
  useEffect(() => {
    // a claim named by the incoming link stays in the URL while its place is still the one selected
    let claim = decodeView(location.hash)?.claim ?? null;
    let ready = false;
    let last = location.hash.slice(1);
    const tick = setInterval(() => {
      if (!ready) {
        const arrived = performance.getEntriesByName("nalanda-first-walkable").length > 0;
        if (!arrived || useVisit.getState().restore) return;
        ready = true;
      }
      if (useArrival.getState().playing || useJourney.getState().active || usePalette.getState().open) return;
      const v = captureView();
      if (!v) return; // plan view and the manuscript room keep the last walking view
      if (claim && v.place && claim.startsWith(`claim:${v.place.replace(/^place:/, "")}.`)) v.claim = claim;
      else claim = null;
      const hash = encodeView(v);
      if (hash === last) return;
      last = hash;
      history.replaceState(history.state, "", `${location.pathname}${location.search}#${hash}`);
    }, 1000);
    return () => clearInterval(tick);
  }, []);
}
