import { Glossed } from "./Glossed";
import {enterArchive} from "../library/roomPlan";
import { useEffect } from "react";
import { useStore } from "../store";
import { FOLIOS } from "../sim/folios";
import { cite } from "../content";
import { T } from "./T";

/** One folio, read on a leaf; and the journal (J) of everything found so far. */
export function FolioCard() {
  const id = useStore((s) => s.folio);
  const found = useStore((s) => s.found);
  const journal = useStore((s) => s.journal);
  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.code === "KeyJ") useStore.setState({ journal: !useStore.getState().journal, folio: null }); };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
  if (journal) {
    return (
      <aside className="card">
        <button className="close" onClick={() => useStore.setState({ journal: false })} aria-label="Close">×</button>
        <h2>Folios found · {found.length} / {FOLIOS.length}</h2>
        <div className="sub">Reading stands with a glowing leaf stand round the campus — in entrance halls, courts, verandahs and by the temples.</div>
        {FOLIOS.map((f) => (
          <div key={f.id} className="claim" style={{ opacity: found.includes(f.id) ? 1 : 0.45 }}>
            {found.includes(f.id)
              ? <button className="linkish" onClick={() => useStore.setState({ folio: f.id, journal: false })}><T en={f.title} sa={f.sa} /></button>
              : <span>— not yet found — <i>{f.place.replace("place:", "").replace("-", " ")}</i></span>}
          </div>
        ))}
      </aside>
    );
  }
  if (!id) return null;
  const f = FOLIOS.find((q) => q.id === id);
  if (!f) return null;
  const c = f.excerpt ? cite(f.excerpt) : null;
  return (
    <aside className="card">
      <button className="close" onClick={() => useStore.setState({ folio: null })} aria-label="Close">×</button>
      <h2><T en={f.title} sa={f.sa} /></h2>
      <div className="sub">Folio {FOLIOS.indexOf(f) + 1} of {FOLIOS.length} · {found.length} found · J for the journal</div>
      <blockquote className="folio"><Glossed text={f.quote ?? c?.text ?? ""} /></blockquote>
      {f.id==="inference" && <button onClick={enterArchive}>Enter the interpretive manuscript room</button>}
      {f.context && <p><Glossed text={f.context} /></p>}
      <div className="note">{f.source ?? c?.label}{c?.url && <> · <a href={c.url} target="_blank" rel="noreferrer">source ↗</a></>}</div>
    </aside>
  );
}
