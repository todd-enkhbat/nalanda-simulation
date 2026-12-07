import { useState } from "react";
import { formatSpan, presence } from "@nalanda/timeline";
import { cite, db } from "../content";
import { useStore } from "../store";
import { useVisit } from "../sim/visit";
import { WitnessSchedule } from "./WitnessSchedule";
import { goStop } from "./StudentDay";

interface Connection {
  label: string;
  claim: string;
  passage: string;
  building?: string;
}
interface System {
  title: string;
  question: string;
  interpretation: string;
  links: Connection[];
}

const systems: System[] = [
  {
    title: "Water",
    question: "Where did residents get water?",
    interpretation: "The well has an excavated setting. The route to the outdoor pool and the shapes of the individual banks are interpretive.",
    links: [
      { label: "Monastery 1 · court well", claim: "monastery-1.well-count.asi-ec-1919-20", passage: "asi-ec-1919-20.23", building: "place:monastery-1" },
      { label: "Pools near the monastery · morning bathing", claim: "daily-routine-c690.bathing-time.takakusu-1896-yijing", passage: "takakusu-1896-yijing.16" },
    ],
  },
  {
    title: "Meals",
    question: "How did provisions become a shared meal?",
    interpretation: "These witnesses describe supply and meal timing, and record excavated hearths. The route between a donor’s field, a cook’s hearth and a particular courtyard remains unlocated.",
    links: [
      { label: "Village households · deliveries", claim: "nalanda-site.endowed-villages.beal-1911-life", passage: "beal-1911-life.16" },
      { label: "Monastery 1 · excavated hearths", claim: "monastery-1.oven-count-south-of-chaitya.asi-ar-1925-26", passage: "asi-ar-1925-26.03", building: "place:monastery-1" },
      { label: "Monastic community · noon signal", claim: "daily-routine-c690.meal-time.takakusu-1896-yijing", passage: "takakusu-1896-yijing.22" },
    ],
  },
  {
    title: "Endowments",
    question: "How did the monastery support its residents?",
    interpretation: "Huili describes remitted revenue. Yijing describes land held by the monastery. These reports concern different periods and measures. The individual grants and their village boundaries remain unmapped here.",
    links: [
      { label: "The ninth-century copper plate · commission and grant", claim: "nalanda-site.monastery-endowment.sastri-1942-epigraphy", passage: "sastri-1942-epigraphy.03" },
      { label: "Royal patronage · revenues and household gifts", claim: "nalanda-site.endowed-villages.beal-1911-life", passage: "beal-1911-life.16" },
      { label: "Land held by the monastery · Yijing’s account", claim: "nalanda-site.endowed-villages.takakusu-1896-yijing", passage: "takakusu-1896-yijing.09" },
    ],
  },
];

export function InstitutionalLife() {
  const year = useStore(s => s.year);
  const [index, selectSystem] = useState(0);
  const system = systems[index];
  return <><WitnessSchedule year={year} /><details className="field-source">
    <summary>Water, meals and endowments</summary>
    <div className="field-actions" aria-label="Explore a system">
      {systems.map((s, i) => <button key={s.title} aria-pressed={i === index} onClick={() => selectSystem(i)}>{s.title}</button>)}
    </div>
    <h3>{system.question}</h3>
    <ol>
      {system.links.map(edge => {
        const claim = db.claimsById.get(`claim:${edge.claim}`);
        if (!claim) return null;
        const passage = cite(`excerpt:${edge.passage}`);
        return <li key={edge.claim}>
          <strong>{edge.label}</strong>
          <p>{passage.text}</p>
          <small>{claim.certainty} · {claim.review.state}{claim.valid &&
            <> · {formatSpan(claim.valid)} CE{presence(claim.valid, year) === 0 && " · comparison from another period"}</>}</small>
          <p>{passage.url ? <a href={passage.url} target="_blank" rel="noreferrer">{passage.label} ↗</a> : passage.label}</p>
          {edge.building && <button onClick={() => {
            useVisit.setState({panel: null});
            useStore.getState().select(edge.building!);
          }}>Inspect the building record</button>}
        </li>;
      })}
    </ol>
    <p>{system.interpretation}</p>
    {index < 2 && <button onClick={() => {
      goStop(index === 0 ? "water" : "meal");
      useVisit.setState({panel: "day"});
    }}>{index === 0 ? "Visit the staged pool" : "Join the staged meal"} · 680 CE</button>}
  </details></>;
}
