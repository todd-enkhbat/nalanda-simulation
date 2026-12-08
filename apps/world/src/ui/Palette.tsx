/**
 * Command palette (`/` or ⌘K): search every place, claim, person, text and source, read the evidence in place,
 * and go there. Typing a year in the timeline's range ("Temple 3 650") also sets the year.
 * Loaded on first use, so the index and the people and text records stay out of the main chunk.
 */
import { useEffect, useMemo, useRef, useState } from "react";
import type { Certainty, Claim } from "@nalanda/schema";
import { CERTAINTY_MEANING } from "@nalanda/schema/certainty";
import { db, cite } from "../content";
import { useStore, type Mode } from "../store";
import { useReview } from "../sim/review";
import { useVisit } from "../sim/visit";
import { goPlace, structureOf } from "./goPlace";
import { pretty } from "./Card";
import { CertaintyMark, openWelcome } from "./Welcome";
import { closePalette, usePalette } from "./paletteState";
import { entry, search, type Entry, type Kind } from "../search/search";
import { TermEntry } from "./Glossed";
import { Connections } from "./Connections";

type Json = Record<string, any>;
const load = (mods: Record<string, unknown>) => Object.values(mods).map((m: any) => (m.default ?? m) as Json);
const people = new Map(load(import.meta.glob("../../../../content/people/*.json", { eager: true })).map((p) => [p.id as string, p]));
const texts = new Map(load(import.meta.glob("../../../../content/texts/*.json", { eager: true })).map((t) => [t.id as string, t]));

const readable = (id: string) => (id.split(":").pop() ?? id).replaceAll("-", " ");
/** Display name of any entity id. */
export function nameOf(id: string): string {
  return db.places.get(id)?.names?.en ?? people.get(id)?.names?.en ?? texts.get(id)?.titles?.en
    ?? db.sources.get(id)?.citation.title ?? db.roles.get(id)?.names?.en ?? readable(id);
}
const property = (p: string) => p.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase());
const sourceOf = (ref: string) => db.excerpts.get(ref)?.source ?? ref;

interface Command { id: string; title: string; subtitle: string; run: () => void }
const setMode = (mode: Mode) => () => useStore.getState().setMode(mode);
const panel = (p: "day" | "research") => () => {
  useStore.setState({ map: false, selected: null, artifact: null, guide: false, journal: false, folio: null, person: null });
  useVisit.setState({ panel: p });
};
const COMMANDS: Command[] = [
  { id: "cmd:reconstruction", title: "Reconstruction view", subtitle: "Buildings as reconstructed", run: setMode("reconstruction") },
  { id: "cmd:evidence", title: "Evidence view", subtitle: "Colour every part by how sure it is", run: setMode("evidence") },
  { id: "cmd:plan", title: "Plan view", subtitle: "The campus from above, with survey outlines", run: setMode("plan") },
  { id: "cmd:map", title: "Open the map", subtitle: "Shortcut M", run: () => useStore.setState({ map: true }) },
  { id: "cmd:research", title: "Research", subtitle: "Timeline, sources, bibliography and corrections", run: panel("research") },
  { id: "cmd:journal", title: "Student’s journal", subtitle: "Follow a student through the day", run: () => { useReview.setState({ path: "path:day-680" }); panel("day")(); } },
  { id: "cmd:today", title: "Today at Nālandā", subtitle: "One place and one question for today, a few minutes long", run: () => { useReview.setState({ path: "overview" }); panel("day")(); } },
  { id: "cmd:overview", title: "Your journal", subtitle: "Paths, folios, words and evidence so far · shortcut J", run: () => { useReview.setState({ path: "overview" }); panel("day")(); } },
  { id: "cmd:glossary", title: "Glossary", subtitle: "Words from the sources and what they mean", run: () => { useReview.setState({ path: "glossary" }); panel("day")(); } },
  { id: "cmd:how-we-know", title: "How do we know?", subtitle: "A path through seals, layers, inscriptions and witnesses", run: () => { useReview.setState({ path: "path:evidence" }); panel("day")(); } },
  { id: "cmd:end-path", title: "How did Nālandā end?", subtitle: "A path through the burnt layers, the chronicle and the eyewitness", run: () => { useReview.setState({ path: "path:end" }); panel("day")(); } },
  { id: "cmd:review", title: "Review questions", subtitle: "Questions from your paths that are due again", run: () => { useReview.setState({ reviewing: true }); panel("day")(); } },
  { id: "cmd:labels", title: "Toggle place labels", subtitle: "Names floating over the buildings", run: () => useStore.getState().setLabels(!useStore.getState().labels) },
  { id: "cmd:light", title: "Graphics: Light", subtitle: "Fastest", run: () => useStore.setState({ quality: "low" }) },
  { id: "cmd:balanced", title: "Graphics: Balanced", subtitle: "Sharper, ambient occlusion", run: () => useStore.setState({ quality: "medium" }) },
  { id: "cmd:finest", title: "Graphics: Finest", subtitle: "Highest resolution and shadows", run: () => useStore.setState({ quality: "high" }) },
  { id: "cmd:welcome", title: "How this works", subtitle: "Certainty levels and controls", run: openWelcome },
];

