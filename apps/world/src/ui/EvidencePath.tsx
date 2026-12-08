import { useState } from "react";
import type { Claim } from "@nalanda/schema";
import { cite, db } from "../content";
import { EVIDENCE_PATH, type Path } from "../sim/studyPaths";
import { useReview } from "../sim/review";
import { useVisit } from "../sim/visit";
import { pretty } from "./Card";
import { Checkpoint, PathGoals, ReviewDeck } from "./Checkpoint";
import { structureOf } from "./goPlace";
import { GoThere } from "./GoThere";
import { CertaintyMark } from "./Welcome";
import { Connections } from "./Connections";
import { entityName } from "../sim/connections";

const placeName = (id: string) => db.places.get(id)?.names.en ?? id;

/** The claims a step's questions rest on, each with its certainty, status and first citation. */
function StepClaims({ questions }: { questions: string[] }) {
  const ids = [...new Set(questions.flatMap((q) => db.questions.get(q)?.claims ?? []))];
  const claims = ids.map((id) => db.claimsById.get(id)).filter((c): c is Claim => !!c);
  return (
    <details className="field-source">
      <summary>The claims behind this step</summary>
      <ul className="step-claims">
        {claims.map((c) => {
          const src = cite(c.evidence[0]);
          return (
            <li key={c.id}>
              <CertaintyMark level={c.certainty} /> {pretty(c.value)}{c.unit ? ` ${c.unit}` : ""}
              <span className="check-meta"> · {c.certainty}{c.status !== "accepted" ? `, ${c.status}` : ""} · {src.url ? <a href={src.url} target="_blank" rel="noreferrer">{src.label} ↗</a> : src.label}</span>
            </li>
          );
        })}
      </ul>
    </details>
  );
}

/** The step last open on each path, so going somewhere and reopening the journal returns to it. */
const lastStep = new Map<string, number>();

/** A path of places ("How do we know?", "How did Nālandā end?"): stand at a place, read what one source says, check yourself. */
export function EvidencePath({ path: PATH = EVIDENCE_PATH }: { path?: Path }) {
  const cards = useReview((s) => s.cards);
  const [at, go] = useState(() => lastStep.get(PATH.id) ?? Math.max(0, PATH.steps.findIndex((s) => s.questions.some((q) => !useReview.getState().cards[q]))));
  const setAt = (i: number) => { lastStep.set(PATH.id, i); go(i); };
  const step = PATH.steps[at];
  const here = step.place && structureOf(step.place);
  return (
    <>
      <div className="field-kicker">{PATH.kicker}</div>
      <h2>{PATH.title}</h2>
      <PathGoals path={PATH} />
      {PATH.sensitive && <p className="check-meta">This history is contested and painful. Each step says what one witness says, and how sure that is; the whole inquiry, every witness side by side, is in <button className="linkish" onClick={() => useVisit.setState({ panel: "research" })}>Research</button>.</p>}
      <ReviewDeck />
      <nav className="stop-list" aria-label="Choose a step">
        {PATH.steps.map((s, i) => (
          <button key={i} aria-current={i === at ? "step" : undefined} onClick={() => setAt(i)}>
            <span>{i + 1}</span> {s.title}
            {s.questions.every((q) => cards[q]) && <small aria-label="answered">✓</small>}
          </button>
        ))}
      </nav>
      <article className="field-article">
        <div className="field-kicker">{step.place ? placeName(step.place) : ""}</div>
        <h3>{step.title}</h3>
        {step.place && <GoThere place={step.place} mode={here ? "evidence" : undefined} className="field-primary" label={here ? "Go there, in evidence view" : undefined} onGo={() => lastStep.set(PATH.id, at)} />}
        <Checkpoint key={at} ids={step.questions} />
        {step.focus?.map((id) => <Connections key={id} id={id} title={`${entityName(id)}: who and what the sources link`} />)}
        <StepClaims questions={step.questions} />
        {at + 1 < PATH.steps.length && <button className="linkish" onClick={() => setAt(at + 1)}>Next step: {PATH.steps[at + 1].title}</button>}
      </article>
    </>
  );
}
