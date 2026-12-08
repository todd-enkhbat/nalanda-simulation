import { Glossed } from "./Glossed";
import { useEffect, useState } from "react";
import type { Certainty } from "@nalanda/schema";
import { CERTAINTY_MEANING } from "@nalanda/schema/certainty";
import { cite, db } from "../content";
import { choiceOrder, DAY_PATH, pathQuestions, placeOfQuestion, type Path } from "../sim/studyPaths";
import { dueIds, untilText, useReview } from "../sim/review";
import { CertaintyMark } from "./Welcome";
import { GoThere } from "./GoThere";

const RANK: Certainty[] = ["attested", "inferred", "analogy", "conjecture"];
/** A question is only as sure as the least sure claim it rests on. */
function certaintyOf(claims: string[]): { level: Certainty; note?: string } {
  let level: Certainty = "attested", note: string | undefined;
  for (const id of claims) {
    const c = db.claimsById.get(id);
    const l = c?.certainty ?? "conjecture";
    if (RANK.indexOf(l) >= RANK.indexOf(level)) { level = l; note = c?.note; }
  }
  return { level, note };
}

/** One retrieval question: pick, then see whether the source agrees, with the passage and how sure it is. */
/** `where`: after answering, offer the place the question belongs to (for review, where the question comes without its step). */
export function QuestionCard({ id, onDone, onAnswer, where }: { id: string; onDone?: () => void; onAnswer?: (right: boolean) => void; where?: boolean }) {
  const q = db.questions.get(id);
  const answer = useReview((s) => s.answer);
  const [picked, setPicked] = useState<number | null>(null);
  if (!q) return null;
  const order = choiceOrder(q.id, q.choices.length);
  const right = q.choices.findIndex((c) => c.correct);
  const passage = cite(q.passage);
  const kind = db.excerpts.get(q.passage)?.kind;
  const sure = certaintyOf(q.claims);
  const status = [...new Set(q.claims.map((c) => db.claimsById.get(c)?.status).filter((x): x is NonNullable<typeof x> => !!x && x !== "accepted"))];
  const pick = (i: number) => {
    if (picked !== null) return;
    setPicked(i);
    answer(q.id, i === right, i);
    onAnswer?.(i === right);
  };
  return (
    <fieldset className="check-q">
      <legend>{q.prompt}</legend>
      <div className="check-choices">
        {order.map((i) => (
          <button key={i} onClick={() => pick(i)} disabled={picked !== null}
            className={picked === null ? undefined : i === right ? "is-right" : i === picked ? "is-wrong" : undefined}
            >
            {q.choices[i].text}
            {picked !== null && i === right && <span className="sr-mark"> ✓ <span className="visually-hidden">right answer</span></span>}
            {picked !== null && i === picked && i !== right && <span className="sr-mark"> ✗ <span className="visually-hidden">your answer</span></span>}
          </button>
        ))}
      </div>
      {picked !== null && (
        <div className="check-result" role="status">
          <p><strong>{picked === right ? "Yes." : "Not quite."}</strong>{picked !== right && q.choices[picked].why ? ` ${q.choices[picked].why}` : ""}</p>
          {passage.text && (kind === "quote"
            ? <blockquote>“<Glossed text={passage.text} />”</blockquote>
            : <p className="check-passage"><Glossed text={passage.text} /> <em>(our summary of the source)</em></p>)}
          <p className="check-meta">
            {passage.url ? <a href={passage.url} target="_blank" rel="noreferrer">{passage.label} ↗</a> : passage.label}
          </p>
          <p className="check-meta"><CertaintyMark level={sure.level} /> {sure.level}: {CERTAINTY_MEANING[sure.level]}
            {sure.level !== "attested" && sure.note ? ` ${sure.note}` : ""}</p>
          {status.length > 0 && <p className="check-meta">Status of the claim: <b>{status.join(", ")}</b>{status.includes("disputed") ? ". Scholars do not agree on this; the database records it as one reading." : "."}</p>}
          {where && placeOfQuestion(q.id) && <p className="check-meta">Where this belongs: <GoThere place={placeOfQuestion(q.id)!} /></p>}
          {onDone && <button className="field-primary" onClick={onDone}>Next</button>}
        </div>
      )}
    </fieldset>
  );
}