function linkedClaims(sourceId: string) {
  return db.claims.filter((c) => [...(c.evidence ?? []), ...(c.alternatives ?? []).flatMap((a) => a.evidence ?? [])].some((r) => sourceOf(r) === sourceId));
}

function buildIndex(): Entry[] {
  const out: Entry[] = COMMANDS.map((c) => entry("command", c.id, c.title, c.subtitle));
  for (const [id, p] of db.places) out.push(entry("place", id, p.names?.en ?? readable(id), p.type ? property(p.type) : "Place", p.asiDesignation, p.names));
  for (const [id, p] of people) out.push(entry("person", id, p.names?.en ?? readable(id), "Person", p.names));
  for (const [id, t] of texts) out.push(entry("text", id, t.titles?.en ?? readable(id), "Text", t.titles));
  for (const [id, x] of db.subjects) out.push(entry("subject", id, x.names.en, "Subject of study", x.names, x.description));
  for (const [id, t] of db.terms) out.push(entry("term", id, t.names.iast ?? t.names.en, "Glossary", t.names, t.matches, t.definition));
  for (const [id, s] of db.sources) out.push(entry("source", id, s.citation.title, [(s.citation.authors ?? []).join(", "), s.citation.year].filter(Boolean).join(" · ")));
  for (const c of db.claims) {
    const value = pretty(c.value);
    out.push(entry("claim", c.id, `${nameOf(c.subject)} · ${property(c.property)}`, value.length > 120 ? value.slice(0, 117) + "…" : value,
      value, c.note, c.certainty, c.status, readable(c.id.split(".")[1] ?? ""), ...(c.alternatives ?? []).map((a) => pretty(a.value))));
  }
  return out;
}

const KIND_LABEL: Record<Kind, string> = { command: "Command", place: "Place", claim: "Claim", person: "Person", text: "Text", source: "Source", term: "Term", subject: "Subject" };

/** Open the card of the claim's place and bring the claim into view. */
function openClaim(c: Claim, year: number | null) {
  goPlace(c.subject, year);
  setTimeout(() => {
    const row = document.getElementById(c.id);
    if (!row) return;
    row.querySelector("details")?.setAttribute("open", "");
    row.scrollIntoView({ block: "center" });
    row.classList.add("claim-found");
    setTimeout(() => row.classList.remove("claim-found"), 2400);
  }, 120);
}

function ClaimList({ claims, pick }: { claims: Claim[]; pick: (id: string) => void }) {
  if (!claims.length) return <p className="pal-muted">No claims about this yet. The sources may be silent, or not yet entered.</p>;
  return <ul className="pal-claims">{claims.slice(0, 30).map((c) => (
    <li key={c.id}><button onClick={() => pick(c.id)}><CertaintyMark level={c.certainty} />{property(c.property)}: {pretty(c.value).slice(0, 90)}</button></li>
  ))}{claims.length > 30 && <li className="pal-muted">and {claims.length - 30} more</li>}</ul>;
}

