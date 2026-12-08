import { useState } from "react";
import { db, narrationOf } from "../content";
import { useStore } from "../store";
import { useVisit } from "../sim/visit";
import { dayKey, dayOfYear, todayPick, useToday, week } from "../sim/today";
import { QuestionCard } from "./Checkpoint";
import { goStop } from "./StudentDay";
import { goPlace, structureOf } from "./goPlace";

/** Today at Nālandā: one place, one question, its passage once answered, and the week so far. */
export function Today() {
  const now = new Date();
  const key = dayKey(now);
  const days = useToday((s) => s.days);
  const came = useToday((s) => s.came);
  const done = days.includes(key);
  // after answering, the card stays on screen until the visitor leaves the journal
  const [answered, setAnswered] = useState(false);
  const pick = todayPick(now);
  if (!pick) return null;
  const { step } = pick;
  const scene = step.stop ? narrationOf(`narration:student-day.${step.stop}`) : null;
  const title = scene?.title ?? step.title ?? pick.path.title;
  const where = scene?.where ?? (step.place ? db.places.get(step.place)?.names?.en : undefined);
  const go = () => {
    if (step.stop) goStop(step.stop);
    else if (step.place) { useVisit.setState({ panel: null }); goPlace(step.place, null); }
    // the season follows today's date
    useStore.getState().setDay(dayOfYear(now));
  };
  const w = week(days, now);
  const count = w.filter((d) => d.came).length;
  return (
    <section className="today" aria-label="Today at Nālandā">
      <p className="today-kicker">Today at Nālandā · {now.toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
      <h4>{title}</h4>
      <p className="check-meta">{where ? `${where} · ` : ""}from “{pick.path.title}” <button className="linkish" onClick={go}>{step.stop || (step.place && structureOf(step.place)) ? "Go there" : "Read the evidence"}</button></p>
      {done && !answered
        ? <p className="check-meta">Done for today. Tomorrow brings another place and question.</p>
        : <QuestionCard key={pick.question} id={pick.question} onAnswer={() => { setAnswered(true); came(key); }} />}
      <div className="today-week" aria-label={`This week: ${count} of 7 days`}>
        {w.map((d) => <span key={d.key} className={d.came ? "came" : undefined} title={d.key}>{d.label}</span>)}
        <span className="check-meta">{count ? `${count} of the last 7 days` : "A few minutes a day; a missed day costs nothing."}</span>
      </div>
    </section>
  );
}
