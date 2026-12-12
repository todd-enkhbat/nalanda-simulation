import { useState } from "react";
import { db } from "../content";
import { bibliographyEdition, corrections } from "../sim/bibliography";
import { claimsCsv, datasetFiles, LICENCE_NOTICE } from "../sim/dataset";
import type { Claim } from "@nalanda/schema";

/** Save text as a file on the visitor's device. */
export function downloadText(name: string, text: string, type = "text/plain") {
  const url = URL.createObjectURL(new Blob([text], { type: `${type};charset=utf-8` }));
  const a = document.createElement("a");
  a.href = url;
  a.download = name;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

const TYPES: Record<string, string> = { json: "application/json", csv: "text/csv", bib: "application/x-bibtex", txt: "text/plain" };
const typeOf = (name: string) => TYPES[name.split(".").pop()!] ?? "text/plain";
const LABELS: Record<string, string> = {
  "walk-nalanda-dataset.json": "Everything (JSON)",
  "walk-nalanda-claims.csv": "Claims (CSV)",
  "walk-nalanda-excerpts.csv": "Passages (CSV)",
  "walk-nalanda-sources.csv": "Sources (CSV)",
  "walk-nalanda-sources.bib": "Sources (BibTeX)",
  "walk-nalanda-sources.csl.json": "Sources (CSL-JSON, for Zotero)",
  "LICENCE.txt": "Licence",
};

/** The open dataset, in the formats scholars use, with its licence. */
export function DatasetDownloads() {
  const [saved, setSaved] = useState("");
  const files = () => datasetFiles({
    claims: db.claims, excerpts: [...db.excerpts.values()], sources: [...db.sources.values()], corrections, edition: bibliographyEdition,
  });
  const names = Object.keys(LABELS);
  return (
    <details className="field-source dataset-downloads">
      <summary>Download the dataset · {db.claims.length} claims, {db.excerpts.size} passages, {db.sources.size} sources</summary>
      <p>Edition {bibliographyEdition}. Each claim row links back to the claim here. The same files are published with the site under <code>/data/</code>, for a stable address to cite.</p>
      <div className="field-actions">
        {names.map((n) => <button key={n} onClick={() => { downloadText(n, files()[n as keyof ReturnType<typeof files>], typeOf(n)); setSaved(n); }}>{LABELS[n]}</button>)}
      </div>
      {saved && <p role="status" className="check-meta">Saved {saved}</p>}
      <details className="field-source"><summary>Licence and what is left out</summary>
        {LICENCE_NOTICE.split("\n\n").map((p, i) => <p key={i}>{p}</p>)}
      </details>
    </details>
  );
}

/** The claims a filter shows, as CSV. */
export function downloadClaims(claims: Claim[]) {
  downloadText(`walk-nalanda-claims-${claims.length}.csv`, claimsCsv(claims, db.excerpts), "text/csv");
}