/** "Check yourself" at the end of a stop: its questions, one after another; already answered ones show their next review. */
export function Checkpoint({ ids }: { ids: string[] }) {
  const cards = useReview((s) => s.cards);
  // the question on screen stays until "Next", even though answering it changes which ones are unanswered
  const [current, setCurrent] = useState<string | null>(() => ids.find((id) => !useReview.getState().cards[id]) ?? null);
  if (!ids.length) return null;
  const nextFresh = () => ids.find((id) => id !== current && !useReview.getState().cards[id]) ?? null;
  return (
    <section className="checkpoint" aria-label="Check yourself">
      <h4>Check yourself</h4>
      {current ? (
        <QuestionCard key={current} id={current} onDone={() => setCurrent(nextFresh())} />
      ) : (
        <p className="check-meta">
          {ids.length === 1 ? "Answered. It comes" : `All ${ids.length} answered. They come`} back for review{" "}
          {untilText(Math.min(...ids.map((id) => cards[id]?.due ?? Infinity)), Date.now())}, which is what makes {ids.length === 1 ? "it" : "them"} stick.{" "}
          <button className="linkish" onClick={() => setCurrent(ids[0])}>Try {ids.length === 1 ? "it" : "them"} again</button>
        </p>
      )}
    </section>
  );
}

/** What the path is for, and how far along the learner is. */
export function PathGoals({ path = DAY_PATH }: { path?: Path }) {
  const cards = useReview((s) => s.cards);
  const all = pathQuestions(path);
  const answered = all.filter((id) => cards[id]).length;
  const holding = all.filter((id) => (cards[id]?.box ?? 0) >= 2).length;
  return (
    <details className="path-goals">
      <summary>What you’ll learn · {answered} of {all.length} questions answered{holding ? ` · ${holding} remembered after a gap` : ""}</summary>
      <ul>{path.objectives.map((o) => <li key={o}>{o}</li>)}</ul>
      <p className="check-meta">Each step ends with a short check. Questions come back after a day, then three, seven and twenty-one, which is what makes them stay. A missed day costs nothing.</p>
    </details>
  );
}

/** Questions due again, one at a time. */
export function ReviewDeck() {
  const cards = useReview((s) => s.cards);
  const reviewing = useReview((s) => s.reviewing);
  // the deck is fixed when it opens, so answering does not reshuffle it mid-way
  const [deck, setDeck] = useState<string[] | null>(null);
  const [at, setAt] = useState(0);
  const due = dueIds(cards, Date.now()).filter((id) => db.questions.has(id));
  const next = Object.values(cards).map((c) => c.due).filter((d) => d > Date.now()).sort((a, b) => a - b)[0];
  const start = () => { setDeck(due); setAt(0); useReview.setState({ reviewing: true }); };
  const stop = () => { setDeck(null); useReview.setState({ reviewing: false }); };
  // opened from the palette: start straight away
  useEffect(() => { if (reviewing && deck === null && due.length) start(); }, [reviewing]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!Object.keys(cards).length) return null;
  return (
    <section className="review-deck" aria-label="Review">
      <h4>Review</h4>
      {deck && at < deck.length ? (
        <>
          <p className="check-meta">{at + 1} of {deck.length}</p>
          <QuestionCard key={deck[at] + at} id={deck[at]} where onDone={() => (at + 1 < deck.length ? setAt(at + 1) : stop())} />
        </>
      ) : due.length ? (
        <button className="field-primary" onClick={start}>Review {due.length} question{due.length === 1 ? "" : "s"} due now</button>
      ) : (
        <p className="check-meta">Nothing due.{next ? ` The next question comes back ${untilText(next, Date.now())}.` : ""}</p>
      )}
    </section>
  );
}