function Detail({ e, year, act, pick }: { e: Entry; year: number | null; act: () => void; pick: (id: string) => void }) {
  if (e.kind === "command") return <div className="pal-detail"><h3>{e.title}</h3><p>{e.subtitle}</p><button className="pal-go" onClick={act}>Run</button></div>;
  if (e.kind === "claim") {
    const c = db.claimsById.get(e.id)!;
    const atPlace = db.places.has(c.subject);
    return <div className="pal-detail">
      <p className="pal-over">{nameOf(c.subject)}</p>
      <h3>{property(c.property)}</h3>
      <p className="pal-cert"><CertaintyMark level={c.certainty as Certainty} /> <b>{c.certainty}</b> · {CERTAINTY_MEANING[c.certainty as Certainty]}
        {c.status !== "accepted" && <> · <b>{c.status}</b></>} · review: {c.review?.state ?? "draft"}</p>
      <p className="pal-value">{pretty(c.value)}{c.unit ? ` ${c.unit}` : ""}</p>
      {c.valid && <p className="pal-muted">Applies {c.valid.start ? `from ${c.valid.start.earliest}–${c.valid.start.latest}` : ""}{c.valid.end ? ` until ${c.valid.end.earliest}–${c.valid.end.latest}` : ""} CE</p>}
      {c.note && <p className="pal-note">{c.note}</p>}
      <h4>Evidence</h4>
      <ul className="pal-cites">{(c.evidence ?? []).map((ref) => { const ci = cite(ref); return <li key={ref}>{ci.url ? <a href={ci.url} target="_blank" rel="noreferrer">{ci.label} ↗</a> : ci.label}</li>; })}</ul>
      {(c.alternatives ?? []).length > 0 && <><h4>Alternatives</h4><ul className="pal-cites">{c.alternatives.map((a, i) => <li key={i}>{pretty(a.value)} <em>({a.certainty})</em></li>)}</ul></>}
      {atPlace && <button className="pal-go" onClick={act}>Open at {nameOf(c.subject)}{year !== null ? `, ${year} CE` : ""}</button>}
    </div>;
  }
  if (e.kind === "place") {
    const claims = db.claims.filter((c) => c.subject === e.id);
    return <div className="pal-detail">
      <p className="pal-over">{e.subtitle}</p><h3>{e.title}</h3>
      <button className="pal-go" onClick={act}>{structureOf(e.id) ? "Go there" : "Read the evidence"}{year !== null ? ` in ${year} CE` : ""}</button>
      <Connections id={e.id} open={pick} title="What was studied here" />
      <h4>{claims.length} claims</h4><ClaimList claims={claims} pick={pick} />
    </div>;
  }
  if (e.kind === "term") {
    const t = db.terms.get(e.id)!;
    return <div className="pal-detail"><p className="pal-over">Glossary</p><TermEntry term={t} onTerm={(r) => pick(r.id)} /></div>;
  }
  if (e.kind === "subject") {
    const x = db.subjects.get(e.id)!;
    return <div className="pal-detail">
      <p className="pal-over">Subject of study</p><h3>{x.names.en}{x.names.iast && x.names.iast !== x.names.en ? <> · <i lang="sa-Latn">{x.names.iast}</i></> : null}</h3>
      <p>{x.description}</p>
      {x.term && <p><button className="linkish" onClick={() => pick(x.term!)}>Glossary entry</button></p>}
      <Connections id={e.id} open={pick} />
      <h4>Claims</h4><ClaimList claims={x.claims.map((c) => db.claimsById.get(c)!).filter(Boolean)} pick={pick} />
      <p className="pal-muted">Our paraphrase of the claims · review: {x.review.state}</p>
    </div>;
  }
  if (e.kind === "source") {
    const s = db.sources.get(e.id)!;
    const url = s.access?.online ?? s.citation.url;
    return <div className="pal-detail">
      <p className="pal-over">{e.subtitle}</p><h3>{s.citation.title}</h3>
      <p className="pal-muted">{s.access?.status ?? "access unrecorded"}{s.license?.allowed ? ` · reuse: ${s.license.allowed.replaceAll("-", " ")}` : ""}</p>
      {url && <a className="pal-go" href={url} target="_blank" rel="noreferrer">Publication record ↗</a>}
      <h4>Claims citing it</h4><ClaimList claims={linkedClaims(e.id)} pick={pick} />
    </div>;
  }
  // person or text
  const claims = db.claims.filter((c) => c.subject === e.id);
  const links = (e.kind === "text" ? texts.get(e.id)?.links : people.get(e.id)?.links) as Record<string, string> | undefined;
  return <div className="pal-detail">
    <p className="pal-over">{KIND_LABEL[e.kind]}</p><h3>{e.title}</h3>
    {links && <p>{Object.entries(links).map(([k, href]) => <a key={k} href={href} target="_blank" rel="noreferrer">{property(k)} ↗ </a>)}</p>}
    <Connections id={e.id} open={pick} />
    <h4>Claims</h4><ClaimList claims={claims} pick={pick} />
  </div>;
}

