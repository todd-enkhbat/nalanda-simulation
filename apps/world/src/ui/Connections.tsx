import { cite } from "../content";
import { entityName, linksOf } from "../sim/connections";
import { CertaintyMark } from "./Welcome";
import { openPalette } from "./paletteState";

/**
 * Who taught whom, who studied what, and where: every link with how sure it is and the passage behind it.
 * `open` shows the other end; by default it opens that record in the palette.
 */
export function Connections({ id, open = (other) => openPalette(entityName(other), other), title = "Connections" }: {
  id: string; open?: (id: string) => void; title?: string;
}) {
  const links = linksOf(id);
  if (!links.length) return null;
  return (
    <section className="connections">
      <h4>{title}</h4>
      <ul>
        {links.map((l) => {
          const src = l.evidence ? cite(l.evidence) : null;
          return (
            <li key={l.relation.id}>
              <CertaintyMark level={l.certainty} /> {l.phrase}{" "}
              <button className="linkish" onClick={() => open(l.other)}>{entityName(l.other)}</button>
              {l.relation.note && <span className="conn-note"> · {l.relation.note}</span>}
              <span className="check-meta"> · {l.certainty}{l.status.length ? `, ${l.status.join(", ")}` : ""}
                {src && <> · {src.url ? <a href={src.url} target="_blank" rel="noreferrer">{src.label} ↗</a> : src.label}</>}
                {l.relation.review.state === "draft" ? " · draft" : ""}</span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
