import { EvidenceLeaf, summitVisit } from "./EveningWalk";
import {useEvening} from "../sim/evening";
import {buildStructures,stateAt} from "../generate/structures";
import { ClaimReview } from "./ClaimReview";
import { useNotebook } from "../sim/notebook";
import { useMemo } from "react";
import type { Claim } from "@nalanda/schema";
import { claimsAbout } from "@nalanda/timeline";
import { MonasteryLevels } from "./MonasteryLevels";
import { SurveyComparison } from "./SurveyComparison";
import { ClaimLink } from "./ClaimLink";
import { Connections } from "./Connections";
import { studiedAt } from "../sim/connections";
import { db, cite } from "../content";
import { useStore } from "../store";
import { BUILT } from "../generate/chronology";
import { CERT_COLOURS } from "../scene/World";

export const pretty = (v: unknown): string => {
  if (typeof v === "string") return v;
  if (typeof v === "number") return String(v);
  if (v && typeof v === "object" && "ft" in (v as any)) {
    const o = v as any;
    return `${o.ft}′${o.in ? ` ${o.in}″` : ""}`;
  }
  return JSON.stringify(v, null, 0).replace(/[{}"]/g, "").replace(/,/g, ", ").replace(/:/g, ": ");
};

const label = (p: string) => p.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());

function ClaimRow({ c, used }: { c: Claim; used: boolean }) {
  return (
    <div className="claim" id={c.id}>
      <div className="claim-head">
        <span className="badge" style={{ background: CERT_COLOURS[c.certainty] }}>{c.certainty}</span>
        {c.status !== "accepted" && <span className={`badge status-${c.status}`}>{c.status}</span>}
        {used && <span className="badge used" title="This value shapes the 3D model">in model</span>}
        <span className="value">
          {pretty(c.value)}
          {c.unit && !/cells|wells|storeys|levels|structures/.test(c.unit) ? ` ${c.unit}` : ""}
        </span>
      </div>
      {c.note && <div className="note">{c.note}</div>}
      {c.evidence.map((ev) => {
        const ci = cite(ev);
        return (
          <details key={ev} className="evidence" onToggle={e => { if (e.currentTarget.open) useNotebook.getState().observe(c.id); }}>
            <summary>{ci.label}</summary>
            {ci.text && <blockquote>{ci.text}</blockquote>}
            {ci.url && <a href={ci.url} target="_blank" rel="noreferrer">open source ↗</a>}
          </details>
        );
      })}
      <ClaimReview claim={c} />
      <ClaimLink claim={c.id} place={c.subject}/>
      {c.alternatives.length > 0 && (
        <div className="alts">
          Alternatives:{" "}
          {c.alternatives.map((a, i) => (
            <span key={i}>
              {pretty(a.value)} <em>({a.certainty})</em>
              {i < c.alternatives.length - 1 ? "; " : ""}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function Card({ usedClaims }: { usedClaims: Map<string, string[]> }) {
  const selected = useStore((s) => s.selected);
  const year=useStore(s=>s.year), dating=useStore(s=>s.dating);
  const massing=useEvening(s=>s.massing);
  const select = useStore((s) => s.select);
  const goTo = useStore((s) => s.goTo);
  const claims = useMemo(() => (selected ? claimsAbout(db.claimIndex, selected) : []), [selected]);
  if (!selected) return null;
  const place = db.places.get(selected);
  const used = new Set(usedClaims.get(selected) ?? []);
  const groups = new Map<string, Claim[]>();
  for (const c of claims) (groups.get(c.property) ?? groups.set(c.property, []).get(c.property)!).push(c);
  return (
    <aside className="card">
      <button className="close" onClick={() => select(null)} aria-label="Close">×</button>
      <h2>{place?.names?.en ?? selected}</h2>
      {(() => {
        const s = db.layout.structures.find((x) => x.id === selected);
        return s ? (
          <button className="goto" onClick={() => goTo(s.x, s.z)}>Go there</button>
        ) : null;
      })()}
      {selected==="place:temple-2" && <section><h3>The east stair and carved plinth</h3>
        <p>The frieze repeats illustrative reliefs. The form of the building above the plinth remains unresolved.</p>
        <EvidenceLeaf id="claim:temple-2.entrance-facing.asi-ec-1915-16"/><EvidenceLeaf id="claim:temple-2.sculpted-panels.asi-ec-1915-16"/>
        <EvidenceLeaf id="claim:temple-2.dating.asi-ec-1915-16"/>
        <label><input type="checkbox" checked={massing} onChange={e=>useEvening.setState({massing:e.target.checked})}/> Compare earlier model silhouette (conjecture)</label></section>}
      {selected==="place:monastery-6" && <section><h3>Inside the eastern shrine</h3>
        <p>The image uses a later Bihar museum comparison. The seat, flower dishes and burner are staged on the pedestal.</p>
        <EvidenceLeaf id="claim:nalanda-site.shrine-image-comparison.cma-1935-146"/>
        <EvidenceLeaf id="claim:monastery-6.shrine-location.asi-ar-1927-28"/>
        <EvidenceLeaf id="claim:daily-routine-c690.chanting-time.takakusu-1896-yijing"/>
        <EvidenceLeaf id="claim:monastery-9.finds-terracotta-lamp.asi-ar-1930-34"/></section>}
      {selected==="place:temple-3" && stateAt(buildStructures().find(s=>s.id===selected)!,year,dating).state==="standing" && <section><h3>The summit chamber</h3><p>Follow the north stair to the terrace. The route from there to the summit is unresolved.</p>
        <button onClick={summitVisit}>Viewpoint jump to the summit</button>
        <EvidenceLeaf id="claim:temple-3.shrine-location-summit.asi-ar-1925-26"/></section>}
      {studiedAt(selected).subjects.length + studiedAt(selected).texts.length > 0
        ? <Connections id={selected} title="What was studied here" />
        : place?.type === "monastery" && <p className="note studied-elsewhere">What was studied: the sources name subjects and texts for Nālandā as a whole, not for any one building.{" "}
            <button className="linkish" onClick={() => select("place:nalanda-site")}>See the site</button></p>}
      {selected === "place:monastery-1" && <MonasteryLevels />}
      {selected === "place:temple-3" && <SurveyComparison />}
      <div className="sub">
        {claims.length} claims from {new Set(claims.flatMap((c) => c.evidence.map((e) => db.excerpts.get(e)?.source ?? e))).size} sources
      </div>
      {(() => {
        const s = db.layout.structures.find((x) => x.id === selected);
        if (!s) return null;
        return (
          <details className="evidence position">
            <summary>
              Position: {s.footprint ? `mapped outline (OpenStreetMap ${s.footprint.osm})` : "not mapped — estimated"} · identification{" "}
              <span className="badge" style={{ background: CERT_COLOURS[s.identification.certainty as keyof typeof CERT_COLOURS] }}>
                {s.identification.certainty}
              </span>
            </summary>
            <blockquote>{s.identification.reasoning}</blockquote>
          </details>
        );
      })()}
      {(() => {
        const b = BUILT[selected];
        if (!b) return null;
        return (
          <details className="evidence position">
            <summary>
              Built c. {b.from}–{b.to} CE{" "}
              <span className="badge" style={{ background: CERT_COLOURS[b.certainty] }}>{b.certainty}</span>
            </summary>
            <blockquote>{b.basis}</blockquote>
          </details>
        );
      })()}
      {claims.length === 0 && <p className="empty">No claims yet for this structure — everything shown is by analogy with the measured monasteries.</p>}
      {[...groups.entries()].map(([prop, list]) => (
        <section key={prop}>
          <h3>{label(prop)}</h3>
          {list.map((c) => (
            <ClaimRow key={c.id} c={c} used={used.has(c.id)} />
          ))}
        </section>
      ))}
    </aside>
  );
}
