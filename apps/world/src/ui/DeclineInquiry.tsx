import { InquiryTimeline } from "./InquiryTimeline";
import { ClaimReview } from "./ClaimReview";
import { useNotebook } from "../sim/notebook";
import { useState } from "react";
import { cite, db } from "../content";
import { useStore } from "../store";
import { CERT_COLOURS } from "../scene/World";

/**
 * "How did Nālandā end?" — an inquiry, not a verdict. The popular story (one raid, one great fire, c. 1193) is
 * tested against each witness in turn: the excavated ground, a donor's inscription, the Delhi historian Minhāj, the
 * Tibetan pilgrim Dharmasvāmin, and the Tibetan historian Tāranātha. Every statement shown comes from a claim in
 * content/ (value, certainty, status, note, alternatives) and its page-located excerpt; this file only arranges them.
 * The event is flagged sensitive: sober wording, no imagery of violence.
 */
const WITNESSES = [
  { key: "ground", title: "The excavated ground", kind: "Excavation", claims: [
    "claim:nalanda-site.dating.asi-ar-1922-23",
    "claim:monastery-1.burn-layer-devapala.asi-ar-1927-28",
    "claim:monastery-11.burn-layer.asi-ar-1934-35",
  ] },
  { key: "inscription", title: "A donor’s inscription", kind: "Inscription of the period", claims: [
    "claim:nalanda-site.fire-and-restoration.sastri-1942-epigraphy",
  ] },
  { key: "minhaj", title: "Minhāj-i-Sirāj, historian at Delhi", kind: "Text of the period, second-hand", claims: [
    "claim:nalanda-site.raid-on-bihar.raverty-1881-tabakat",
    "claim:nalanda-site.raid-identification.raverty-1881-tabakat",
    "claim:nalanda-site.raid-date.raverty-1881-tabakat",
  ] },
  { key: "dharmasvamin", title: "Dharmasvāmin, Tibetan pilgrim", kind: "Eyewitness", claims: [
    "claim:nalanda-site.state-in-1235.roerich-1959-dharmasvamin",
    "claim:nalanda-site.raid-of-1235.roerich-1959-dharmasvamin",
  ] },
  { key: "taranatha", title: "Tāranātha, Tibetan historian", kind: "Later tradition", claims: [
    "claim:nalanda-site.conquest-of-magadha.chimpa-1970-taranatha",
    "claim:nalanda-site.library-fire.chimpa-1970-taranatha",
  ] },
  { key: "after", title: "After the raids", kind: "Heritage assessment", claims: [
    "claim:nalanda-site.late-occupation.icomos-2016-evaluation",
  ] },
] as const;

/** Questions to weigh the evidence; each answer points back to the witnesses. */
const QUESTIONS = [
  { q: "Which witness names Nālandā as the place Bakhtyār’s men stormed?",
    see: ["minhaj", "taranatha", "dharmasvamin"],
    a: "None of them. Minhāj names “the fortified city of Bihar”; Tāranātha names Odantapurī and Vikramaśīla; Dharmasvāmin finds the Turkic garrison at Odantapurī. Linking the raid to Nālandā is a later identification." },
  { q: "Was Nālandā empty after the raids?",
    see: ["dharmasvamin", "after"],
    a: "Not at once. Dharmasvāmin studied there in 1235–36 under an abbot of over ninety with about seventy monks, among damaged and unattended buildings. The community dwindled rather than vanished in a day." },
  { q: "Where does the picture of the great library burning come from?",
    see: ["taranatha", "minhaj"],
    a: "From Tāranātha’s legend of a magical fire raised by two mendicants, set long before the Turkic period. Minhāj mentions many books at “Bihar”, not their burning." },
  { q: "Was the fire of the 1190s the first?",
    see: ["ground", "inscription"],
    a: "No. The ground shows burnt layers at several levels, including a great fire in the ninth-century monastery, and an inscription of about 1000 records a restoration after a burning. Nālandā burned and was rebuilt more than once." },
];

/** A claim value for reading: text as it is, a structured value as labelled parts ("Range: …; Destruction: …"). */
const value = (v: unknown): string => {
  if (typeof v === "string") return v;
  if (v && typeof v === "object" && !Array.isArray(v))
    return Object.entries(v as Record<string, unknown>)
      .map(([k, x]) => `${k.replace(/([A-Z])/g, " $1").replace(/^./, (c) => c.toUpperCase())}: ${typeof x === "string" ? x : JSON.stringify(x)}`)
      .join("; ");
  return JSON.stringify(v);
};
const span = (c: { valid?: { start: { earliest: number; latest: number }; end?: { earliest: number; latest: number } } }) => {
  const v = c.valid;
  if (!v) return "";
  const s = v.start.earliest === v.start.latest ? `${v.start.earliest}` : `${v.start.earliest}–${v.start.latest}`;
  const e = v.end ? (v.end.earliest === v.end.latest ? `${v.end.earliest}` : `${v.end.earliest}–${v.end.latest}`) : "";
  return e && e !== s ? `${s} → ${e}` : s;
};

