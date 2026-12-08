import { Glossed } from "./Glossed";
import {enterArchive} from "../library/roomPlan";
import { useEffect } from "react";
import { useStore } from "../store";
import { FOLIOS } from "../sim/folios";
import { useWalk } from "../sim/argumentWalk";
import { cite } from "../content";
import { T } from "./T";
import { GoThere } from "./GoThere";
import { useVisit } from "../sim/visit";
import { useReview } from "../sim/review";
import { openJournal } from "./Journal";

/** One folio, read on a leaf. J opens the journal, which lists every folio found. */
export function FolioCard() {
  const id = useStore((s) => s.folio);
  const found = useStore((s) => s.found);
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.code !== "KeyJ" || e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement | null;
      if (t && (t.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(t.tagName))) return;
      // J opens the one journal on its overview; pressed again while it is showing, it closes
      if (useVisit.getState().panel === "day" && useReview.getState().path === "overview") useVisit.setState({ panel: null });
      else openJournal("overview");
    };
    window.addEventListener("keydown", k);
    return () => window.removeEventListener("keydown", k);
  }, []);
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
      {f.id==="inference" && <button onClick={() => { useStore.setState({ folio: null }); useWalk.getState().start(); }}>Walk the argument</button>}
      {f.context && <p><Glossed text={f.context} /></p>}
      <div className="note">{f.source ?? c?.label}{c?.url && <> · <a href={c.url} target="_blank" rel="noreferrer">source ↗</a></>}</div>
      <p><GoThere place={f.place} onGo={() => useStore.setState({ folio: null })} /></p>
    </aside>
  );
}
