import { useEffect, useRef, useState } from "react";
import { create } from "zustand";
import type { Certainty } from "@nalanda/schema";
import { CERTAINTY_MEANING } from "@nalanda/schema/certainty";
import { cite, db } from "../content";
import { bibliographyEdition } from "../sim/bibliography";
import { CERTAINTIES, propertyLabel } from "../sim/claimQuery";
import { entityName } from "../sim/connections";
import { correctionsByDate, methodCounts, methodUrl } from "../sim/method";
import { exploreClaim } from "./ClaimExplorer";
import { CertaintyMark } from "./Welcome";

/** Whether the page is open, and which correction a link pointed at. */
export const useMethod = create<{ open: boolean; focus: string | null }>(() => ({ open: false, focus: null }));

const STATUS_MEANING: Record<string, string> = {
  accepted: "The mainstream scholarly view.",
  disputed: "Scholars disagree; the other readings are listed beside it, each with its evidence.",
  legend: "A tradition without supporting evidence, always labelled as such.",
};
const REVIEW_MEANING: Record<string, string> = {
  draft: "Entered from a source, not yet checked by a second person.",
  checked: "A named reviewer compared it with the page it cites.",
  "expert-reviewed": "A specialist confirmed the reading and how sure it is.",
};
const REPORT = (() => { const u = new URL("https://github.com/todd-enkhbat/nalanda-simulation/issues/new"); u.searchParams.set("title", "Correction: "); u.searchParams.set("body", "What the app says (and where):\n\nWhat the source says, with edition and page:\n"); return u.href; })();

function Copy({ url, label }: { url: string; label: string }) {
  const [shown, setShown] = useState(false);
  return (
    <>
      <button className="linkish" onClick={async () => { setShown(true); try { await navigator.clipboard.writeText(url); } catch { /* shown below */ } }}>{label}</button>
      {shown && <input aria-label={label} readOnly value={url} onFocus={(e) => e.target.select()} />}
    </>
  );
}

function Cites({ ids }: { ids: string[] }) {
  return <ul className="method-cites">{ids.map((id) => { const s = cite(id); return <li key={id}>{s.url ? <a href={s.url} target="_blank" rel="noreferrer">{s.label} ↗</a> : s.label}</li>; })}</ul>;
}

/** How the reconstruction is made, how sure it is, how far review has got, and every correction on record. */
export function MethodPage() {
  const open = useMethod((s) => s.open);
  const focus = useMethod((s) => s.focus);
  const box = useRef<HTMLDetailsElement>(null);
  const m = methodCounts();
  const list = correctionsByDate();
  useEffect(() => {
    if (!open || !box.current) return;
    box.current.open = true;
    setTimeout(() => (focus ? document.getElementById(`correction-${focus}`) : box.current)?.scrollIntoView({ block: "start" }), 50);
  }, [open, focus]);
  return (
    <details className="field-source method-page" id="method" ref={box} onToggle={(e) => useMethod.setState({ open: e.currentTarget.open })}>
      <summary>How this is made · {list.length} corrections on record</summary>
      <p>Every wall, person and line in this reconstruction is generated from a database of <b>claims</b>. A claim says one thing about one subject, such as a building's height or a teacher's pupil, and cites the passages it rests on. Each passage points to a publication and a page. What the sources do not say, the model supplies, and it says so: routes, gestures, colours and the placing of people are staging.</p>
      <p className="check-meta">Edition {bibliographyEdition}. <Copy url={methodUrl()} label="Link to this page" /></p>

      <h4>How sure each claim is</h4>
      <ul className="method-scale">
        {CERTAINTIES.map((c: Certainty) => <li key={c}><CertaintyMark level={c} /> <b>{c}</b> · {m.certainty.get(c) ?? 0} claims · {CERTAINTY_MEANING[c]}</li>)}
      </ul>
      <p className="check-meta">A claim is only as sure as its evidence allows. Certainty is never raised to make a record look better supported, and a question or a link is only as sure as the least sure claim it rests on.</p>

      <h4>Status</h4>
      <ul className="method-scale">
        {["accepted", "disputed", "legend"].map((s) => <li key={s}><b>{s}</b> · {m.status.get(s) ?? 0} claims · {STATUS_MEANING[s]}</li>)}
      </ul>

      <h4>Review</h4>
      <p>Certainty describes the evidence; review records whether a person has checked the record against its source. Only reviewers listed in the project's roster may move a record past draft, and AI tools are never reviewers.</p>
      <ul className="method-scale">
        {Object.entries(REVIEW_MEANING).map(([s, why]) => <li key={s}><b>{s}</b> · {why}</li>)}
      </ul>
      <table className="method-review">
        <thead><tr><th scope="col">Records</th><th scope="col">draft</th><th scope="col">checked</th><th scope="col">expert-reviewed</th></tr></thead>
        <tbody>{m.reviewed.map((r) => <tr key={r.kind}><th scope="row">{r.kind}</th>{["draft", "checked", "expert-reviewed"].map((s) => <td key={s}>{r.states.get(s) ?? 0}</td>)}</tr>)}</tbody>
      </table>

      <h4>Corrections</h4>
      <p>When the app has shown something as fact that the evidence does not support, the change is recorded here: what it said before, what it says now, and the evidence for the change. Newest first.</p>
      {list.map((c) => (
        <article key={c.id} id={`correction-${c.id}`} className={`method-correction${focus === c.id ? " is-focus" : ""}`}>
          <h5>{c.title}</h5>
          <p className="check-meta"><time dateTime={c.date}>{c.date}</time> · <Copy url={methodUrl(c.id)} label="Link to this correction" /></p>
          <p><b>Before.</b> {c.previous}</p>
          <p><b>Now.</b> {c.revision}</p>
          <p className="check-meta">Claims: {c.claims.map((id, i) => {
            const claim = db.claimsById.get(id);
            return <span key={id}>{i ? ", " : ""}<button className="linkish" onClick={() => exploreClaim(id)}>{claim ? `${entityName(claim.subject)} · ${propertyLabel(claim.property)}` : id}</button></span>;
          })}</p>
          <Cites ids={c.evidence} />
        </article>
      ))}
      <p>Found a mistake? <a href={REPORT} target="_blank" rel="noreferrer">Report it on GitHub ↗</a> with the edition and page of the source. Every claim in the Claim Explorer also has its own "Suggest a correction" link.</p>
    </details>
  );
}
