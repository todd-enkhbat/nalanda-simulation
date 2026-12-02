import { useStore } from "../store";
import { db, cite } from "../content";
import { SITE, type Dating } from "../generate/chronology";

export function DatingControl() {
  const dating = useStore(s => s.dating);
  const year = useStore(s => s.year);
  const occupation = db.claims.find(c => c.subject === "place:nalanda-site" && c.property === "lateOccupation");
  const source = occupation?.evidence[0] && cite(occupation.evidence[0]);
  return (
    <div>
      <label>Construction dating
        <select value={dating} onChange={e => useStore.setState({ dating: e.target.value as Dating, person: null })}>
          <option value="earliest">Earliest proposed date</option>
          <option value="latest">Latest proposed date</option>
        </select>
      </label>
      <p>Compare the two endpoints of each proposed building date. Both views are interpretations.</p>
      {year >= SITE.destruction.earliest && year <= 1400 && source && <p>{source.text} The surviving buildings have yet to be identified. The ruins and mounds visualize a simplified transition.
        {" "}{source.url ? <a href={source.url} target="_blank" rel="noreferrer">{source.label}</a> : source.label}
      </p>}
    </div>
  );
}
