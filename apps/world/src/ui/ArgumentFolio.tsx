import { useState } from "react";
import { cite } from "../content";
import { useWalk } from "../sim/argumentWalk";

const clauses = [
  {
    key: "proposition",
    label: "Proposition",
    translation: "“Sound is impermanent” states what is to be proved.",
  },
  {
    key: "reason",
    label: "Reason",
    translation: "“Because it is produced” states a property of the subject.",
  },
  {
    key: "example",
    label: "Example",
    translation:
      "“Whatever is produced is observed to be impermanent, as with a pot” shows the connection in a similar case.",
  },
] as const;

export function ArgumentFolio() {
  const [selected, setSelected] = useState(0);
  const passage = cite(
    "excerpt:dhruva-1930-nyayapravesa." + clauses[selected].key,
  );
  return (
    <section className="argument-folio" aria-label="Read the Sanskrit passage">
      <div className="field-actions" aria-label="Select a clause">
        {clauses.map((clause, i) => (
          <button
            key={clause.key}
            aria-pressed={selected === i}
            onClick={() => setSelected(i)}
          >
            {clause.label}
          </button>
        ))}
      </div>
      <p className="sanskrit-reading" lang="sa">
        {passage.text}
      </p>
      <p>{clauses[selected].translation}</p>
      <small>
        Project translation · Dhruva edition, p. 2. The script shown follows the
        modern print witness.
      </small>
      <p>
        <a href={passage.url} target="_blank" rel="noreferrer">
          Open the printed passage ↗
        </a>
      </p>
      <p>
        <button onClick={() => useWalk.getState().start()}>Walk the argument</button>
      </p>
    </section>
  );
}
