import type { Claim, Excerpt, Source } from "@nalanda/schema";
import ledger from "../../../../docs/corrections.json";

export const bibliographyEdition = ledger.edition;
export const corrections = ledger.corrections;

/** A content fingerprint distinguishes revisions of the same editorial edition. */
function fingerprint(text: string) {
  let hash = 0xcbf29ce484222325n;
  for (const byte of new TextEncoder().encode(text))
    hash = BigInt.asUintN(64, (hash ^ BigInt(byte)) * 0x100000001b3n);
  return hash.toString(16).padStart(16, "0");
}

export function bibliography(sources: Iterable<Source>, excerpts: Iterable<Excerpt>, claims: Iterable<Claim>) {
  const byId = (a: { id: string }, b: { id: string }) => a.id < b.id ? -1 : a.id > b.id ? 1 : 0;
  const publications = [...sources].sort(byId);
  const passages = [...excerpts].sort(byId);
  const links = new Map<string, string[]>();
  for (const claim of [...claims].sort(byId)) {
    const ids = new Set([...claim.evidence, ...claim.alternatives.flatMap(a => a.evidence)]);
    for (const id of ids) {
      const entry = links.get(id) ?? [];
      entry.push(claim.id + " [" + [claim.certainty, claim.status, claim.review.state].join(", ") + "]");
      links.set(id, entry);
    }
  }
  const lines = [publications.length + " publication records · " + passages.length + " excerpt locators", ""];
  for (const publication of publications) {
    const { citation, access, license, id } = publication;
    lines.push(citation.title, id);
    if (citation.authors?.length) lines.push("Authors · " + citation.authors.join(" / "));
    if (citation.editors?.length) lines.push("Editors · " + citation.editors.join(" / "));
    if (citation.translators?.length) lines.push("Translators · " + citation.translators.join(" / "));
    lines.push([citation.place, citation.publisher, citation.year, citation.container,
      citation.volume && "vol. " + citation.volume, citation.pages && "pp. " + citation.pages].filter(Boolean).join(" · "));
    if (citation.url) lines.push("Publication · " + citation.url);
    if (access.online && access.online !== citation.url) lines.push("Access link · " + access.online);
    if (access.clio) lines.push("CLIO · " + Object.values(access.clio).filter(Boolean).join(" · "));
    lines.push("Access · " + access.status, "Rights · " + license.status + " · " + license.allowed);
    if (license.notes) lines.push("Rights note · " + license.notes);
    for (const claim of links.get(id) ?? []) lines.push("  " + claim);
    for (const passage of passages.filter(p => p.source === id)) {
      lines.push("  " + passage.id + " · " + passage.locator);
      if (passage.url) lines.push("    " + passage.url);
      for (const claim of links.get(passage.id) ?? []) lines.push("    " + claim);
    }
    lines.push("");
  }
  lines.push("CORRECTIONS", "");
  for (const correction of corrections) {
    lines.push(correction.id + " · " + correction.title, "Earlier edition · " + correction.previous,
      "Correction · " + correction.revision, ...correction.evidence, ...correction.claims, "");
  }
  const body = lines.join("\n");
  const edition = bibliographyEdition + "-" + fingerprint(body);
  return {
    filename: "walk-nalanda-bibliography-" + edition + ".txt",
    text: "Walk Nālandā · Bibliography and corrections\nEdition " + edition + "\n\n" + body,
  };
}
