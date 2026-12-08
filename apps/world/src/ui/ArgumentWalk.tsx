import { useEffect, useRef } from "react";
import type { Certainty } from "@nalanda/schema";
import { cite, db, narrationOf } from "../content";
import { ARGUMENT_CLAIMS, judge, label, members, options, STONES, type Choice } from "../sim/argument";
import { STONE_PLACE, useWalk } from "../sim/argumentWalk";
import { useStore } from "../store";
import { structureOf } from "./goPlace";
import { Glossed } from "./Glossed";
import { CertaintyMark } from "./Welcome";

const cap = (s: string) => s.charAt(0).toUpperCase() + s.slice(1);
/** Each stone: its name, the term for it, and what the visitor is asked there (our wording). */
const STONE_TEXT: Record<(typeof STONES)[number], { title: string; ask: string }> = {
  thesis: { title: "What is to be proved", ask: "Stand here and state the pakṣa: what will you prove about sound?" },
  reason: { title: "The reason", ask: "Give the hetu: why should anyone accept it?" },
  similar: { title: "A similar case", ask: "Name a dṛṣṭānta that has what you set out to prove, and has your reason too." },
  dissimilar: { title: "A dissimilar case", ask: "Name a case that lacks what you set out to prove, and lacks your reason too." },
};

function thesisText(holds: boolean) {
  const m = members();
  return `${cap(label(m.subject))} is ${holds ? label(m.property) : label("permanent")}`;
}
function argumentSoFar(c: Choice) {
  const parts: string[] = [];
  if (c.holds !== undefined) parts.push(thesisText(c.holds));
  if (c.reason) parts.push(`because it is ${label(c.reason)}`);
  let s = parts.join(", ");
  if (c.similar) s += `; like ${label(c.similar)}`;
  if (c.dissimilar) s += `; unlike ${label(c.dissimilar)}`;
  return s ? s + "." : "";
}

/** The rules come from the treatise; the table of what is produced or knowable is read off its examples. */
function Sources() {
  const claims = ARGUMENT_CLAIMS.map((id) => db.claimsById.get(id)).filter((c) => !!c);
  const least = (["conjecture", "analogy", "inferred", "attested"] as Certainty[]).find((l) => claims.some((c) => c!.certainty === l)) ?? "attested";
  const refs = [...new Set(claims.flatMap((c) => c!.evidence))].filter((e) => e.startsWith("excerpt:dsbc"));
  return (
    <details className="field-source">
      <summary><CertaintyMark level={least} /> Where these rules come from</summary>
      <ul className="step-claims">
        {claims.map((c) => <li key={c!.id}><CertaintyMark level={c!.certainty} /> {c!.certainty}{c!.note ? ` · ${c!.note}` : ""}</li>)}
      </ul>
      <p className="check-meta">{refs.map((r) => { const s = cite(r); return <span key={r}>{s.url ? <a href={s.url} target="_blank" rel="noreferrer">{s.label} ↗</a> : s.label}. </span>; })}
        Our paraphrase of the treatise. No person speaks here: the card applies the treatise's rules to your choices.</p>
    </details>
  );
}

function Verdict({ c }: { c: Choice }) {
  const v = judge({ ...c, holds: c.holds!, reason: c.reason! });
  const m = members();
  return (
    <>
      <p className="argument-line"><b>{argumentSoFar(c)}</b></p>
      <ul className="argument-marks">
        {v.marks.map(({ mark, ok }) => (
          <li key={mark.id} className={ok === true ? "is-right" : ok === false ? "is-wrong" : undefined}>
            <span aria-hidden>{ok === true ? "✓" : ok === false ? "✗" : "?"}</span>{" "}
            <span className="visually-hidden">{ok === true ? "kept" : ok === false ? "broken" : "the sources do not say"}: </span>
            {mark.text} <span className="check-meta" lang="sa-Latn">({mark.name})</span>
          </li>
        ))}
      </ul>
      {v.valid ? (
        <p><strong>The reason holds.</strong>{v.textbook ? " This is the treatise's own worked proof:" : ""}</p>
      ) : v.fault ? (
        <p><strong>{v.fault.en} reason</strong> <span lang="sa-Latn">({v.fault.name})</span>. The treatise's own example of this fault: “{v.fault.example}”</p>
      ) : (
        <p><strong>The sources do not settle this.</strong> The treatise's examples do not say enough about {label(c.reason!)} to judge it.</p>
      )}
      {v.textbook && <blockquote><Glossed text={Object.values(m.statements).join(" ")} /></blockquote>}
      {v.valid && !v.textbook && (
        <p className="check-meta">
          {v.similarOk === false && `${cap(label(c.similar!))} does not fit as the similar case: it must have what is proved and the reason. `}
          {v.dissimilarOk === false && `${cap(label(c.dissimilar!))} does not fit as the dissimilar case: it must lack both. `}
        </p>
      )}
    </>
  );
}

