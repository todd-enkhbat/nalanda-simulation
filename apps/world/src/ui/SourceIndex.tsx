import { useState } from "react";
import { cite, db } from "../content";
import { useStore } from "../store";
import { useVisit } from "../sim/visit";
import { ACTIVITIES } from "../sim/activities";
import { bibliography, bibliographyEdition, corrections } from "../sim/bibliography";

const sources = [...db.sources.values()].sort((a, b) => a.citation.title.localeCompare(b.citation.title));
const activities = Object.entries(ACTIVITIES);
const references = (id: string) => db.excerpts.get(id)?.source ?? id;
const readable = (id: string) => id.split(":").pop()?.replaceAll("-", " ");

export function SourceIndex() {
  const [sourceId, choose] = useState("");
  const [downloadName, setDownloadName] = useState("");
  const source = db.sources.get(sourceId);
  const matching = source ? db.claims.filter((c) =>
    [...c.evidence, ...c.alternatives.flatMap((alt) => alt.evidence)].some((id) => references(id) === sourceId)) : [];
  function download() {
    const file = bibliography(db.sources.values(), db.excerpts.values(), db.claims);
    const url = URL.createObjectURL(new Blob([file.text], { type: "text/plain;charset=utf-8" }));
    const link = document.createElement("a");
    link.href = url;
    link.download = file.filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    setDownloadName(file.filename);
  }

  return (
    <details className="field-source evidence">
      <summary>Research library · {sources.length} sources</summary>
      <p>Bibliography edition {bibliographyEdition}. The text download includes publication details, passage locators, linked claims, access records and reuse terms.</p>
      <button onClick={download}>Download bibliography (.txt)</button>
      {downloadName && <p role="status" style={{ overflowWrap: "anywhere" }}>Prepared {downloadName}</p>}
      <details className="field-source">
        <summary>Correction record · {corrections.length} entries</summary>
        {corrections.map(entry => <article key={entry.id}>
          <h3>{entry.title}</h3>
          <small><time dateTime={entry.date}>{entry.date}</time></small>
          <p><strong>Earlier edition. </strong>{entry.previous}</p>
          <p>{entry.revision}</p>
          <ul>{entry.evidence.map(id => {
            const source = cite(id);
            return <li key={id}>{source.url ? <a href={source.url} target="_blank" rel="noreferrer">{source.label} ↗</a> : source.label}</li>;
          })}</ul>
        </article>)}
      </details>
      <label>Publication <select style={{ maxWidth: "100%" }} value={sourceId} onChange={(event) => choose(event.target.value)}>
        <option value="">Choose a publication</option>
        {sources.map((s) => <option key={s.id} value={s.id}>{s.citation.title} ({s.citation.year})</option>)}
      </select></label>
      {source && <>
        <p className="note">{source.access.status} · {matching.length} linked claims · {source.license.allowed.replaceAll("-", " ")}</p>
        {(source.access.online ?? source.citation.url) && <a href={source.access.online ?? source.citation.url} target="_blank" rel="noreferrer">Publication record ↗</a>}
        {matching.map((claim) => {
          const displayed = activities.filter(([, activity]) => "claim" in activity && activity.claim === claim.id);
          const refs = [...new Set([...claim.evidence, ...claim.alternatives.flatMap((alt) => alt.evidence)])].filter((ref) => references(ref) === sourceId);
          return (
            <details className="evidence" key={claim.id}>
              <summary>{db.places.get(claim.subject)?.names.en ?? readable(claim.subject)} · {claim.property.replace(/([a-z])([A-Z])/g, "$1 $2").toLowerCase()}</summary>
              <p className="note">{claim.certainty} · {claim.status} · {claim.review.state}</p>
              {claim.note && <p className="note">{claim.note}</p>}
              {db.layout.structures.some(place => place.id === claim.subject) &&
                <button onClick={() => {
                  useVisit.setState({ panel: null });
                  useStore.setState({ guide: false, selected: claim.subject });
                }}>Inspect this building in the world</button>}
              {displayed.length > 0 && <p className="note">In the daily routine · {displayed.map(([, activity]) => activity.label).join(", ")}</p>}
              {refs.map((ref) => {
                const citation = cite(ref);
                return <p key={ref} className="note">{citation.text && <>{citation.text}<br /></>}{citation.label}</p>;
              })}
            </details>
          );
        })}
      </>}
    </details>
  );
}
