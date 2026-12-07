import { useState } from "react";
import { cite } from "../content";

const readings = [
  ["The name", "01", "name"],
  ["The founding kings", "03", "kings"],
  ["The temple’s height", "13", "height"],
  ["Resident numbers", "07", "residents"],
];

export function TranslationCompare() {
  const [index, setIndex] = useState(0);
  const [, beal, watters] = readings[index];
  return <details className="field-article">
    <summary>One account, two English readings</summary>
    <label>Passage <select value={index} onChange={event => setIndex(Number(event.target.value))}>
      {readings.map(([title], i) => <option key={title} value={i}>{title}</option>)}
    </select></label>
    <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(min(100%, 16rem), 1fr))", gap: "1rem" }}>
      {[[`beal-1884-siyuki-vol2.${beal}`, "Beal · translated quotation"],
        [`watters-1905-yuan-chwang-vol2.${watters}`, "Watters · paraphrase"]].map(([id, heading]) => {
        const source = cite("excerpt:" + id);
        return <section key={id}><h3>{heading}</h3><p>{source.text}</p>
          <a href={source.url} target="_blank" rel="noreferrer">{source.label}</a></section>;
      })}
    </div>
    <p>Which words signal a tradition, a reported observation or an estimate? Both columns follow the same traveler.</p>
  </details>;
}
