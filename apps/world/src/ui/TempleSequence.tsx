import { useState } from "react";
import { cite } from "../content";
import type { Structure } from "../generate/structures";
import { datedPhases, sectionPhase, sequenceClaim, templeMeasurements as m, templePhases, type TemplePhase, type TempleSelection } from "../generate/templeSection";
import { captureView, recall } from "../scene/FieldVisit";
import { meshHeight } from "../scene/terrain";
import { toWorld } from "../sim/paths";
import { useVisit } from "../sim/visit";
import { useStore } from "../store";

const measure = (n: number) => n.toFixed(2) + " m";
function reading(phase: TemplePhase | 0) {
  if (phase === 0) return "The dating bound you selected places the earliest fabric later than this year.";
  if (phase === 1) return `The brick nucleus measures ${measure(m.core.side)} square. The gold edge marks the broken top in the later report at ${measure(m.core.height)}. The light outline marks the earlier report’s ${measure(m.core.otherHeight)}.`;
  if (phase === 2 || phase === 3 || phase === 4) {
    const f = m.foundations.find((f) => f.phase === phase)!;
    const levels = `The outline measures ${measure(f.width)} east to west and ${measure(f.depth)} north to south. Its level lies ${measure(f.level)} above the nucleus foundation.`;
    return phase === 4 ? levels + ` The red line traces the plain east face for ${measure(m.wall.span)} between corners. Gold marks its ${measure(m.wall.projectionWidth)} central projection and the maximum surviving height of about ${measure(m.wall.heightLimit)}.` : levels;
  }
  if (phase === 5) return `The pale stucco sample lies about ${measure(m.wall.setback)} outside the earlier plain face. Excavators traced the buried face through tunnels. The two façades share a local ground datum for this comparison.`;
  if (phase === 6) return "The lower sample represents paving beside the sixth north platform. The samples use their own vertical datum at the north-east of the section.";
  return `The second paving sample stands about ${measure(m.pavingInterval)} above the sixth. The latest shell also covered the north stair. Its full dimensions remain unresolved.`;
}

export function TempleSequence({ temple }: { temple: Structure }) {
  const active = useVisit((s) => s.templeSelection);
  const [selection, setSelection] = useState<TempleSelection>(active ?? "year");
  const year = useStore((s) => s.year), dating = useStore((s) => s.dating);
  const shown = active ?? selection, phase = sectionPhase(shown, year, dating);
  const data = phase ? templePhases[phase - 1] : null;
  const dates = datedPhases.find((entry) => entry.phase === phase)?.dates;
  const passages = new Set([sequenceClaim, ...(data?.claims ?? [])].flatMap((c) => c.evidence));
  function show(choice: TempleSelection) {
    const current = captureView();
    // Plan view has no walker camera to restore; a return to the plan is still available.
    const before = active === null ? current : useVisit.getState().beforeTemple;
    const selected = sectionPhase(choice, year, dating);
    const spread = choice === "year" || selected >= 4 ? 1 : 0.28;
    const target = toWorld(temple, selected >= 4 || choice === "year" ? 3.5 : 0, 0);
    const eye = toWorld(temple, 15 * spread, -19 * spread);
    const h = meshHeight(temple.x, temple.z), eyeY = h + 13 * spread;
    const dx = target.x - eye.x, dz = target.y - eye.y;
    recall({ year, dating, hour: 11, day: useStore.getState().dayOfYear, place: null,
      eye: [eye.x, eyeY, eye.y], angles: [Math.atan2(h + 0.7 - eyeY, Math.hypot(dx, dz)), Math.atan2(-dx, -dz)] });
    useVisit.setState({ templeSelection: choice, beforeTemple: before });
  }
  function end() {
    const before = useVisit.getState().beforeTemple;
    if (before) recall(before);
    else { useVisit.setState({templeSelection:null, beforeTemple:null, heldView:null}); useStore.setState({mode:"plan"}); }
  }
  return <details className="field-source" open={active !== null || undefined}>
    <summary>Temple 3 · seven building phases</summary>
    <p>Peel back the stūpa at its campus location. Measurements retain their full scale. The alignment of the fragments and their position on today’s ground are illustrative.</p>
    <label>Section to inspect
      <select value={shown} onChange={(event) => {
        const choice: TempleSelection = event.target.value === "year" ? "year" : Number(event.target.value) as TemplePhase;
        setSelection(choice);
        if (active !== null) show(choice);
      }}>
        <option value="year">Follow the selected year</option>
        {templePhases.map((p) => <option key={p.phase} value={p.phase}>{p.phase}. {p.name}</option>)}
      </select>
    </label>
    {shown === "year" && <>
      <p>Follow the latest fabric with a dated anchor, including its predecessors. The later shells have only a relative sequence.</p>
      <label>Historical year · {year} CE<input type="range" min="380" max="2026" value={year}
        onChange={(e) => useStore.getState().setYear(+e.target.value)}/></label>
      <small>Using the {dating} bound of each proposed construction window.</small>
    </>}
    <div aria-live="polite">
      <h3>{data ? data.name : "Before the first dated fabric"}</h3>
      <p>{reading(phase)}</p>
      {phase > 0 && <small>{dates ? `Proposed construction window · ${dates.earliest}–${dates.latest} CE` : "Undated stage in the relative sequence"}</small>}
    </div>
    <div className="field-actions">
      {active === null ? <button onClick={() => show(shown)}>View full-scale section</button>
        : <><button onClick={() => useVisit.setState({panel:null})}>See the full world</button><button onClick={end}>Leave section and return</button></>}
    </div>
    <details><summary>Excavation reports and measurements</summary>
      <p>The drawing uses reported widths and level changes. The short stucco and paving samples have illustrative extents. Ancient crowns and unmeasured elevations are omitted. The recorded measurements await review against the page images.</p>
      {[...passages].map((id) => { const source = cite(id); return <div key={id}><p>{source.text}</p>
        <small>{source.url ? <a href={source.url} target="_blank" rel="noreferrer">{source.label} ↗</a> : source.label}</small></div>; })}
    </details>
  </details>;
}
