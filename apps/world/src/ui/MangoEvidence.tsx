import { useEffect, useRef } from "react";
import { formatSpan, presence } from "@nalanda/timeline";
import { cite, db } from "../content";
import { recall } from "../scene/FieldVisit";
import { meshHeight } from "../scene/terrain";
import { mangoFormClaim, mangoGroveClaim } from "../sim/plants";
import { useVisit } from "../sim/visit";
import { useStore } from "../store";

export function MangoEvidence() {
  const details = useRef<HTMLDetailsElement>(null);
  const picked = useVisit(s => s.treeInspection);
  const anchor = useVisit(s => s.groveAnchor);
  const year = useStore(s => s.year);
  const grove = db.claimsById.get(mangoGroveClaim);
  const form = db.claimsById.get(mangoFormClaim);
  useEffect(() => {
    if (!picked || !details.current) return;
    details.current.open = true;
    const frame = requestAnimationFrame(() => {
      details.current?.querySelector("summary")?.focus({ preventScroll: true });
      details.current?.scrollIntoView({ block: "start" });
    });
    return () => cancelAnimationFrame(frame);
  }, [picked]);
  if (!grove || !form) return null;
  const historical = cite(grove.evidence[0]);
  const botanical = cite(form.evidence[0]);
  function visit() {
    if (!anchor) return;
    const state = useStore.getState();
    const { x, z } = anchor;
    recall({
      eye: [x, meshHeight(x, z + 6) + 1.6, z + 6], angles: [0.1, 0],
      year: state.year, hour: state.hour, day: state.dayOfYear, dating: state.dating, place: null,
    });
    useVisit.setState({ panel: null, treeInspection: null });
  }
  return <details className="field-source" ref={details}>
    <summary>Inspect a mango tree</summary>
    {picked && <p role="status">Selected tree · model coordinates {picked.x.toFixed(1)}, {picked.z.toFixed(1)} m · {picked.year} CE.</p>}
    <h3>The grove in the historical account</h3>
    <p>{(grove.value as { groves: string }).groves}. The passage gives no tree positions, orchard spacing or individual ages.</p>
    <small>{grove.certainty} · {grove.review.state}{grove.valid && <> · {formatSpan(grove.valid)} CE{presence(grove.valid, year) === 0 && " · comparison from another period"}</>}</small>
    <p><a href={historical.url} target="_blank" rel="noreferrer">{historical.label} ↗</a></p>
    <h3>How the tree was drawn</h3>
    <p>{botanical.text}</p>
    <small>Modern botanical comparison · {form.certainty} · {form.review.state}</small>
    <p><a href={botanical.url} target="_blank" rel="noreferrer">{botanical.label} ↗</a></p>
    <p>The branch pattern and leaf clusters are generated for this individual. Click its trunk or crown from nearby, or face it and press E, to inspect the same evidence in the world.</p>
    {anchor && <button onClick={visit}>Stand beside a model mango</button>}
  </details>;
}
