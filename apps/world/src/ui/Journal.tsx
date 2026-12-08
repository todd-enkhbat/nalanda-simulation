import { PATHS } from "../sim/studyPaths";
import { useReview } from "../sim/review";
import { EvidencePath } from "./EvidencePath";
import { StudentDay } from "./StudentDay";
import { allTerms } from "./glossary";
import { TermEntry } from "./Glossed";
import { useStore } from "../store";
import { useVisit } from "../sim/visit";
import { useNotebook } from "../sim/notebook";
import { useAcquaintance } from "../sim/acquaintance";
import { journalMarkdown, journalSummary } from "../sim/journal";
import { goPlace } from "./goPlace";
import { db } from "../content";
import { Today } from "./Today";

const GLOSSARY = "glossary";
const OVERVIEW = "overview";

/** Open the journal panel on one of its tabs (a path id, "overview" or "glossary"). */
export function openJournal(tab: string = OVERVIEW) {
  if (document.pointerLockElement) document.exitPointerLock();
  useStore.setState({ map: false, selected: null, artifact: null, guide: false, journal: false, folio: null, person: null });
  useReview.setState({ path: tab });
  useVisit.setState({ panel: "day" });
}

function download(name: string, body: string) {
  const url = URL.createObjectURL(new Blob([body], { type: "text/markdown;charset=utf-8" }));
  const link = document.createElement("a"); link.href = url; link.download = name; link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

/** Everything done so far, in one place, each line leading back to where it happened. */
function Overview() {
  const cards = useReview((s) => s.cards);
  const visited = useVisit((s) => s.visited);
  const found = useStore((s) => s.found);
  const residents = useAcquaintance((s) => Object.keys(s.met).length);
  const book = useNotebook();
  const s = journalSummary({ cards, visited, found, residents, claims: book.claims, terms: book.terms, argument: book.argument, answers: book.answers, now: Date.now() });
  const openTerm = (id: string) => { useReview.setState({ path: GLOSSARY }); setTimeout(() => { const el = document.getElementById(id) as HTMLDetailsElement | null; if (el) { el.open = true; el.scrollIntoView({ block: "center" }); el.querySelector("summary")?.focus(); } }, 60); };
  const openClaim = (id: string) => { const c = db.claimsById.get(id); if (c && db.places.has(c.subject)) { useVisit.setState({ panel: null }); goPlace(c.subject, null); } };
  return (
    <section className="journal-overview" aria-label="Your journal">
      <Today />
      {s.empty && <p className="check-meta">Nothing here yet. Walk a path, find a folio, speak with a resident or open a claim’s evidence, and it is kept here, on this device only.</p>}
      <h4>Paths</h4>
      <ul className="jo-list">
        {s.paths.map((p) => (
          <li key={p.id}><button className="linkish" onClick={() => useReview.setState({ path: p.id })}>{p.title}</button>
            {" "}· {p.answered} of {p.total} answered{p.remembered ? ` · ${p.remembered} remembered after a gap` : ""}
            {p.id === "path:day-680" ? ` · ${s.stops.visited} of ${s.stops.total} scenes visited` : ""}</li>
        ))}
      </ul>
      {s.due > 0 && <button className="field-primary" onClick={() => useReview.setState({ path: "path:day-680", reviewing: true })}>Review {s.due} question{s.due === 1 ? "" : "s"} due now</button>}
      <h4>Folios found · {s.folios.length} of {s.folioTotal}</h4>
      {s.folios.length
        ? <ul className="jo-list">{s.folios.map((f) => <li key={f.id}><button className="linkish" onClick={() => { useVisit.setState({ panel: null }); useStore.setState({ folio: f.id }); }}>{f.title}</button></li>)}</ul>
        : <p className="check-meta">Reading stands with a glowing leaf stand round the campus, in entrance halls, courts and verandahs.</p>}
      <h4>Residents</h4>
      <p className="check-meta">{s.residents ? `You have spoken with ${s.residents} resident${s.residents === 1 ? "" : "s"}.` : "Walk up to a resident and press T to speak."}</p>
      <h4>Words looked up · {s.terms.length}</h4>
      {s.terms.length
        ? <p className="jo-terms">{s.terms.map((t, i) => <span key={t.id}>{i ? ", " : ""}<button className="linkish" lang="sa-Latn" onClick={() => openTerm(t.id)}>{t.name}</button></span>)}</p>
        : <p className="check-meta">Underlined words open their meaning; they collect here.</p>}
      <h4>Evidence opened · {s.claims.length}</h4>
      {s.claims.length
        ? <ul className="jo-list">{s.claims.slice(-12).reverse().map((c) => <li key={c.id}><button className="linkish" onClick={() => openClaim(c.id)}>{c.label}</button></li>)}
            {s.claims.length > 12 && <li className="check-meta">and {s.claims.length - 12} earlier, all in the export</li>}</ul>
        : <p className="check-meta">Open the evidence under any claim on a building card.</p>}
      {(s.argument || s.answers.length > 0) && <>
        <h4>Your writing</h4>
        <p className="check-meta">{[s.argument && "an argument", s.answers.length && `${s.answers.length} answer${s.answers.length === 1 ? "" : "s"}`].filter(Boolean).join(" and ")}, in the export</p>
      </>}
      <p><button onClick={() => download("nalanda-journal.md", journalMarkdown(s))}>Download the journal (.md)</button>
        <span className="check-meta"> with {s.sources.length} source{s.sources.length === 1 ? "" : "s"} cited</span></p>
    </section>
  );
}

/** Every term, A to Z; "see also" jumps to the term's own entry. */
function Glossary() {
  const go = (id: string) => {
    const el = document.getElementById(id);
    el?.scrollIntoView({ block: "center" });
    (el?.querySelector("summary") as HTMLElement | null)?.focus();
    el?.setAttribute("open", "");
  };
  return (
    <section className="glossary" aria-label="Glossary">
      <p className="check-meta">Words from the sources, each with the passages it rests on. Underlined words in the journal open the same entries.</p>
      {allTerms().map((t) => (
        <details key={t.id} id={t.id} className="glossary-entry" onToggle={(e) => { if (e.currentTarget.open) useNotebook.getState().lookUp(t.id); }}>
          <summary><span lang="sa-Latn">{t.names.iast ?? t.names.en}</span>{t.names.iast && t.names.iast !== t.names.en ? ` · ${t.names.en}` : ""}</summary>
          <TermEntry term={t} onTerm={(r) => { go(r.id); useNotebook.getState().lookUp(r.id); }} />
        </details>
      ))}
    </section>
  );
}

/** The journal panel: an overview, one tab per study path, and the glossary. */
export function Journal() {
  const path = useReview((s) => s.path);
  const tab = (id: string, title: string) => (
    <button key={id} role="tab" aria-selected={id === path} onClick={() => useReview.setState({ path: id })}>{title}</button>
  );
  return (
    <>
      <div className="path-tabs" role="tablist" aria-label="Study paths">
        {tab(OVERVIEW, "Overview")}
        {PATHS.map((p) => tab(p.id, p.title))}
        {tab(GLOSSARY, "Glossary")}
      </div>
      {path === OVERVIEW ? <Overview /> : path === GLOSSARY ? <Glossary /> : PATHS.find((p) => p.id === path && p.steps[0]?.place) ? <EvidencePath key={path} path={PATHS.find((p) => p.id === path)} /> : <StudentDay />}
    </>
  );
}
