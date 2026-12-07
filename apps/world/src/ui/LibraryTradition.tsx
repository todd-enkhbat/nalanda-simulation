import { useState } from "react";
import { cite, db } from "../content";
import "./library-tradition.css";
import { enterArchive } from "../library/roomPlan";

interface LibraryBuilding {
  name: string;
  reportedStoreys?: number;
  reportedTexts?: string[];
}

const record = db.claimsById.get("claim:nalanda-site.library-tradition.sastri-1942-epigraphy");

export function LibraryTradition() {
  const [selection, select] = useState<number>();
  const [separate, setSeparate] = useState(false);
  if (!record) return <p>The library tradition is unavailable in this edition.</p>;
  const { collection, buildings } = record.value as { collection: string; buildings: LibraryBuilding[] };
  const building = buildings[selection ?? buildings.findIndex(b => b.reportedStoreys)] ?? buildings[0];
  const storeys = building.reportedStoreys;
  const passage = cite(record.evidence[0]);
  return <section className="library-tradition" aria-label="Library tradition">
    <h3>{collection} in the Tibetan accounts</h3>
    <button className="field-primary" onClick={enterArchive}>Enter the manuscript room</button>
    <p>Sastri retells a tradition that names three library buildings. Select a name to see what the account preserves about it.</p>
    <div className="field-actions" role="group" aria-label="Choose a library building">
      {buildings.map((b, i) =>
        <button key={b.name} type="button" aria-pressed={building === b} onClick={() => select(i)}>{b.name}</button>,
      )}
    </div>
    <figure>
      <div className="library-model" aria-hidden="true">
        {storeys
          ? Array.from({ length: storeys }, (_, i) => <span className="library-plane" key={i}
              style={{ bottom: 18 + i * (separate ? 14 : 8), zIndex: i + 1 }} />)
          : <span className="library-unknown">?</span>}
      </div>
      <figcaption aria-live="polite">
        <strong>{building.name}</strong>
        {storeys ? <> · {storeys} storeys in the tradition</> : <> · storey count unrecorded</>}
      </figcaption>
    </figure>
    {storeys && <button type="button" aria-pressed={separate} onClick={() => setSeparate(!separate)}>Separate the storeys</button>}
    <p>{building.reportedTexts
      ? <>Works assigned here include <i>{building.reportedTexts.join(" and ")}</i>. The account gives no floor assignments.</>
      : <>Sastri gives this building’s name. Its contents and elevation remain open questions.</>}</p>
    <small>Literary tradition · {record.status} · {record.certainty} · {record.review.state}</small>
    <p>The diagram counts the reported levels. Its width and floor spacing are illustrative. Sastri leaves the identification of Ratnodadhi with excavated remains unresolved.</p>
    <details className="field-source">
      <summary>Read the library evidence</summary>
      <p>{passage.text}</p>
      <small>{passage.label}</small>
      <p><a href="https://zenodo.org/records/3363927/files/Sastri%201942.pdf#page=16" target="_blank" rel="noreferrer">See the printed pages ↗</a>{" · "}
        <a href="https://indike.org/pramana/inp.archaeology.masi.66.c5#c5.35" target="_blank" rel="noreferrer">Read the transcription ↗</a></p>
    </details>
  </section>;
}
