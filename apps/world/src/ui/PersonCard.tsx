import { useEffect, useRef, useState } from "react";
import { useStore } from "../store";
import { useVisit } from "../sim/visit";
import { getResidentWorld, LIVE } from "../scene/People";
import { db } from "../content";
import { ActivityEvidence } from "./ActivityEvidence";
import { ACTIVITIES, type ActivityId } from "../sim/activities";
import { describeNext, nextActivity, residentNames, residentReply, useEncounter } from "../sim/encounter";
import { lineFor } from "../sim/speech";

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
  const [answer, setAnswer] = useState<{question:"task" | "next"; text:string} | null>(null);
  const heading = useRef<HTMLHeadingElement>(null);
  const world = getResidentWorld();
  const agent = world?.agents[id];
  const activity = LIVE.act[id] as ActivityId | undefined;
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
  const identity = `${role} · ${shortHome} · resident ${agent.id + 1} (${year} CE)`;
  function askNext() {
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
    {canSpeak ? <div className="resident-questions" aria-label="Ask the resident">
      <button aria-pressed={answer?.question === "task"} onClick={() => setAnswer({question:"task",text:residentReply(activity)})}>What are you doing?</button>
      <button aria-pressed={answer?.question === "next"} onClick={askNext}>Where are you going next?</button>
    </div> : <p className="resident-note">Walk within speaking distance to ask a question.</p>}
    <div aria-live="polite">{answer && <blockquote className="resident-answer">{answer.text}<footer>Dialogue written for this visit</footer></blockquote>}</div>
    <div className="resident-actions">
      <button onClick={() => { useVisit.setState({following:null}); useEncounter.setState({tracking:id,metres:-1}); closeEncounter(); }}>Keep this resident in sight</button>
      <button disabled={residents.includes(identity)} onClick={() => useVisit.setState(s => ({ residents:[...new Set([...s.residents,identity])] }))}>{residents.includes(identity) ? "Saved to journal" : "Remember resident"}</button>
    </div>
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