function Claim({ id }: { id: string }) {
  const c = db.claimsById.get(id);
  if (!c) return null;
  return <article className="inq-claim">
    <div className="inq-badges">
      <span className="badge" style={{ background: CERT_COLOURS[c.certainty] }}>{c.certainty}</span>
      {c.status !== "accepted" && <span className={`badge status-${c.status}`}>{c.status}</span>}
      {span(c) && <span className="inq-when">{span(c)}</span>}
    </div>
    <p className="inq-value">{value(c.value)}</p>
    {c.note && <p className="inq-note">{c.note}</p>}
    {c.alternatives.length > 0 && <div className="inq-alts">
      <span>Other readings</span>
      <ul>{c.alternatives.map((a, i) => <li key={i}>{value(a.value)} <em>({a.certainty})</em>{a.note ? <> — {a.note}</> : null}</li>)}</ul>
    </div>}
    {c.evidence.map((e) => {
      const x = cite(e);
      return <details className="evidence" key={e} onToggle={event => { if (event.currentTarget.open) useNotebook.getState().observe(c.id); }}>
        <summary>{x.label}</summary>
        {x.text && <blockquote>{x.text}</blockquote>}
        {x.url && <a href={x.url} target="_blank" rel="noreferrer">Open the source ↗</a>}
      </details>;
    })}
    <ClaimReview claim={c} />
  </article>;
}

export function DeclineInquiry() {
  const [w, setW] = useState(0);
  const [open, setOpen] = useState<number | null>(null);
  const setYear = useStore((s) => s.setYear);
  const witness = WITNESSES[w];
  const notebook = useNotebook();
  return <section className="field-article inquiry" aria-label="How did Nālandā end?">
    <div className="field-kicker">An inquiry · sensitive history</div>
    <h3 className="inq-title">How did Nālandā end?</h3>
    <p>The familiar story says one raid around 1193 burnt Nālandā and its library, and the monastery was gone. Test it
      against the witnesses: what each one saw or heard, how far it stood from the events, and what it does not say.</p>

    <div className="seg inq-tabs" role="tablist" aria-label="Witnesses">
      {WITNESSES.map((x, i) => <button key={x.key} role="tab" aria-selected={i === w} aria-checked={i === w} onClick={() => setW(i)}>{x.title}</button>)}
    </div>
    <div className="inq-witness" role="tabpanel" aria-label={witness.title}>
      <div className="inq-kind">{witness.kind}</div>
      {witness.claims.map((id) => <Claim key={id} id={id} />)}
    </div>

    <InquiryTimeline ids={WITNESSES.flatMap(w => w.claims)} />
    <h3>Weigh the evidence</h3>
    <ol className="inq-questions">
      {QUESTIONS.map((x, i) => <li key={i}>
        <button className="inq-q" aria-expanded={open === i} onClick={() => setOpen(open === i ? null : i)}>{x.q}</button>
        {open === i && <div className="inq-a"><label>Your reading<textarea rows={3} maxLength={650} value={notebook.answers[x.q] ?? ""} onChange={e => notebook.answer(x.q,e.target.value)} /></label><details><summary>Compare with the evidence</summary><p>{x.a}</p></details>
          <div className="pop-row wrap"><span className="inq-kind">Look again at</span>{x.see.map((k) => {
            const j = WITNESSES.findIndex((t) => t.key === k);
            return <button key={k} className="chip" onClick={() => setW(j)}>{WITNESSES[j].title}</button>;
          })}</div></div>}
      </li>)}
    </ol>

    <h3>In the model</h3>
    <p className="inq-note">After the raids the model shows most of the site in ruin, with two monasteries repaired and lived
      in by a small community, sized from Dharmasvāmin’s count. Which two vihāras he meant is not recorded: Monasteries 1
      and 1A stand in for them, marked as conjecture in their cards. The community’s end is undated; the model lets it
      fade between 1240 and 1400.</p>
    <div className="pop-row wrap">
      <button className="chip" onClick={() => setYear(1180)}>See it in 1180</button>
      <button className="chip" onClick={() => setYear(1236)}>See it in 1236</button>
      <button className="chip" onClick={() => setYear(1500)}>See it in 1500</button>
      <button className="chip" onClick={() => setYear(2026)}>See it today</button>
    </div>
  </section>;
}
