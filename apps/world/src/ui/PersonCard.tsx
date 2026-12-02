import { useStore } from "../store";
import { ACTIVITIES, ROLE_LABEL, sample, type Sample } from "../sim/routine";
import { CERT_COLOURS } from "../scene/World";
import { db } from "../content";
import * as THREE from "three";
import { lineFor } from "../sim/speech";

const tmp: Sample = { pos: new THREE.Vector3(), heading: 0, pose: "hidden", act: "sleep", walkPhase: 0 };

/** Who is this, and what are they doing now — with the evidence for the activity. */
export function PersonCard() {
  const person = useStore((s) => s.person);
  const hour = useStore((s) => s.hour);
  const setPerson = useStore((s) => s.setPerson);
  const world = (window as any).__people;
  if (person === null || !world) return null;
  const a = world.agents[person];
  if (!a) return null;
  sample(a, hour, tmp);
  const act = ACTIVITIES[tmp.act];
  const home = a.home === "village:baragaon" ? "Baragaon, a village that supplies the monastery" : db.places.get(a.home)?.names?.en ?? a.home;
  return (
    <aside className="card person">
      <button className="close" onClick={() => setPerson(null)} aria-label="Close">×</button>
      <h2>{ROLE_LABEL[a.role as keyof typeof ROLE_LABEL]}</h2>
      <div className="sub">Lives in {home} · an illustrative person, not a named individual</div>
      <h3>Now</h3>
      <div className="claim">
        <div className="claim-head">
          <span className="value">{act.label}</span>
          <span className="badge" style={{ background: CERT_COLOURS[act.certainty] }}>{act.certainty}</span>
        </div>
        <div className="note">{act.evidence}</div>
      </div>
      {(() => {
        const line = lineFor(a, tmp.act, performance.now() / 1000) ?? lineFor({ ...a, id: a.id + 1 }, tmp.act, performance.now() / 1000);
        return line ? (<><h3>Saying</h3><div className="claim"><div className="claim-head"><span className="value">“{line.text}”</span>
          <span className="badge" style={{ background: CERT_COLOURS[line.cert] }}>{line.cert}</span></div><div className="note">{line.src}</div></div></>) : null;
      })()}
      {a.role === "upadhyaya" && (() => {
        const pp = world.pulpits.reduce((b: any, q: any) => (q.pos.distanceTo(tmp.pos) < b.pos.distanceTo(tmp.pos) ? q : b), world.pulpits[0]);
        return pp ? (<><h3>Teaching</h3><div className="note">{pp.subject} <i>(illustrative: the subject is attested in the curriculum; which pulpit taught it is not)</i></div></>) : null;
      })()}
      <h3>Dress</h3>
      <div className="note">
        {a.lay
          ? "White lay cloth (analogy with contemporary sculpture and painting)."
          : "Kāṣāya robes in ochre to maroon; inside the monastery 'robe bands need not be worn; shoulder need not be bared' (Yijing, analogy); shaven head."}
      </div>
    </aside>
  );
}
