import { useEffect, useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Term } from "@nalanda/schema";
import { cite, db } from "../content";
import { glossPieces } from "./glossary";
import { useNotebook } from "../sim/notebook";

/** What a term means, and where that meaning comes from. Used in the popover, the glossary list and the palette. */
export function TermEntry({ term, onTerm }: { term: Term; onTerm?: (t: Term) => void }) {
  const refs = [...term.excerpts, ...term.claims.flatMap((c) => db.claimsById.get(c)?.evidence ?? [])];
  const related = term.related.map((id) => db.terms.get(id)).filter((t): t is Term => !!t);
  return (
    <>
      <p className="term-head"><b lang="sa-Latn">{term.names.iast ?? term.names.en}</b>
        {term.names.iast && term.names.iast !== term.names.en ? <> · {term.names.en}</> : null}</p>
      <p>{term.definition}</p>
      <p className="term-cites">
        {[...new Set(refs)].map((ref) => { const c = cite(ref); return c.url
          ? <a key={ref} href={c.url} target="_blank" rel="noreferrer">{c.label} ↗</a>
          : <span key={ref}>{c.label}</span>; })}
      </p>
      {related.length > 0 && <p className="term-related">See also {related.map((t, i) => (
        <span key={t.id}>{i ? ", " : ""}{onTerm ? <button className="linkish" onClick={() => onTerm(t)}>{t.names.iast ?? t.names.en}</button> : t.names.iast ?? t.names.en}</span>
      ))}</p>}
      <p className="term-note">Our paraphrase of the cited passages · review: {term.review.state}</p>
    </>
  );
}

/** A term mention: a button that opens a small card beside it. Esc or a click elsewhere closes it. */
function TermLink({ text, term }: { text: string; term: Term }) {
  const [open, setOpen] = useState<Term | null>(null);
  const [at, setAt] = useState({ left: 0, top: 0, above: false });
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  const id = useId();
  const show = (t: Term) => {
    const r = btn.current!.getBoundingClientRect();
    const above = r.bottom > window.innerHeight * 0.6;
    setAt({ left: Math.max(8, Math.min(r.left, window.innerWidth - 328)), top: above ? r.top - 6 : r.bottom + 6, above });
    setOpen(t);
    useNotebook.getState().lookUp(t.id);
  };
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // the card closes, not the panel underneath: this listener runs first (capture), so stop the key here
      e.preventDefault();
      e.stopPropagation();
      setOpen(null);
      btn.current?.focus();
    };
    const down = (e: PointerEvent) => {
      if (!pop.current?.contains(e.target as Node) && !btn.current?.contains(e.target as Node)) setOpen(null);
    };
    window.addEventListener("keydown", key, true);
    window.addEventListener("pointerdown", down, true);
    return () => { window.removeEventListener("keydown", key, true); window.removeEventListener("pointerdown", down, true); };
  }, [open]);
  return (
    <>
      <button ref={btn} type="button" className="term-link" aria-expanded={!!open} aria-controls={open ? id : undefined}
        title={`${term.names.iast ?? term.names.en}: what this word means`}
        onClick={() => (open ? setOpen(null) : show(term))}>{text}</button>
      {open && createPortal(
        <div ref={pop} id={id} className="term-pop" role="dialog" aria-label={`Glossary: ${open.names.en}`}
          style={{ left: at.left, top: at.top, transform: at.above ? "translateY(-100%)" : undefined }}>
          <TermEntry term={open} onTerm={(t) => { setOpen(t); useNotebook.getState().lookUp(t.id); }} />
        </div>, document.body)}
    </>
  );
}

/** Text with the first mention of each glossary term turned into a link to its meaning. Pass `seen` to share it across paragraphs. */
export function Glossed({ text, seen }: { text: string; seen?: Set<string> }) {
  return <>{glossPieces(text, seen).map((p, i) => typeof p === "string" ? p : <TermLink key={i} text={p.text} term={p.term} />)}</>;
}
