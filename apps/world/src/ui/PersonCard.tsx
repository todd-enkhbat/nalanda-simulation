import { Glossed } from "./Glossed";
import { useEffect, useRef, useState } from "react";
import { useStore } from "../store";
import { useVisit } from "../sim/visit";
import { getResidentWorld, LIVE } from "../scene/People";
import { cite, db } from "../content";
import { ActivityEvidence } from "./ActivityEvidence";
import { ACTIVITIES, sourceAnswer, type ActivityId, type SourceAnswer } from "../sim/activities";
import { CertaintyMark } from "./Welcome";
import { describeNext, nextActivity, residentNames, residentReply, useEncounter } from "../sim/encounter";
import { lineFor } from "../sim/speech";
import { openPalette } from "./paletteState";
import { profileOf } from "../sim/residentProfile";
import { useAcquaintance, type Asked } from "../sim/acquaintance";

const TEACHER_CLAIM = "claim:upadhyaya.duties.takakusu-1896-yijing";
const clock = (hour: number) => { const m = Math.floor(hour * 60) % 1440; return `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`; };

function closeEncounter() {
  useStore.getState().setPerson(null);
  requestAnimationFrame(() => {
    const target = document.querySelector<HTMLButtonElement>(".meet-resident") ?? document.querySelector<HTMLButtonElement>("#walk:not([hidden])") ?? document.querySelector<HTMLButtonElement>(".mast-date");
    target?.focus({preventScroll:true});
  });
}

export function PersonCard() {
  const id = useStore(s => s.person);
  return id === null ? null : <Conversation key={id} id={id}/>;
}

