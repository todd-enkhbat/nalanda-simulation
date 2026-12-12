import { useEffect, useMemo, useRef, useState } from "react";
import { create } from "zustand";
import type { Claim } from "@nalanda/schema";
import { CERTAINTY_MEANING } from "@nalanda/schema/certainty";
import { cite, db } from "../content";
import { entityName } from "../sim/connections";
import { CERTAINTIES, claimUrl, filterClaims, propertyLabel, sourcesOf, STATUSES, tally, type ClaimQuery } from "../sim/claimQuery";
import { pretty } from "./Card";
import { GoThere } from "./GoThere";
import { CertaintyMark } from "./Welcome";
import { downloadClaims } from "./DatasetDownloads";
import { ClaimReview } from "./ClaimReview";

/** The explorer's filters and the claim a link opened it on. Kept outside the panel so a link can set them. */
export const useExplorer = create<{ query: ClaimQuery; focus: string | null }>(() => ({ query: {}, focus: null }));
/** Open the Research panel's explorer on one claim (from a `?claim=` link or elsewhere). */
export function exploreClaim(id: string) {
  useExplorer.setState({ focus: id });
}

const PAGE = 30;
const span = (c: Claim) => {
  if (!c.valid) return null;
  const s = c.valid.start, e = c.valid.end;
  const b = (x: { earliest: number; latest: number }) => (x.earliest === x.latest ? `${x.earliest}` : `${x.earliest}–${x.latest}`);
  return `${b(s)} to ${e ? b(e) : "now"} CE`;
};

function Cites({ refs }: { refs: string[] }) {
  return (
    <ul className="explorer-cites">
      {refs.map((r) => {
        const s = cite(r);
        const kind = db.excerpts.get(r)?.kind;
        return (
          <li key={r}>
            {s.url ? <a href={s.url} target="_blank" rel="noreferrer">{s.label} ↗</a> : s.label}
            {s.text && <span className="explorer-quote">{kind === "quote" ? `“${s.text}”` : <>{s.text} <em>(our summary)</em></>}</span>}
          </li>
        );
      })}
    </ul>
  );
}

function ClaimEntry({ c, open }: { c: Claim; open?: boolean }) {
  const [link, setLink] = useState("");
  const copy = async () => {
    const url = claimUrl(c.id);
    setLink(url);
    try { await navigator.clipboard.writeText(url); } catch { /* the field below shows it to copy by hand */ }
  };
  return (
    <details className="explorer-claim" id={`explore-${c.id}`} open={open}>
      <summary>
        <CertaintyMark level={c.certainty} /> <b>{entityName(c.subject)}</b> · {propertyLabel(c.property)}
        {c.status !== "accepted" && <span className={`explorer-status is-${c.status}`}> {c.status}</span>}
        <span className="explorer-value">{pretty(c.value).slice(0, 140)}{pretty(c.value).length > 140 ? "…" : ""}{c.unit ? ` ${c.unit}` : ""}</span>
      </summary>
      <dl className="explorer-facts">
        <dt>Value</dt><dd>{pretty(c.value)}{c.unit ? ` ${c.unit}` : ""}</dd>
        <dt>How sure</dt><dd><CertaintyMark level={c.certainty} /> {c.certainty}: {CERTAINTY_MEANING[c.certainty]}</dd>
        <dt>Status</dt><dd>{c.status}</dd>
        {span(c) && <><dt>Holds</dt><dd>{span(c)}</dd></>}
        {c.note && <><dt>Note</dt><dd>{c.note}</dd></>}
        <dt>Review</dt><dd>{c.review.state}{c.review.by ? `, by ${c.review.by}` : ""}{c.review.date ? ` (${c.review.date})` : ""}</dd>
        <dt>Id</dt><dd><code>{c.id}</code></dd>
      </dl>
      <h5>Evidence</h5>
      <Cites refs={c.evidence} />
      {c.alternatives.length > 0 && (
        <>
          <h5>Other readings</h5>
          <div className="explorer-alts" role="table" aria-label="This reading beside the others">
            <div role="row">
              <div role="cell" className="explorer-alt"><b>This reading</b><p>{pretty(c.value)}</p><p><CertaintyMark level={c.certainty} /> {c.certainty}</p></div>
              {c.alternatives.map((a, i) => (
                <div key={i} role="cell" className="explorer-alt">
                  <b>Reading {i + 2}</b><p>{pretty(a.value)}</p><p><CertaintyMark level={a.certainty} /> {a.certainty}</p>
                  {a.note && <p className="check-meta">{a.note}</p>}
                  <Cites refs={a.evidence} />
                </div>
              ))}
            </div>
          </div>
        </>
      )}
      <div className="field-actions">
        <button onClick={copy}>Copy link to this claim</button>
        {db.places.has(c.subject) && <GoThere place={c.subject} className="linkish" />}
      </div>
      <ClaimReview claim={c} />
      {link && <input aria-label="Link to this claim" readOnly value={link} onFocus={(e) => e.target.select()} />}
    </details>
  );
}

const subjectsByKind = (() => {
  const m = new Map<string, string[]>();
  for (const c of db.claims) { const k = c.subject.split(":")[0]; if (!m.has(k)) m.set(k, []); if (!m.get(k)!.includes(c.subject)) m.get(k)!.push(c.subject); }
  for (const list of m.values()) list.sort((a, b) => entityName(a).localeCompare(entityName(b)));
  return m;
})();
const properties = [...new Set(db.claims.map((c) => c.property))].sort((a, b) => propertyLabel(a).localeCompare(propertyLabel(b)));
const sources = [...db.sources.values()].sort((a, b) => a.citation.title.localeCompare(b.citation.title));

