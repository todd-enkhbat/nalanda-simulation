import { db } from "../content";

export function InquiryTimeline({ids}:{ids:string[]}) {
  const x = (year:number) => Math.max(0,Math.min(100,(year-800)/6.5));
  return <details className="field-article"><summary>Evidence timeline · 800–1450 CE</summary>
    <p>Each band gives the claim’s recorded time window. The ends of the scale clip longer intervals.</p>
    {ids.map(id => {
      const c = db.claimsById.get(id);
      if (!c) return null;
      const valid = c.valid;
      const name = c.property.replace(/([a-z])([A-Z])/g,"$1 $2");
      if(!valid) return <p key={id}>{name} · no dated window</p>;
      const first=valid.start.earliest,last=valid.end?.latest ?? valid.start.latest;
      return <figure key={id}><figcaption>{name} · {first===last?first:first+"–"+last} CE</figcaption>
        <svg viewBox="0 0 100 4" width="100%" height="12" preserveAspectRatio="none" aria-hidden="true">
          <path d="M0 2H100" stroke="currentColor" opacity=".35" strokeWidth=".4"/>
          {last>=800 && first<=1450 && <rect x={x(first)} y=".6" width={Math.max(.4,x(last)-x(first))} height="2.8" fill="currentColor"/>}
        </svg></figure>;
    })}
  </details>;
}
