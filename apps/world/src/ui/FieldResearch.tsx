import { openStudy } from "../study/state";
import { related,relatedModel } from "../study/rooms";
import {objectNotes} from "../sim/objectNotes";
import {useEvening,facingView} from "../sim/evening";
import {EvidenceLeaf,visitEvening} from "./EveningWalk";
import { MuseumStudies } from "./MuseumStudies";
import { FieldNotebook } from "./FieldNotebook";
import { StudyCatalogue } from "./StudyCatalogue";
import { useMemo, useState } from "react";
import { db, counts } from "../content";
import { buildStructures, stateAt } from "../generate/structures";
import { captureView, recall } from "../scene/FieldVisit";
import { useVisit, encodeView } from "../sim/visit";
import { useStore } from "../store";
import { TranslationCompare } from "./TranslationCompare";
import { SourceIndex } from "./SourceIndex";
import { InstitutionalLife } from "./InstitutionalLife";
import { LibraryTradition } from "./LibraryTradition";
import { ExcavationPlate } from "./ExcavationPlate";
import { TempleSequence } from "./TempleSequence";
import { GroveTrial } from "./GroveTrial";
import { MangoEvidence } from "./MangoEvidence";
import { Presentation } from "./Presentation";
import { CoverageMap } from "./CoverageMap";
import { RoomCatalogue } from "./RoomCatalogue";
import { CampusTimeline } from "./CampusTimeline";
import { DatingControl } from "./DatingControl";
import { SurveyOverlay } from "./SurveyOverlay";
import { OfflineEdition } from "./OfflineEdition";
import { ManuscriptWitness } from "./ManuscriptWitness";
import { SourceNote } from "./StudentDay";
import { DeclineInquiry } from "./DeclineInquiry";
import { ClaimExplorer } from "./ClaimExplorer";
import { DatasetDownloads } from "./DatasetDownloads";
import { MethodPage } from "./MethodPage";

const section = db.claims.find(
  (c) =>
    c.id ===
    "claim:monastery-4.phase-level-height-court-pavements.asi-ar-1923-24",
)!;
const depths = [
  0,
  ...(section.value as { belowTopConcrete_ft: number[] }).belowTopConcrete_ft,
];