/** Every claim in the database, filterable, each with its evidence, other readings and a link to cite it by. */
export function ClaimExplorer() {
  const query = useExplorer((s) => s.query);
  const focus = useExplorer((s) => s.focus);
  const set = (q: Partial<ClaimQuery>) => { useExplorer.setState({ query: { ...query, ...q } }); setShown(PAGE); };
  const [shown, setShown] = useState(PAGE);
  const results = useMemo(() => filterClaims(query), [query]);
  const certainty = tally(results, (c) => c.certainty);
  const status = tally(results, (c) => c.status);
  const box = useRef<HTMLDetailsElement>(null);
  const focused = focus ? db.claimsById.get(focus) : undefined;
  useEffect(() => {
    if (!focused || !box.current) return;
    box.current.open = true;
    setTimeout(() => document.getElementById(`explore-${focused.id}`)?.scrollIntoView({ block: "start" }), 50);
  }, [focused]);
  const toggle = <T extends string>(list: T[] | undefined, v: T) => (list?.includes(v) ? list.filter((x) => x !== v) : [...(list ?? []), v]);
  const kinds = [...subjectsByKind.keys()].sort();
  return (
    <details className="field-source claim-explorer" ref={box}>
      <summary>Claim Explorer · {db.claims.length} claims</summary>
      <p className="check-meta">Every claim in the database. Filter by what it is about, how sure it is, where it comes from and when it holds; open one for its evidence, other readings and a link to cite it by.</p>
      {focused && (
        <section aria-label="Linked claim" className="explorer-focus">
          <h4>Linked claim <button className="linkish" onClick={() => useExplorer.setState({ focus: null })}>clear</button></h4>
          <ClaimEntry c={focused} open />
        </section>
      )}
      <div className="explorer-filters">
        <label>Find <input type="search" value={query.text ?? ""} placeholder="Words in a name, value or note" onChange={(e) => set({ text: e.target.value })} /></label>
        <label>About <select value={query.kind ?? ""} onChange={(e) => set({ kind: e.target.value || undefined, subject: undefined })}>
          <option value="">anything</option>
          {kinds.map((k) => <option key={k} value={k}>{k === "person" ? "people" : `${k}s`}</option>)}
        </select></label>
        {query.kind && <label>Which <select value={query.subject ?? ""} onChange={(e) => set({ subject: e.target.value || undefined })}>
          <option value="">any {query.kind}</option>
          {subjectsByKind.get(query.kind)!.map((s) => <option key={s} value={s}>{entityName(s)}</option>)}
        </select></label>}
        <label>Property <select value={query.property ?? ""} onChange={(e) => set({ property: e.target.value || undefined })}>
          <option value="">any property</option>
          {properties.map((p) => <option key={p} value={p}>{propertyLabel(p)}</option>)}
        </select></label>
        <label>Source <select value={query.source ?? ""} onChange={(e) => set({ source: e.target.value || undefined })}>
          <option value="">any source</option>
          {sources.map((s) => <option key={s.id} value={s.id}>{s.citation.title} ({s.citation.year})</option>)}
        </select></label>
        <label>Holds in <input type="number" inputMode="numeric" placeholder="year CE" value={query.year ?? ""} onChange={(e) => set({ year: e.target.value === "" ? null : Number(e.target.value) })} /></label>
        {query.year != null && <label className="explorer-check"><input type="checkbox" checked={!!query.dated} onChange={(e) => set({ dated: e.target.checked })} /> dated claims only</label>}
        <fieldset><legend>How sure</legend>
          {CERTAINTIES.map((c) => <label key={c} className="explorer-check"><input type="checkbox" checked={!!query.certainty?.includes(c)} onChange={() => set({ certainty: toggle(query.certainty, c) })} /> <CertaintyMark level={c} /> {c} <small>({certainty.get(c) ?? 0})</small></label>)}
        </fieldset>
        <fieldset><legend>Status</legend>
          {STATUSES.map((s) => <label key={s} className="explorer-check"><input type="checkbox" checked={!!query.status?.includes(s)} onChange={() => set({ status: toggle(query.status, s) })} /> {s} <small>({status.get(s) ?? 0})</small></label>)}
          <label className="explorer-check"><input type="checkbox" checked={!!query.alternatives} onChange={(e) => set({ alternatives: e.target.checked })} /> with other readings</label>
        </fieldset>
      </div>
      <p role="status" className="explorer-count">{results.length} of {db.claims.length} claims
        {results.length > 0 && <> · <button className="linkish" onClick={() => downloadClaims(results)}>download these as CSV</button></>}
        {Object.values(query).some((v) => v !== undefined && v !== null && v !== "" && !(Array.isArray(v) && !v.length)) && <> · <button className="linkish" onClick={() => { useExplorer.setState({ query: {} }); setShown(PAGE); }}>clear filters</button></>}
      </p>
      <div className="explorer-list">
        {results.slice(0, shown).map((c) => <ClaimEntry key={c.id} c={c} />)}
      </div>
      {shown < results.length && <button onClick={() => setShown(shown + PAGE)}>Show {Math.min(PAGE, results.length - shown)} more</button>}
      <p className="check-meta">Sources behind these claims: {new Set(results.flatMap(sourcesOf)).size}. Every claim is in content/claims in the project's repository, one file each.</p>
    </details>
  );
}
