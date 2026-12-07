import { useState } from "react";
import type { z } from "zod";
import type { Phase } from "@nalanda/schema";
import { db, cite } from "../content";
const phases = Object.values(import.meta.glob<z.infer<typeof Phase>>("../../../../content/phases/*.json", { eager:true, import:"default" }))
  .filter(p => p.place === "place:monastery-1").sort((a,b) => a.ordinal-b.ordinal);

export function MonasteryLevels() {
  const [index,setIndex] = useState(0);
  const phase = phases[index];
  const claim = db.claimsById.get(phase.claims[0])!;
  const dimension = db.claimsById.get(phase.claims[1]);
  const measure = dimension?.value as {ft:number;in:number} | undefined;
  const delta = measure ? measure.ft*.3048 + measure.in*.0254 : null;
  return <details className="field-article"><summary>Nine levels of occupation</summary>
    <label>Excavated level <select value={index} onChange={e => setIndex(+e.target.value)}>
      {phases.map((p,i) => <option key={p.id} value={i}>{p.ordinal} · {p.label}</option>)}
    </select></label>
    {delta !== null ? <figure><svg viewBox="0 0 260 100" role="img" aria-label={phase.label + ", section relative to early courtyard paving"}>
      <path d="M12 82H248" stroke="currentColor" strokeDasharray="3 4"/>
      <rect x="12" y={82-(index===0?0:delta*58)} width="236" height="5" fill="#ad583e"/>
    </svg><figcaption>{index===0?"Early paving datum":delta.toFixed(2)+" m above the early paving"}</figcaption></figure>
    : <p>The reports locate this level in sequence. Its floor elevation remains unresolved.</p>}
    {[...new Set(phase.claims.flatMap(id => db.claimsById.get(id)?.evidence ?? []))].map(id => {
      const x = cite(id);return <details key={id} className="evidence"><summary>{x.label}</summary><p>{x.text}</p><a href={x.url}>Read the report</a></details>;
    })}
    <small>{claim.note}</small>
  </details>;
}
