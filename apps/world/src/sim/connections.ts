import type { Certainty, Relation, RelationType } from "@nalanda/schema";
import { db } from "../content";

type Json = Record<string, any>;
const load = (mods: Record<string, unknown>) => Object.values(mods).map((m: any) => (m.default ?? m) as Json);
// small records (names and titles only), needed to name the ends of a link
const people = new Map(load(import.meta.glob("../../../../content/people/*.json", { eager: true })).map((p) => [p.id as string, p]));
const texts = new Map(load(import.meta.glob("../../../../content/texts/*.json", { eager: true })).map((t) => [t.id as string, t]));

const readable = (id: string) => (id.split(":").pop() ?? id).replaceAll("-", " ");

/** Display name of a person, text, subject, place or term. */
export function entityName(id: string): string {
  return people.get(id)?.names?.en ?? texts.get(id)?.titles?.en ?? db.subjects.get(id)?.names.en
    ?? db.places.get(id)?.names?.en ?? db.terms.get(id)?.names.en ?? readable(id);
}
export const isPerson = (id: string) => people.has(id);
export const isText = (id: string) => texts.has(id);

/** How a link reads from each end: "taught Śīlabhadra" from Dharmapāla, "studied under Dharmapāla" from Śīlabhadra. */
const PHRASE: Record<RelationType, { out: string; in: string }> = {
  "teacher-of": { out: "teacher of", in: "studied under" },
  "relative-of": { out: "relative of", in: "relative of" },
  "studied": { out: "studied", in: "studied by" },
  "taught": { out: "taught", in: "taught by" },
  "author-of": { out: "author of", in: "written by" },
  "studied-at": { out: "studied at", in: "studied here" },
};

const RANK: Certainty[] = ["attested", "inferred", "analogy", "conjecture"];

export interface Link {
  relation: Relation;
  /** The entity at the other end. */
  other: string;
  phrase: string;
  /** As sure as its least sure claim. */
  certainty: Certainty;
  /** Claim statuses other than accepted (disputed, legend …). */
  status: string[];
  /** The first passage behind it, for a citation. */
  evidence?: string;
}

export function linksOf(id: string): Link[] {
  return db.relations
    .filter((r) => r.from === id || r.to === id)
    .map((r) => {
      const claims = r.claims.map((c) => db.claimsById.get(c)).filter((c) => !!c);
      const certainty = claims.reduce<Certainty>((worst, c) => (RANK.indexOf(c!.certainty) > RANK.indexOf(worst) ? c!.certainty : worst), "attested");
      return {
        relation: r,
        other: r.from === id ? r.to : r.from,
        phrase: r.from === id ? PHRASE[r.type].out : PHRASE[r.type].in,
        certainty,
        status: [...new Set(claims.map((c) => c!.status).filter((s) => s !== "accepted"))],
        evidence: claims.flatMap((c) => c!.evidence)[0],
      };
    })
    .sort((a, b) => a.phrase.localeCompare(b.phrase) || entityName(a.other).localeCompare(entityName(b.other)));
}

/** What the sources say was studied at a place: subjects and texts linked to it by "studied-at". */
export function studiedAt(place: string) {
  const here = db.relations.filter((r) => r.type === "studied-at" && r.to === place).map((r) => r.from);
  return { subjects: here.filter((id) => id.startsWith("subject:")), texts: here.filter((id) => id.startsWith("text:")) };
}
