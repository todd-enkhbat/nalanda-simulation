import scan from "../../public/splats/ruins-today.json";
import { useVisit } from "../sim/visit";
import { useStore } from "../store";

export function SurveyComparison() {
  const year = useStore(s => s.year);
  const status = useStore(s => s.surveyStatus);
  const outline = useStore(s => s.surveyOutline);
  function compare(next: number) {
    useVisit.setState({templeSelection:null});
    useStore.setState({ year: next, mode: "reconstruction" });
  }
  return <section><h3>Temple 3 through the camera</h3>
    <div className="field-actions">
      <button aria-pressed={year === 650} onClick={() => compare(650)}>Reconstruction · 650 CE</button>
      <button aria-pressed={year === scan.surveyYear} onClick={() => compare(scan.surveyYear)}>Photographed ruins · {scan.surveyYear}</button>
    </div>
    {year === scan.surveyYear && status !== "ready" && <p role="status">{status === "failed" ? "The capture could not load. The modeled ruin is visible." : "Loading the photographed ruins…"}</p>}
    <p>The reconstruction combines the excavated plan with inferred upper fabric. The photographs record surviving surfaces. {scan.dateBasis} {scan.registration}</p>
    <label><input type="checkbox" checked={outline} onChange={e => useStore.setState({surveyOutline:e.target.checked})}/> Trace the two towers and north stair from the ASI plates</label>
    <p><a href={import.meta.env.BASE_URL + scan.credits} target="_blank" rel="noreferrer">Photographs, creators and licences</a></p>
  </section>;
}
