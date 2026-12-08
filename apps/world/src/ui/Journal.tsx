import { PATHS } from "../sim/studyPaths";
import { useReview } from "../sim/review";
import { EvidencePath } from "./EvidencePath";
import { StudentDay } from "./StudentDay";
import { allTerms } from "./glossary";
import { TermEntry } from "./Glossed";

const GLOSSARY = "glossary";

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
        <details key={t.id} id={t.id} className="glossary-entry">
          <summary><span lang="sa-Latn">{t.names.iast ?? t.names.en}</span>{t.names.iast && t.names.iast !== t.names.en ? ` · ${t.names.en}` : ""}</summary>
          <TermEntry term={t} onTerm={(r) => go(r.id)} />
        </details>
      ))}
    </section>
  );
}

/** The journal panel: one tab per study path, and the glossary. */
export function Journal() {
  const path = useReview((s) => s.path);
  const tab = (id: string, title: string) => (
    <button key={id} role="tab" aria-selected={id === path} onClick={() => useReview.setState({ path: id })}>{title}</button>
  );
  return (
    <>
      <div className="path-tabs" role="tablist" aria-label="Study paths">
        {PATHS.map((p) => tab(p.id, p.title))}
        {tab(GLOSSARY, "Glossary")}
      </div>
      {path === GLOSSARY ? <Glossary /> : path === "path:evidence" ? <EvidencePath /> : <StudentDay />}
    </>
  );
}