function Conversation({id}: { id: number }) {
  const year = useStore(s => s.year);
  const second = useStore(s => Math.floor(s.hour * 3600));
  const residents = useVisit(s => s.residents);
  const canSpeak = useEncounter(s => s.canSpeak);
  const [answer, setAnswer] = useState<{question:"task" | "next"; text:string} | {question:"why"; sources:SourceAnswer} | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const world = getResidentWorld();
  const agent = world?.agents[id];
  const activity = LIVE.act[id] as ActivityId | undefined;
  // what you said to each other before this meeting, read once when the card opens
  const [before] = useState(() => {
    const a = getResidentWorld()?.agents[id];
    return a ? useAcquaintance.getState().met[identityOf(a, useStore.getState().year)] ?? null : null;
  });
  useEffect(() => {
    const a = getResidentWorld()?.agents[id];
    if (a) useAcquaintance.getState().meet(identityOf(a, useStore.getState().year), clock(useStore.getState().hour));
  }, [id]);
  useEffect(() => {
    heading.current?.focus({preventScroll:true});
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") { e.preventDefault(); closeEncounter(); }
    };
    window.addEventListener("keydown", escape);
    return () => window.removeEventListener("keydown", escape);
  }, []);
  if (!agent || !activity || !world) return null;
  const home = agent.home === "village:baragaon" ? "Baragaon" : db.places.get(agent.home)?.names.en ?? agent.home;
  const shortHome = home.split(" (")[0];
  const role = residentNames[agent.role];
  const identity = identityOf(agent, year);
  const profile = profileOf(agent, world.agents);
  const teacherCertainty = db.claimsById.get(TEACHER_CLAIM)?.certainty ?? "conjecture";
  const nameOf = (i: number) => `${residentNames[world.agents[i].role].toLowerCase()} (resident ${i + 1})`;
  const ask = (q: Asked) => useAcquaintance.getState().ask(identity, q);
  const watch = (i: number) => { useVisit.setState({following:null}); useEncounter.setState({tracking:i,metres:-1}); closeEncounter(); };
  function askWhy() {
    ask("why");
    const excerpt = (ref: string) => ({ ...cite(ref), kind: db.excerpts.get(ref)?.kind });
    setAnswer({question:"why",sources:sourceAnswer(activity!, year, db.claimsById, excerpt, agent!.role)});
  }
  function askNext() {
    ask("next");
    const next = nextActivity(agent!, useStore.getState().hour, activity!, world!);
    setAnswer({question:"next",text:describeNext(next)});
  }
  const line = lineFor(agent, activity, second, !!LIVE.greeting[id]);
  const pulpit = agent.role === "upadhyaya" ? world.pulpits.filter(p => p.home === agent.home)
    .sort((a,b) => Math.hypot(a.pos.x-LIVE.x[id],a.pos.z-LIVE.z[id]) - Math.hypot(b.pos.x-LIVE.x[id],b.pos.z-LIVE.z[id]))[0] : null;
  return <aside className="resident-card" role="dialog" aria-labelledby="resident-name">
    <div className="resident-head">
      <div><p>{shortHome} · {year} CE</p><h2 ref={heading} tabIndex={-1} id="resident-name">{role}</h2></div>
      <button className="resident-close" aria-label="Close resident conversation" onClick={closeEncounter}>×</button>
    </div>
    <p className="resident-task">{ACTIVITIES[activity].label}</p>
    {before && <p className="resident-met">You spoke with this resident {before.times > 1 ? `${before.times} times before, last` : "before,"} at {before.last}{before.asked.length ? `, and asked ${before.asked.map(q => ASKED[q]).join(" and ")}` : ""}.</p>}
    {canSpeak ? <div className="resident-questions" aria-label="Ask the resident">
      <button aria-pressed={answer?.question === "task"} onClick={() => { ask("task"); setAnswer({question:"task",text:residentReply(activity)}); }}>What are you doing?</button>
      <button aria-pressed={answer?.question === "why"} onClick={askWhy}>Why is it done this way?</button>
      <button aria-pressed={answer?.question === "next"} onClick={askNext}>Where are you going next?</button>
    </div> : <p className="resident-note">Walk within speaking distance to ask a question.</p>}
    <div aria-live="polite">{answer && (answer.question === "why" ? <SourcesSay a={answer.sources}/>
      : <blockquote className="resident-answer">{answer.text}<footer>Dialogue written for this visit</footer></blockquote>)}</div>
    <div className="resident-actions">
      <button onClick={() => { useVisit.setState({following:null}); useEncounter.setState({tracking:id,metres:-1}); closeEncounter(); }}>Keep this resident in sight</button>
      <button disabled={residents.includes(identity)} onClick={() => useVisit.setState(s => ({ residents:[...new Set([...s.residents,identity])] }))}>{residents.includes(identity) ? "Saved to journal" : "Remember resident"}</button>
    </div>
    <details className="resident-profile"><summary>About this resident</summary>
      <p className="resident-note">Assigned by the reconstruction, not known of any historical person.</p>
      <ul>
        <li>{profile.standing[0].toUpperCase() + profile.standing.slice(1)} in the community{agent.lay ? " (lay)" : ""}.</li>
        {profile.cell !== null && <li>Sleeps in cell {profile.cell} of {shortHome}{agent.galleryHome ? ", in the upper gallery" : ""}.</li>}
        {profile.cellmate !== null && <li>Shares the cell with a {nameOf(profile.cellmate)}. <button className="linkish" onClick={() => watch(profile.cellmate!)}>Show them</button></li>}
        {profile.pupilOfCellmate && <li>The model makes that cellmate this pupil's teacher. Yijing describes a pupil attending and serving his teacher at the first and last night watches; that he shares the teacher's cell is the reconstruction's choice. <CertaintyMark level={teacherCertainty}/> practice ({teacherCertainty}), <CertaintyMark level="conjecture"/> pairing. <button className="linkish" onClick={() => { closeEncounter(); openPalette(TEACHER_CLAIM.replace(/^claim:/, "")); }}>Source</button></li>}
        {profile.pupils.length > 0 && <li>Teaches {profile.pupils.length === 1 ? "the pupil" : `${profile.pupils.length} pupils`} who share the cell.</li>}
        {profile.companion !== null && <li>Keeps company with a {nameOf(profile.companion)}.</li>}
      </ul>
    </details>
    <details className="resident-evidence"><summary>Evidence for this encounter</summary>
      <p>This resident’s identity, schedule and words are reconstructed. The source below describes the underlying practice.</p>
      {agent.galleryHome && <p>The upper gallery, chosen cell and stair journey are an illustrative assignment in this reconstruction.</p>}
      <ActivityEvidence id={activity} year={year} role={agent.role}/>
      {line && <p><em>{line.form === "action" ? "Modeled action" : "Overheard in the scene"}</em> · {line.text}<br/>{line.src}</p>}
      {pulpit && <p><em>Teaching seat</em> · {pulpit.subject}. The model assigns this subject to the seat.</p>}
      <p><em>Dress</em> · {agent.lay ? "White cloth, modeled by analogy with contemporary art." : "Ochre to maroon kāṣāya robes, with variation in how residents cover the shoulder."}</p>
    </details>
  </aside>;
}

/** Not the resident speaking: the passage behind the practice, marked as a quotation or as our wording, with its certainty. */
function SourcesSay({a}: {a: SourceAnswer}) {
  return <div className="resident-answer sources-say">
    <p className="sources-say-head"><CertaintyMark level={a.certainty}/> What the sources say · {a.certainty}</p>
    {a.passage && (a.passage.kind === "quote"
      ? <blockquote>“<Glossed text={a.passage.text} />”</blockquote>
      : <p><Glossed text={a.passage.text} /> <em>(our summary of the source)</em></p>)}
    {!a.passage && a.claim && <p>The claim is linked below; its passage is not held in this edition.</p>}
    {a.caveat && <p className="resident-note">{a.caveat}</p>}
    {a.passage && <footer>{a.passage.url ? <a href={a.passage.url} target="_blank" rel="noreferrer">{a.passage.label} ↗</a> : a.passage.label}</footer>}
  </div>;
}

const ASKED: Record<Asked, string> = { task: "what they were doing", why: "why it is done that way", next: "where they were going" };

/** The identity the journal and the memory of past conversations share. */
function identityOf(agent: { id: number; role: keyof typeof residentNames; home: string }, year: number) {
  const home = agent.home === "village:baragaon" ? "Baragaon" : db.places.get(agent.home)?.names.en ?? agent.home;
  return `${residentNames[agent.role]} · ${home.split(" (")[0]} · resident ${agent.id + 1} (${year} CE)`;
}
