import { formatSpan } from "@nalanda/timeline";
import { cite, db } from "../content";
import { ACTIVITIES, activityReading, type ActivityId } from "../sim/activities";
import { CERT_COLOURS } from "../scene/World";

export function ActivityEvidence({ id, year, role }: { id: ActivityId; year: number; role?: string }) {
  const { claim, certainty, excerpts, differentPeriod, differentRole } = activityReading(id, year, db.claimsById, role);
  return (
    <>
      <div className="claim-head">
        <span className="value">{ACTIVITIES[id].label}</span>
        <span className="badge" style={{ background: CERT_COLOURS[certainty] }}>{certainty}</span>
      </div>
      {!claim ? <p className="note">Illustrative activity. A supporting claim for this action has yet to be linked.</p> : (
        <details className="evidence">
          <summary>Source for this activity · {claim.review.state}</summary>
          {claim.note && <p>{claim.note}</p>}
          {claim.valid && <p>Evidence period in CE · {formatSpan(claim.valid)}</p>}
          {differentPeriod && <p>The selected year falls outside this claim’s evidence period. The scene borrows this practice across periods.</p>}
          {differentRole && <p>The passage concerns a pupil attending a teacher. Assigning this task to this resident is illustrative.</p>}
          <p>The model supplies the individual, precise route and clock time.</p>
          {excerpts.map((ref) => {
            const citation = cite(ref);
            return (
              <div key={ref} className="note">
                {citation.text && <p>{citation.text}</p>}
                {citation.url ? <a href={citation.url} target="_blank" rel="noreferrer">{citation.label} ↗</a> : citation.label}
              </div>
            );
          })}
        </details>
      )}
    </>
  );
}
