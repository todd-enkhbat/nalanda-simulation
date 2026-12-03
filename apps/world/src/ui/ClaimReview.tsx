import type { Claim } from "@nalanda/schema";
import { cite } from "../content";

export function ClaimReview({claim}:{claim:Claim}) {
  const url = new URL("https://github.com/todd-enkhbat/nalanda-simulation/issues/new");
  url.searchParams.set("title","Correction to "+claim.id);
  const sources = claim.evidence.map(id => {
    const x=cite(id);
    return [id,x.label,x.text,x.url].filter(Boolean).join("\n");
  });
  url.searchParams.set("body",[claim.id,JSON.stringify(claim.value),...sources,"Proposed correction and supporting evidence:"].join("\n\n"));
  return <p className="field-muted">Review · {claim.review.state} · <a href={url.href} target="_blank" rel="noreferrer">Suggest a correction</a></p>;
}