export function FieldResearch() {
  const dating = useStore((s) => s.dating);
  const year = useStore((s) => s.year),
    setYear = useStore((s) => s.setYear);
  const pin = useVisit((s) => s.pin),
    sectionDepth = useVisit((s) => s.sectionDepth);
  const [message, setMessage] = useState("");
  const [url, setUrl] = useState("");
  const [place, setPlace] = useState("place:monastery-4");
  const feature=useEvening(s=>s.feature);
  const structures = useMemo(buildStructures, []);
  const sectionBuilding = structures.find((s) => s.id === "place:monastery-4")!;
  const building = structures.find((s) => s.id === place)!;
  const phase = stateAt(building, year, dating);
  const entry = db.layout.structures.find((s) => s.id === place);
  const share = async () => {
    const v = captureView();
    if (!v) {
      setMessage("Enter walking view to share a viewpoint.");
      return;
    }
    const link = new URL(location.href);
    link.hash = encodeView(v);
    setUrl(link.href);
    try {
      await navigator.clipboard.writeText(link.href);
      setMessage("View link copied.");
    } catch {
      setMessage("Select and copy the view link below.");
    }
  };
  function compare(value: number) {
    const v = pin ?? captureView();
    if (!v) return;
    useVisit.setState({ pin: v });
    recall({ ...v, year: value, place: null });
  }
  return (
    <>
      <div className="field-kicker">Research workspace</div>
      <h2>Read the landscape</h2>
      {feature && <section className="field-article"><h3>{objectNotes[feature][0]}</h3><p>{objectNotes[feature][1]}</p>
        <EvidenceLeaf id={"claim:"+objectNotes[feature][2]}/>
        <div className="field-actions"><button onClick={()=>openStudy(related[feature],"object",relatedModel[feature])}>Examine in study rooms</button>
        <button onClick={()=>useEvening.setState({feature:null})}>Close object note</button></div></section>}
      <ClaimExplorer />
      <DatasetDownloads />
      <MethodPage />
      <DeclineInquiry />
      <FieldNotebook />
      <MuseumStudies />
      <section className="field-article">
        <h3>A place through time</h3>
        <CampusTimeline change={y => pin ? compare(y) : setYear(y)} />
        <div className="field-actions">
          <button
            onClick={() => {
              const v = captureView();
              if (v) {
                useVisit.setState({ pin: v });
                setMessage("Viewpoint pinned.");
              }
            }}
          >
            Pin this view
          </button>
          {pin && (
            <button onClick={() => recall(pin)}>Return to {pin.year} CE</button>
          )}
          <button onClick={share}>Share view</button>
        </div>
        <DatingControl />
        <a href={import.meta.env.BASE_URL + "comparison/index.html"} target="_blank" rel="noreferrer">
          Compare the shrine, library and student walk ↗
        </a>
        {url && (
          <input
            aria-label="View link"
            readOnly
            value={url}
            onFocus={(e) => e.target.select()}
          />
        )}
        <output>{message}</output>
      </section>
      <section className="field-article">
        <div className="field-kicker">Monastery 4 · excavation section</div>
        <h3>Under the courtyard</h3>
        <p>
          Excavators found four pavements in the north-east test pit. Select a
          measured depth to see its plane through the court. The extended
          surface illustrates the measurement.
        </p>
        <div className="strata">
          {depths.map((ft) => (
            <button
              key={ft}
              aria-pressed={sectionDepth === ft * 0.3048}
              onClick={() => {
                const v = pin ?? captureView();
                if (v) useVisit.setState({ pin: v });
                // Preserve the exact teaching seat if the observer is in this building.
                const plan = sectionBuilding.plan!;
                const dx = (v?.eye[0] ?? Infinity) - sectionBuilding.x;
                const dz = (v?.eye[2] ?? Infinity) - sectionBuilding.z;
                const angle = sectionBuilding.rot * Math.PI / 180;
                const west = dx * Math.cos(angle) - dz * Math.sin(angle);
                const north = dx * Math.sin(angle) + dz * Math.cos(angle);
                if (v && Math.abs(west) <= plan.ring.x + plan.cellDepth && Math.abs(north) <= plan.ring.z + plan.cellDepth) {
                  recall({ ...v, year: 1924, place: null });
                } else {
                  useVisit.setState({ travel: { stop: "lesson" }, restore: null, heldView: null, seated: false });
                  useStore.setState({ year: 1924, hour: 10, playing: false, mode: "reconstruction", view: "first", flying: false });
                }
                useVisit.setState({ sectionDepth: ft * 0.3048, templeSelection: null, beforeTemple: null });
              }}
            >
              <span>{ft === 0 ? "Upper concrete" : "Brick paving"}</span>
              <i />
              <b>
                {ft ? "−" : ""}
                {ft} ft
              </b>
            </button>
          ))}
        </div>
        {sectionDepth !== null && (
          <button onClick={() => useVisit.setState({ sectionDepth: null })}>
            Hide section plane
          </button>
        )}
        <SourceNote id={section.evidence[0]} />
        <ExcavationPlate />
      </section>
      <TempleSequence temple={structures.find((s) => s.id === "place:temple-3")!}/>
      <details className="field-source">
        <summary>Campus coverage · {structures.length} structures</summary>
        <CoverageMap structures={structures} year={year} dating={dating} selected={place} choose={setPlace}/>
        <label>
          Building{" "}
          <select value={place} onChange={(e) => setPlace(e.target.value)}>
            {structures.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <p>
          {building.name} · {phase.state} in {year} CE.{" "}
          {building.plan
            ? building.plan.doors.length +
              " generated cell entrances per modeled floor."
            : "No residential cell plan."}
        </p>
        <button onClick={()=>{
          const p=building.plan, temple=building.templeAccess;
          const x=p?p.front-4:temple?0:building.id==="place:temple-2"?16:27;
          const z=p?-.5:temple?temple.northZ-temple.thresholdRun-3:-5;
          const v=facingView(building,x,z,1.6,0,0);
          recall({...v,year,dating,hour:useStore.getState().hour,day:useStore.getState().dayOfYear,place:null});
          useVisit.setState({panel:null});
        }}>View the approach at this date</button>
        <RoomCatalogue
          key={place}
          building={building}
          standing={phase.state === "standing"}
        />
        <p>
          Identification · {entry?.identification.certainty}. {entry?.identification.reasoning} Construction dating is{" "}
          {building.built.certainty}. {building.built.basis}
        </p>
        <button
          onClick={() => {
            useVisit.setState({ panel: null });
            useStore.getState().select(place);
          }}
        >
          Examine building evidence
        </button>
      </details>
      <details className="field-source">
        <summary>Library and manuscript witnesses</summary>
        <LibraryTradition />
        <p>
          The reading verandah is an interpretive setting. The location, plan,
          and elevation of the library named in later accounts remain unresolved
          here.
        </p>
        {[
          "claim:nalanda-site.institutional-seals.sastri-1942-epigraphy",
          "claim:nalanda-site.manuscript-witness.weissenborn-2012-publisher",
        ].map((id) => {
          const witness = db.claimsById.get(id);
          if (!witness) return null;
          return (
            <div key={id}>
              <p>{String(witness.value)}</p>
              <small>
                {witness.certainty} · {witness.review.state}
              </small>
              <p>{witness.note}</p>
              <SourceNote id={witness.evidence[0]} />
            </div>
          );
        })}
      </details>
      <SurveyOverlay />
      <ManuscriptWitness />
      <InstitutionalLife />
      <StudyCatalogue lineage />
      <TranslationCompare />
      <SourceIndex />
      <GroveTrial />
      <MangoEvidence />
      <button onClick={()=>visitEvening()}>Begin the evening walk</button>
      <details className="field-source"><summary>Pools and river courses</summary>
        <p>The western bathing bank is an illustrative outline. The other five water outlines come from present-day mapping. Walk around a bank to compare the dry margin, landing and vegetation.</p>
        <EvidenceLeaf id="claim:nalanda-site.regional-drainage.chatterjee-saha-2025"/>
        <EvidenceLeaf id="claim:nalanda-site.pool-count.takakusu-1896-yijing"/>
      </details>
      <Presentation />
      <OfflineEdition />
      <p className="field-muted">
        {counts.sources} catalog records · {counts.excerpts} excerpts ·{" "}
        {counts.claims} claims. Review status is distinct from certainty.
      </p>
    </>
  );
}
