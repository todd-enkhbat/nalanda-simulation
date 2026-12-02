import { useEffect, useId, useMemo, useRef } from "react";
import { db, cite } from "../content";
import { buildStructures, stateAt } from "../generate/structures";
import { captureView, recall } from "../scene/FieldVisit";
import { campusEras, closestEra } from "../sim/campusEras";
import { useVisit } from "../sim/visit";
import { useStore } from "../store";

function EraChoices({ year, choose }: { year: number; choose: (year: number) => void }) {
  return <select aria-label="Visit a turning point"
    value={campusEras.some(era => era.year === year) ? year : ""}
    onChange={event => { if (event.target.value) choose(Number(event.target.value)); }}>
    <option value="">Choose an era</option>
    {campusEras.map(era =>
      <option key={era.year} value={era.year}>{era.year} · {era.title}</option>
    )}
  </select>;
}

/** Keep the entire plan in view while comparing periods, including on a phone. */
export function SurveyControls() {
  const original = useVisit(s => s.surveyReturn);
  const year = useStore(s => s.year);
  const setYear = useStore(s => s.setYear);
  const slider = useRef<HTMLInputElement>(null);
  useEffect(() => { slider.current?.focus({ preventScroll: true }); }, []);
  if (!original) return null;
  return <section className="survey-controls" aria-label="Whole campus timeline">
    <div className="survey-date"><strong>{year} CE</strong>
      <input ref={slider} aria-label="Campus survey year" type="range" min={380} max={2026} step={1}
        value={year} onChange={event => setYear(Number(event.target.value))} />
    </div>
    <EraChoices year={year} choose={setYear} />
    <div className="survey-actions">
      <button onClick={() => useVisit.setState({ panel: "research" })}>Read the evidence</button>
      <button onClick={() => {
        recall(original);
        document.querySelector<HTMLButtonElement>(".mast-date")?.focus({ preventScroll: true });
      }}>Return to your saved viewpoint</button>
    </div>
  </section>;
}

export function CampusTimeline({ change }: { change: (year: number) => void }) {
  const year = useStore(s => s.year), dating = useStore(s => s.dating);
  const mode = useStore(s => s.mode);
  const original = useVisit(s => s.surveyReturn);
  const id = useId();
  const structures = useMemo(buildStructures, []);
  const coverage = { standing: 0, ruin: 0, mound: 0, absent: 0 };
  for (const structure of structures) coverage[stateAt(structure, year, dating).state]++;
  const point = closestEra(year);
  const claim = db.claimsById.get("claim:" + point.claim)!;
  const sources = claim.evidence.map(cite);
  const succession = db.claimsById.get("claim:nalanda-site.building-sequence.beal-1884-siyuki-vol2")!;
  function panorama() {
    if (original) {
      recall(original);
      useVisit.setState({ surveyReturn: null });
      return;
    }
    const v = captureView();
    if (!v) return;
    // View the long axis side-on. Allow a narrow display enough distance for the entire row.
    const distance = Math.max(350, 425 / Math.max(0.45, window.innerWidth / window.innerHeight));
    const eye: [number, number, number] = [40 - distance, distance * 0.7, -212];
    recall({
      ...v, eye, cameraEye: eye, angles: [-Math.atan(0.7), -Math.PI / 2],
      place: null, seated: false, hour: 9.5,
    });
    useVisit.setState({ surveyReturn: v, panel: null });
  }
  function choose(y: number) {
    if (original) useStore.getState().setYear(y);
    else change(y);
  }
  return <div className="campus-time">
    <div className="campus-year"><label htmlFor={id}>Historical year</label><strong>{year} CE</strong></div>
    <input id={id} aria-label="Historical year" type="range" list={id+"-marks"} min={380} max={2026} step="1" value={year} onChange={e=>choose(+e.target.value)} />
    <datalist id={id+"-marks"}>{campusEras.map(e=><option value={e.year} key={e.year} label={e.title}/>)}</datalist>
    <div className="time-limits"><span>380 CE</span><span>2026 CE</span></div>
    <label className="era-choice">Visit a turning point
      <EraChoices year={year} choose={choose} />
    </label>
    <div className="era-record">
      <small>{point.date}{year!==point.year ? " · nearest timeline stop" : ""}</small>
      <h3>{point.title}</h3>
      <p>{point.text}</p>
      <details><summary>Patrons and evidence</summary>
        {point.year <= 640 && <>
          <ol>
            {(succession.value as { builder: string; built: string }[]).map(patron =>
              <li key={patron.builder}><b>{patron.builder}</b> · {patron.built}</li>
            )}
          </ol>
          <p>Xuanzang puts Vajra’s addition to the west. Huili places it to the north. These directions have no secure correspondence to numbered ruins.</p>
          <a href={cite("excerpt:beal-1884-siyuki-vol2.06").url} target="_blank" rel="noreferrer">Xuanzang, book IX, p. 170 ↗</a>
          {" · "}
          <a href={cite("excerpt:beal-1911-life.09").url} target="_blank" rel="noreferrer">Huili, pp. 110–111 ↗</a>
        </>}
        {sources.map((source, i) => <p key={claim.evidence[i]}>
          {source.text}<br/>
          <a href={source.url} target="_blank" rel="noreferrer">{source.label} ↗</a>
        </p>)}
        <small>{claim.certainty} · {claim.status} · {claim.review.state}</small>
      </details>
    </div>
    <p className="era-count">{coverage.standing} standing · {coverage.ruin} exposed ruins · {coverage.mound} mounds in this model</p>
    {mode!=="plan" && <button onClick={panorama}>{original ? "Return to your saved viewpoint" : "See the whole campus"}</button>}
  </div>;
}
