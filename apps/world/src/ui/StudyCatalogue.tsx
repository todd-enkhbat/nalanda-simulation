import type { z } from "zod";
import type { Text, Person } from "@nalanda/schema";
import { cite, db } from "../content";
const texts = Object.values(import.meta.glob<z.infer<typeof Text>>("../../../../content/texts/*.json", {eager:true,import:"default"}));
const people = Object.values(import.meta.glob<z.infer<typeof Person>>("../../../../content/people/*.json", {eager:true,import:"default"}));

export function StudyCatalogue({ lineage = false }: { lineage?: boolean }) {
  const property = lineage ? "lineageMemory" : "studyAtNalanda";
  return <details className="field-article"><summary>{lineage ? "Teachers remembered in Tibet" : "Texts at the lesson"}</summary>
    {db.claims.filter(c => c.property === property).map(claim => {
      const work = texts.find(t => t.id === claim.subject);
      const name = work?.titles.en ?? people.find(p => p.id === claim.subject)?.names.en;
      const source = cite(claim.evidence[0]);
      return <article key={claim.id}><h3>{name}</h3>{lineage && <small>Legend · later reception</small>}
        <p>{String(claim.value)}</p><a href={source.url} target="_blank" rel="noreferrer">{source.label}</a>
        {work && <p><a href={work.links.sourceLibrary} target="_blank" rel="noreferrer">Read a Chinese witness · CBETA</a></p>}
      </article>;
    })}
    {!lineage && <details><summary>How Yijing describes the course of study</summary>
      {["31","32"].map(i => { const x=cite("excerpt:takakusu-1896-yijing."+i);return <p key={i}>{x.text} <a href={x.url}>{x.label}</a></p>; })}
    </details>}
  </details>;
}
