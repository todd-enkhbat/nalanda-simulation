import { useState } from "react";
import { cite, db } from "../content";
import { useStore } from "../store";
import { useVisit } from "../sim/visit";
import { questionLimit, teacherReading, type SavedQuestion } from "../sim/teacher";

function Answer({ entry }: { entry: SavedQuestion }) {
  const result = teacherReading(entry.question, entry.year, db.claimsById);
  if (result.kind === "no-match") {
    return <p role="status">There is no matching passage for {entry.year} CE in the teacher’s reading list.</p>;
  }
  const passage = cite(result.excerpt);
  return <div aria-live="polite">
    <p>{result.kind === "draft"
      ? "This question leads to a draft claim. You can inspect the witness while the claim awaits review."
      : "The teacher points you to this passage in the reviewed reading list."}</p>
    <details className="field-source" key={result.excerpt} open={result.kind === "reviewed" || undefined}>
      <summary>Read the witness · {result.claim.review.state} · {result.claim.certainty}</summary>
      <p>{passage.text}</p>
      {passage.url ? <a href={passage.url} target="_blank" rel="noreferrer">{passage.label} ↗</a> : <small>{passage.label}</small>}
      <p className="field-muted">{result.claim.note}</p>
    </details>
  </div>;
}

export function TeacherQuestions() {
  const year = useStore(s => s.year);
  const [question, setQuestion] = useState("");
  const [asked, setAsked] = useState<SavedQuestion | null>(null);
  return <form className="field-article" onSubmit={event => {
    event.preventDefault();
    const text = question.trim();
    if (!text) return;
    const entry = { year, question: text };
    setAsked(entry);
    useVisit.setState(s => ({
      questions: [...s.questions.filter(q => q.question !== text || q.year !== year), entry].slice(-12),
    }));
  }}>
    <label>Ask the teacher · {year} CE
      <input placeholder="How did residents tell time?" value={question} required maxLength={questionLimit}
        onChange={event => {setQuestion(event.target.value); setAsked(null);}} />
    </label>
    <button type="submit" disabled={!question.trim()}>Find a passage</button>
    {asked?.year === year && <Answer entry={asked} />}
  </form>;
}

export function QuestionJournal() {
  const entries = useVisit(s => s.questions);
  const [replay, setReplay] = useState<SavedQuestion | null>(null);
  if (!entries.length) return null;
  return <section>
    <h3>Questions for the teacher</h3>
    {[...entries].reverse().map(entry => <div className="field-article" key={entry.year + entry.question}>
      <p>{entry.question} · {entry.year} CE</p>
      <button onClick={() => setReplay(entry)}>Replay question</button>
      {entry.year === replay?.year && entry.question === replay.question && <Answer entry={entry}/>}
    </div>)}
  </section>;
}
