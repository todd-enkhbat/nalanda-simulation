import { useEffect, useState } from "react";
import * as THREE from "three";
import { useStore } from "../store";
import { buildStructures, stateAt } from "../generate/structures";
import { ACTIVITIES, SUBJECTS, sample, type ActivityId, type Sample } from "../sim/routine";
import { placeRole } from "./places";
import { CERT_COLOURS } from "../scene/World";

const tmp: Sample = { pos: new THREE.Vector3(), heading: 0, pose: "hidden", act: "sleep", walkPhase: 0 };

/** The day, as the sources describe it (clock hours approximate; Yijing counts 4 day-hours by water-clock). */
const TIMETABLE: [string, ActivityId][] = [
  ["before dawn", "lastWatch"], ["dawn: drum at the gate; ghaṇṭī", "bathing"], ["forenoon", "forenoonLecture"], ["forenoon", "imageBathing"],
  ["before noon (noon drum and conch end it)", "meal"], ["afternoon", "afternoonLecture"], ["afternoon", "debate"],
  ["late afternoon → twilight", "procession"], ["evening", "chanting"], ["first watch", "firstWatch"], ["middle watch", "sleep"],
];

export function Guide() {
  const open = useStore((s) => s.guide);
  const setGuide = useStore((s) => s.setGuide);
  const year = useStore((s) => s.year);
  const goTo = useStore((s) => s.goTo);
  const select = useStore((s) => s.select);
  const [counts, setCounts] = useState<[ActivityId, number][]>([]);
  useEffect(() => {
    if (!open) return;
    const tick = () => {
      const w = (window as any).__people, hour = useStore.getState().hour, c: Record<string, number> = {};
      if (w) for (const a of w.agents) { sample(a, hour, tmp); c[tmp.act] = (c[tmp.act] ?? 0) + 1; }
      setCounts(Object.entries(c).sort((p, q) => q[1] - p[1]) as [ActivityId, number][]);
    };
    tick();
    const t = setInterval(tick, 1500);
    return () => clearInterval(t);
  }, [open]);
  if (!open) return null;
  const places = buildStructures().filter((s) => stateAt(s, year).state !== "absent");
  return (
    <aside className="card guide">
      <button className="close" onClick={() => setGuide(false)} aria-label="Close">×</button>
      <h2>Guide to Nālandā</h2>
      <div className="sub">What is happening now, the day's order, and what each place was for.</div>
      <h3>Happening now</h3>
      {counts.map(([a, n]) => (
        <div key={a} className="row-line"><span>{ACTIVITIES[a].label}</span><b>{n}</b></div>
      ))}
      <h3>The day</h3>
      {TIMETABLE.map(([when, a], i) => (
        <div key={i} className="claim">
          <div className="claim-head"><span className="value">{when}</span> <span>{ACTIVITIES[a].label}</span>
            <span className="badge" style={{ background: CERT_COLOURS[ACTIVITIES[a].certainty] }}>{ACTIVITIES[a].certainty}</span></div>
          <div className="note">{ACTIVITIES[a].evidence}</div>
        </div>
      ))}
      <h3>Places in {year < 0 ? `${-year} BCE` : `${year} CE`}</h3>
      {places.map((s) => {
        const r = placeRole(s.id);
        return (
          <div key={s.id} className="claim">
            <div className="claim-head"><span className="value">{s.name}</span> <span>{r.title}</span>
              <button className="goto" onClick={() => { goTo(s.x, s.z); select(s.id); }}>Go there</button></div>
            <div className="note">{r.role} Built c. {s.built.from}–{s.built.to}.</div>
          </div>
        );
      })}
      <h3>What was taught</h3>
      <div className="note">Mahāyāna and the eighteen schools; the Vedas, logic (hetuvidyā), grammar (śabdavidyā), medicine (cikitsāvidyā), the Atharvaveda, Sāṅkhya and "miscellaneous works" (Xuanzang/Huili). Students came after years of grammar, logic and Abhidharma and stayed 2–3 years before debating (Yijing). There were no departments by building; the pulpits in the model carry illustrative subjects:</div>
      <ul className="note">{SUBJECTS.map((s) => <li key={s}>{s}</li>)}</ul>
    </aside>
  );
}
