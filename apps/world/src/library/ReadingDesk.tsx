import {useNotebook} from "../sim/notebook";
import {useVisit} from "../sim/visit";
import { useState } from "react";
import { cite, db } from "../content";
import { type Work, workLabels } from "./roomPlan";

function Passage({ id }: { id: string }) {
  const p = cite(id);
  return (
    <p className="archive-citation">
      <a href={p.url} target="_blank" rel="noreferrer">
        {p.label} ↗
      </a>
    </p>
  );
}
const logicPages = ["proposition", "reason", "example"];

function TranslationDesk() {
  const claim = db.claimsById.get(
    "claim:student.translation-comparison.bodhicaryavatara",
  )!;
  const entry = claim.value as {
    title: string;
    context: string;
    question: string;
    choices: { word: string; meaning: string }[];
    match: number;
  };
  const [verse, tibetan, wylie, witness, history] = claim.evidence;
  const [section, setSection] = useState<"intro" | "compare" | "colophon">(
    "intro",
  );
  const [choice, setChoice] = useState<number | null>(null);
  return (
    <>
      <p>
        <i>{entry.title}.</i> {entry.context}
      </p>
      <div className="archive-actions">
        <button
          aria-pressed={section === "compare"}
          onClick={() => setSection("compare")}
        >
          Compare the verse
        </button>
        <button
          aria-pressed={section === "colophon"}
          onClick={() => setSection("colophon")}
        >
          Read the colophon
        </button>
      </div>
      {section === "compare" && (
        <section className="translation-folio" aria-label="Parallel reading">
          <p className="edition-label">Sanskrit · first half of verse 10.55</p>
          <blockquote lang="sa-Latn">{cite(verse).text}</blockquote>
          <p className="edition-label">Tibetan · opening line</p>
          <blockquote lang="bo">{cite(tibetan).text}</blockquote>
          <p lang="bo-Latn" className="romanization">
            {cite(wylie).text}
          </p>
          <p>{entry.question}</p>
          <div className="archive-actions">
            {entry.choices.map((c, i) => (
              <button
                key={c.word}
                lang="bo-Latn"
                aria-pressed={choice === i}
                onClick={() => setChoice(i)}
              >
                {c.word}
              </button>
            ))}
          </div>
          <p className="translation-feedback" role="status">
            {choice !== null &&
              (choice === entry.match
                ? "Matched. "
                : "Another part of the line. ") + entry.choices[choice].meaning}
          </p>
          <Passage id={verse} />
          <Passage id={tibetan} />
        </section>
      )}
      {section === "colophon" && (
        <section aria-label="Translation history">
          <h3>How the text travelled</h3>
          <p>{cite(history).text}</p>
          <Passage id={history} />
          <h3>Which Tibetan text is open here?</h3>
          <p>{cite(claim.evidence[6]).text}</p>
          <Passage id={claim.evidence[6]} />
          <p>{cite(witness).text}</p>
          <Passage id={witness} />
        </section>
      )}
      <p>{claim.note}</p>
      <Passage id={claim.evidence[5]} />
    </>
  );
}
export function ReadingDesk({
  work,
  close,
}: {
  work: Work;
  close: () => void;
}) {
  const [opened, open] = useState(false),
    [page, setPage] = useState(0),
    [detail, enlarge] = useState(false);
  const savedLine=useNotebook(s=>s.answers["Line to discuss"]);
  const met = db.claimsById.get(
    "claim:nalanda-site.comparison-folio.met-74903",
  );
  const hodgson = db.claimsById.get(
    "claim:nalanda-site.manuscript-witness.weissenborn-2012-publisher",
  );
  const logic = db.claimsById.get(
    "claim:student.inference-example.dsbc-nyayapravesaka",
  );
  const lineId="excerpt:dhruva-1930-nyayapravesa."+logicPages[page];
  const line=cite(lineId);
  const notebookLine=line.text ? line.text+" · "+line.label : undefined;
  const sutra = db.claimsById.get(
    "claim:student.wisdom-reading.dsbc-astasa-prathama",
  );
  return (
    <article className="archive-record" aria-label={workLabels[work]}>
      <button className="archive-back" onClick={close}>
        ← Return to the room
      </button>
      <h2>{workLabels[work]}</h2>
      {work === "translation" && <TranslationDesk />}
      {work === "wisdom" && met && (
        <>
          <p>
            <i>Aṣṭasāhasrikā Prajñāpāramitā.</i> {cite(met.evidence[0]).text}
          </p>
          <dl className="witness-dates"><dt>Composition</dt><dd>The date of the work’s composition is unresolved in this record.</dd><dt>Presence at Nālandā</dt><dd>Unestablished for this particular leaf.</dd><dt>Surviving witness</dt><dd>{db.sources.get("source:met-74903")?.citation.year}</dd></dl>
          {!opened ? (
            <button onClick={() => open(true)}>Untie the study bundle</button>
          ) : (
            <>
              <figure>
                <img
                  className={detail ? "archive-painting" : "archive-leaf"}
                  width={detail ? 3657 : 1550}
                  height={detail ? 4000 : 318}
                  src={
                    import.meta.env.BASE_URL +
                    "manuscripts/" +
                    (detail
                      ? "met-2001-445c.jpg"
                      : `met-2001-445c-${page ? "written" : "painted"}.webp`)
                  }
                  alt={
                    detail
                      ? "Enlargement of the central red figure and painted border"
                      : "Long horizontal palm leaf, inked lines divided around two string holes"
                  }
                />
                <figcaption>
                  {detail
                    ? "Painting detail"
                    : page
                      ? "Written face"
                      : "Painted face"}{" "}
                  · The Metropolitan Museum of Art, 2001.445c. Public domain.
                </figcaption>
              </figure>
              <div className="archive-actions">
                <button
                  onClick={() => {
                    setPage(1 - page);
                    enlarge(false);
                  }}
                >
                  Turn the leaf
                </button>
                <button aria-pressed={detail} onClick={() => enlarge(!detail)}>
                  {detail ? "See the whole leaf" : "Inspect the painted detail"}
                </button>
              </div>
              {sutra && (
                <details>
                  <summary>Read from the sūtra</summary>
                  <blockquote lang="sa-Latn">
                    {cite(sutra.evidence[0]).text}
                  </blockquote>
                  <p>{String(sutra.value)}</p>
                  <p>{sutra.note}</p>
                  <Passage id={sutra.evidence[0]} />
                </details>
              )}
            </>
          )}
          <p>{met.note}</p>
          <Passage id={met.evidence[0]} />
        </>
      )}
      {work === "hodgson" && hodgson && (
        <>
          <p>{String(hodgson.value)}</p>
          <button aria-expanded={opened} onClick={() => open(!opened)}>
            {opened
              ? "Close the catalogue note"
              : "Examine the dating evidence"}
          </button>
          {opened && (
            <>
              <p>{cite(hodgson.evidence[0]).text}</p>
              <p>{hodgson.note}</p>
              <p>
                The bundle on this desk represents an object under discussion.
                The shelf and its contents are illustrative.
              </p>
            </>
          )}
          <Passage id={hodgson.evidence[0]} />
        </>
      )}
      {work === "logic" && logic && (
        <>
          <p>
            A reading exercise from a modern Sanskrit edition of the{" "}
            <i>Nyāyapraveśa</i>. Compare its three parts on the copying desk.
          </p>
          {!opened ? (
            <button onClick={() => open(true)}>Open the reading</button>
          ) : (
            <>
              <div className="archive-actions">
                {logicPages.map((p, i) => (
                  <button
                    key={p}
                    aria-pressed={page === i}
                    onClick={() => setPage(i)}
                  >
                    {p[0].toUpperCase() + p.slice(1)}
                  </button>
                ))}
              </div>
              <blockquote lang="sa">
                {
                  line.text
                }
              </blockquote>
              <p>
                {
                  [
                    "Sound is impermanent.",
                    "It is produced.",
                    String(logic.value),
                  ][page]
                }
              </p>
              <Passage
                id={lineId}
              />
              <button disabled={!notebookLine} onClick={()=>{
                if(!notebookLine)return;
                useNotebook.getState().answer("Line to discuss",notebookLine);
                useNotebook.getState().observe(logic.id);
                useVisit.setState({reading:true});
              }}>{savedLine && savedLine===notebookLine?"Saved in your notebook":"Keep this line for the lesson"}</button>
            </>
          )}
          <p>{logic.note}</p>
          <Passage id="excerpt:dsbc-nyayapravesaka.01" />
        </>
      )}
    </article>
  );
}