/** Walk the argument: a card that follows the stones in front of Monastery 4, or works on its own from the keyboard. */
export function ArgumentWalk() {
  const { open, at, choice, setAt, pick, start, close } = useWalk();
  const box = useRef<HTMLElement>(null);
  useEffect(() => { if (open) box.current?.querySelector<HTMLElement>("h2")?.focus(); }, [open, at]);
  useEffect(() => {
    if (!open) return;
    const key = (e: KeyboardEvent) => { if (e.key === "Escape" && !e.defaultPrevented) { e.preventDefault(); close(); } };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, [open, close]);
  if (!open) return null;
  const o = options();
  const stone = STONES[at];
  const ready = choice.holds !== undefined && !!choice.reason;
  const staging = narrationOf("narration:argument.staging");
  const goStones = () => { const s = structureOf(STONE_PLACE); if (s) useStore.getState().goTo(s.x, s.z); };
  const choices: { key: string; text: string; on: boolean; set: () => void }[] =
    stone === "thesis" ? [true, false].map((h) => ({ key: String(h), text: thesisText(h), on: choice.holds === h, set: () => pick({ holds: h }) }))
    : stone === "reason" ? o.reasons.map((r) => ({ key: r, text: `Because it is ${label(r)}`, on: choice.reason === r, set: () => pick({ reason: r }) }))
    : stone ? o.others.map((x) => ({ key: x, text: cap(label(x)), on: choice[stone] === x, set: () => pick({ [stone]: x }) }))
    : [];
  return (
    <aside className="card argument-walk" ref={box} aria-label="Walk the argument">
      <button className="close" onClick={close} aria-label="Close">×</button>
      <div className="sub">Walk the argument · Nyāyapraveśa · {at < 4 ? `stone ${at + 1} of 4` : "verdict"}</div>
      <h2 tabIndex={-1}>{stone ? STONE_TEXT[stone].title : "Does it hold?"}</h2>
      {at === 0 && <p className="check-meta"><Glossed text={staging.text ?? ""} /> <button className="linkish" onClick={goStones}>Go to the stones</button></p>}
      {stone ? (
        <>
          <p><Glossed text={STONE_TEXT[stone].ask} /></p>
          <div className="check-choices" role="group" aria-label={STONE_TEXT[stone].title}>
            {choices.map((x) => <button key={x.key} aria-pressed={x.on} className={x.on ? "is-picked" : undefined} onClick={x.set}>{x.text}</button>)}
          </div>
          {argumentSoFar(choice) && <p className="argument-line">So far: {argumentSoFar(choice)}</p>}
          <div className="field-actions">
            {at > 0 && <button onClick={() => setAt(at - 1)}>Back</button>}
            {at < 3 ? <button className="field-primary" onClick={() => setAt(at + 1)}>Next stone</button>
              : <button className="field-primary" disabled={!ready} onClick={() => setAt(4)}>Judge the argument</button>}
          </div>
          {at === 3 && !ready && <p className="check-meta">Set down what is to be proved and a reason first.</p>}
        </>
      ) : (
        <>
          {ready && <Verdict c={choice} />}
          <div className="field-actions"><button className="field-primary" onClick={start}>Try another argument</button></div>
        </>
      )}
      <Sources />
    </aside>
  );
}
