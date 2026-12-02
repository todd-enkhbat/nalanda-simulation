import { formatSpan, presence } from "@nalanda/timeline";
import { cite, db } from "../content";

function stagedTime(start: number, end: number) {
  if (end <= 0) return `${-start} to ${-end} minutes before sunrise`;
  if (start >= 0) return `${start} to ${end} minutes after sunrise`;
  return `${-start} minutes before to ${end} minutes after sunrise`;
}

export function WitnessSchedule({ year }: { year: number }) {
  return <details className="field-source">
    <summary>The order of the monastic day</summary>
    {db.schedules.map((schedule) => <section key={schedule.id}>
      <h3>Daily routine of a {db.roles.get(schedule.role)?.label ?? schedule.role}</h3>
      <p>{schedule.valid.note} · {formatSpan(schedule.valid)} CE.</p>
      {presence(schedule.valid, year) === 0 && <p>The selected year of {year} CE falls outside this witness period. The schedule is shown for comparison.</p>}
      <p>The headings follow the witnesses’ terms for parts of the day. The minute ranges are staging choices for a reference day. Individual residents could follow different orders or omit activities.</p>
      <ol>{schedule.entries.map((entry) => <li key={entry.activity}>
        <details>
          <summary>{entry.activity}</summary>
          <p>Staged interval · {stagedTime(entry.startMin, entry.endMin)}.</p>
          {entry.signal && <p>Signal · {entry.signal}.</p>}
          {entry.claims.map((id) => {
            const claim = db.claimsById.get(id);
            if (!claim) return null;
            return <div key={id}>
              <small>Evidence for the practice · {claim.certainty} · {claim.review.state}</small>
              {claim.note && <p>{claim.note}</p>}
              {claim.evidence.map((ref) => {
                const passage = cite(ref);
                return <details key={ref}><summary>{passage.label}</summary>
                  <p>{passage.text}</p>
                  {passage.url && <a href={passage.url} target="_blank" rel="noreferrer">Open the source ↗</a>}
                </details>;
              })}
            </div>;
          })}
        </details>
      </li>)}</ol>
    </section>)}
  </details>;
}