export default function Palette() {
  const initial = usePalette((s) => s.query);
  const [q, setQ] = useState(initial);
  const [active, setActive] = useState(0);
  /** A record opened from the detail pane; shown until the selection moves. */
  const index = useMemo(buildIndex, []);
  const [pinned, setPinned] = useState<Entry | null>(() => { const p = usePalette.getState().pin; return p ? index.find((x) => x.id === p) ?? null : null; });
  const input = useRef<HTMLInputElement>(null);
  const list = useRef<HTMLUListElement>(null);
  const { query, hits } = useMemo(() => search(index, q), [index, q]);
  const yearOnly = query.year !== null && !query.terms.length;
  const rows = useMemo(() => {
    const r = hits.map((h) => h.entry);
    if (yearOnly) r.unshift(entry("command", "cmd:year", `Go to ${query.year} CE`, "Set the timeline to this year"));
    return r;
  }, [hits, yearOnly, query.year]);
  const current = pinned ?? rows[Math.min(active, rows.length - 1)];

  useEffect(() => { input.current?.focus(); }, []);
  // a new query clears the pinned record, but not on opening (a record may have been asked for)
  const first = useRef(true);
  useEffect(() => { if (first.current) { first.current = false; return; } setActive(0); setPinned(null); }, [q]);
  useEffect(() => { list.current?.querySelector(`[data-i="${active}"]`)?.scrollIntoView({ block: "nearest" }); }, [active]);

  function run(e: Entry | undefined) {
    if (!e) return;
    const year = query.year;
    if (e.kind === "command") {
      if (e.id === "cmd:year") useStore.getState().setYear(year!);
      else COMMANDS.find((c) => c.id === e.id)?.run();
    } else if (e.kind === "place") goPlace(e.id, year);
    else if (e.kind === "claim") {
      const c = db.claimsById.get(e.id)!;
      if (!db.places.has(c.subject)) return; // read it here; it has no place to open
      openClaim(c, year);
    } else if (e.kind === "source") {
      const s = db.sources.get(e.id)!;
      const url = s.access?.online ?? s.citation.url;
      if (url) window.open(url, "_blank", "noreferrer");
      return;
    } else return;
    closePalette();
  }
  /** Show another record (from a claim list in the detail pane) without changing the search. */
  function pick(id: string) {
    const e = index.find((x) => x.id === id);
    if (e) setPinned(e);
  }

  function key(ev: React.KeyboardEvent) {
    if (ev.key === "ArrowDown") { ev.preventDefault(); setPinned(null); setActive((a) => Math.min(rows.length - 1, a + 1)); }
    else if (ev.key === "ArrowUp") { ev.preventDefault(); setPinned(null); setActive((a) => Math.max(0, a - 1)); }
    else if (ev.key === "Enter") { ev.preventDefault(); run(current); }
    else if (ev.key === "Escape") { ev.preventDefault(); ev.stopPropagation(); closePalette(); }
  }

  return (
    <div className="pal-scrim" onPointerDown={(e) => { if (e.target === e.currentTarget) closePalette(); }}>
      <div className="pal" role="dialog" aria-modal="true" aria-label="Search the evidence" onKeyDown={key}>
        <div className="pal-bar">
          <input ref={input} value={q} onChange={(e) => setQ(e.target.value)} placeholder="Search places, people, claims, sources… or a year"
            role="combobox" aria-expanded={rows.length > 0} aria-controls="pal-list" aria-autocomplete="list"
            aria-activedescendant={rows.length ? `pal-${active}` : undefined} spellCheck={false} />
          <kbd>esc</kbd>
        </div>
        <div className="pal-body">
          <ul id="pal-list" ref={list} role="listbox" className="pal-list" aria-label="Results">
            {rows.map((e, i) => (
              <li key={e.id} id={`pal-${i}`} data-i={i} role="option" aria-selected={i === active}
                onPointerMove={() => { if (i !== active) { setActive(i); setPinned(null); } }} onClick={() => run(e)}>
                <span className={`pal-kind k-${e.kind}`}>{KIND_LABEL[e.kind]}</span>
                <span className="pal-title">{e.title}</span>
                {e.subtitle && <span className="pal-sub">{e.subtitle}</span>}
              </li>
            ))}
            {!rows.length && <li className="pal-empty">{q.trim()
              ? "Nothing in the evidence database matches. The sources may be silent on this."
              : `Search ${db.places.size} places, ${people.size} people, ${texts.size} texts, ${db.claims.length} claims and ${db.sources.size} sources. Add a year to travel in time.`}</li>}
          </ul>
          {current && <Detail key={current.id} e={current} year={query.year} act={() => run(current)} pick={pick} />}
        </div>
        <p className="pal-foot"><kbd>↑</kbd><kbd>↓</kbd> choose · <kbd>↵</kbd> go · <kbd>/</kbd> or <kbd>⌘K</kbd> to open</p>
      </div>
    </div>
  );
}
