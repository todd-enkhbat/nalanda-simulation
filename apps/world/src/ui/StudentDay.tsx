import {useNotebook} from "../sim/notebook";
import { FieldNotebook } from "./FieldNotebook";
import { StudyCatalogue } from "./StudyCatalogue";
import { useState } from "react";
import { db, cite } from "../content";
import { useStore, WALKING_CLOCK } from "../store";
import { stops, useVisit, type Stop, type Response } from "../sim/visit";
import { captureView, hours, recall } from "../scene/FieldVisit";
import { FOLIOS } from "../sim/folios";
import { enterArchive } from "../library/roomPlan";
import { visitTempleCourt } from "../sim/templeArrival";
import {
  startAudio,
  replayBathingSignal,
  strikeTeachingPot,
} from "../sim/audio";
import { TeacherQuestions, QuestionJournal } from "./TeacherQuestions";
import { ArgumentFolio } from "./ArgumentFolio";
import { Checkpoint, PathGoals, ReviewDeck } from "./Checkpoint";
import { DAY_PATH } from "../sim/studyPaths";

const scenes: Record<
  Stop,
  { title: string; when: string; place: string; text: string; source: string }
> = {
  cell: {
    title: "Before the drum",
    when: "Dawn",
    place: "Monastery 1 · your cell",
    text: "Take your bathing cloth. Through the doorway, the verandah leads to the court and the western gate.",
    source: "excerpt:takakusu-1896-yijing.17",
  },
  water: {
    title: "At the water’s edge",
    when: "Early morning",
    place: "Western pool",
    text: "Listen for the bathing signal. In Yijing’s account the residents leave together, then spread out toward several pools. This bank is one possible destination.",
    source: "excerpt:takakusu-1896-yijing.16",
  },
  lesson: {
    title: "What makes a reason sound?",
    when: "Forenoon",
    place: "Monastery 4 · teaching verandah",
    text: "In this scripted exercise, a teacher strikes a pot. Listen to the sound fade. The argument says that sound is impermanent because it is produced. What role does the pot play?",
    source: "excerpt:dsbc-nyayapravesaka.01",
  },
  meal: {
    title: "Before the noon signal",
    when: "Before noon",
    place: "Monastery 1 · courtyard",
    text: "Join the meal before the signal that ends it. Listen for how the water clock gives an entire community a shared rhythm.",
    source: "excerpt:takakusu-1896-yijing.22",
  },
  reading: {
    title: "Unfold the argument",
    when: "Afternoon",
    place: "Monastery 4 · reading verandah",
    text: "Read the reason again. The example matters only if the property that supplies the reason is connected to what you wish to establish.",
    source: "excerpt:dsbc-nyayapravesaka.01",
  },
  evening: {
    title: "When the chanting passes",
    when: "Twilight",
    place: "Monastery 1 · courtyard",
    text: "Wait where the passage opens into the court. Yijing describes a precentor moving between separate assemblies with attendants carrying incense and flowers.",
    source: "excerpt:takakusu-1896-yijing.28",
  },
};
const replies: Record<Response, string> = {
  accept:
    "Teacher · You accept that the sound fades. Now ask whether an example alone establishes the connection for everything produced.",
  definition:
    "Teacher · The reason is the feature offered as grounds for the claim. Here that feature is being produced. The pot illustrates the proposed connection.",
  objection:
    "Fellow pupil · A silent pot is visible and the sound is heard. Which similarity matters? Look for the property named in the reason.",
};
export function SourceNote({ id }: { id: string }) {
  const c = cite(id);
  return (
    <details className="field-source">
      <summary>Read the evidence</summary>
      <p>{c.text}</p>
      {c.url ? (
        <a href={c.url} target="_blank" rel="noreferrer">
          {c.label} ↗
        </a>
      ) : (
        <small>{c.label}</small>
      )}
    </details>
  );
}
export function goStop(stop: Stop, hour = hours[stop]) {
  useStore.setState({
    year: 680,
    hour,
    mode: "reconstruction",
    view: "first",
    playing: true,
    speed: WALKING_CLOCK,
    flying: false,
    map: false,
    person: null,
    selected: null,
    guide: false,
    folio: null,
    artifact: null,
    journal: false,
  });
  if (useStore.getState().sound && navigator.userActivation?.isActive !== false) startAudio();
  useVisit.getState().travelTo(stop);
}
export function StudentDay() {
  const broughtLine=useNotebook(s=>s.answers["Line to discuss"]);
  const v = useVisit();
  const teacherPresent = useStore(s => (s.hour >= 7.4 && s.hour < 10) || (s.hour >= 13.75 && s.hour < 16.95));
  const [feedback, setFeedback] = useState("");
  const [defense, setDefense] = useState<"choosing" | "retry" | null>(null);
  const s = scenes[v.stop],
    atStop = v.nearby === v.stop;
  const next =
    v.stop === "lesson" && v.reading && v.defended
      ? "evening"
      : stops[stops.indexOf(v.stop) + 1];
  const folio = FOLIOS.find((f) => f.id === "inference")!;
  const reading = cite(folio.excerpt!);
  function walkTo(stop: Stop) {
    useStore.setState({ year: 680, playing: true, view: "first", mode: "reconstruction", flying: false });
    useVisit.setState({ stop, following: stop, heldView: null, seated: false, panel: null });
  }
  function finish() {
    v.remember(v.stop);
    useVisit.setState({ saved: captureView() });
  }
  function respond(response: Response) {
    useVisit.setState({ response });
    finish();
  }
  return (
    <>
      <div className="field-kicker">Student’s journal · c. 680 CE</div>
      <h2>A day at Nālandā</h2>
      <PathGoals />
      <ReviewDeck />
      <nav className="stop-list" aria-label="Choose a chapter">
        {stops.map((stop, i) => (
          <button
            key={stop}
            aria-current={v.stop === stop ? "step" : undefined}
            onClick={() => {
              useVisit.setState({ stop });
              setFeedback("");
            }}
          >
            <span>{String(i + 1).padStart(2, "0")}</span>
            {scenes[stop].when}
            {v.visited.includes(stop) && (
              <small aria-label="completed">✓</small>
            )}
          </button>
        ))}
      </nav>
      <article className="field-article" key={v.stop}>
        <div className="field-kicker">{s.place}</div>
        <h3>{s.title}</h3>
        <p>{s.text}</p>
        {atStop && v.stop === "lesson" && !teacherPresent && <p>
          The verandah is between teaching sessions. Your reading and questions are saved.
          {" "}<button onClick={() => goStop("lesson", v.reading ? 14.6 : hours.lesson)}>Wait for the teacher</button>
        </p>}
        {!atStop && (
          <div className="field-actions">
            <button className="field-primary" onClick={() => goStop(v.stop)}>
              Visit this stop
            </button>
            <button
              onClick={() => walkTo(v.stop)}
            >
              Find it on foot
            </button>
          </div>
        )}
        {atStop && (v.stop !== "lesson" || teacherPresent) && (
          <>
            {v.stop === "lesson" ? (
              <>
                <button
                  onClick={() => {
                    if (useStore.getState().sound) strikeTeachingPot();
                    setFeedback(
                      "A short tap rings out and fades. This sound was synthesized for the lesson.",
                    );
                  }}
                >
                  Strike the pot
                </button>
                {v.stop==="lesson" && broughtLine && <blockquote>{broughtLine}</blockquote>}
                <div className="field-actions">
                  {(
                    [
                      ["accept", "Accept the reason"],
                      ["definition", "Ask about the term"],
                      ["objection", "Offer an objection"],
                    ] as const
                  ).map(([r, label]) => (
                    <button
                      aria-pressed={v.response === r}
                      key={r}
                      onClick={() => respond(r)}
                    >
                      {label}
                    </button>
                  ))}
                </div>
                {v.response && (
                  <blockquote>
                    <small>Scripted dialogue</small>
                    <br />
                    {replies[v.response]}
                  </blockquote>
                )}
                {v.reading &&
                  !v.defended &&
                  (defense ? (
                    <fieldset className="field-choices">
                      <legend>
                        Which reply answers the pupil’s objection?
                      </legend>
                      <button onClick={() => setDefense("retry")}>
                        The pot makes a sound we can hear.
                      </button>
                      <button
                        onClick={() => {
                          useVisit.setState({ defended: true });
                          setDefense(null);
                          finish();
                        }}
                      >
                        The pot, like the sound, is produced and impermanent.
                      </button>
                      {defense === "retry" && (
                        <p role="status">
                          The objection concerns what the two things share.
                          Would the example still work if nobody struck the pot?
                        </p>
                      )}
                    </fieldset>
                  ) : (
                    <button onClick={() => setDefense("choosing")}>
                      Defend the reading
                    </button>
                  ))}
                {v.defended && (
                  <>
                    <p>
                      The pot supplies a shared example of production and
                      impermanence. Your reply is in the journal.
                    </p>
                    <button
                      onClick={() => {
                        useVisit.setState({ defended: false });
                        setDefense("choosing");
                      }}
                    >
                      Revisit the question
                    </button>
                  </>
                )}
              </>
            ) : v.stop === "reading" ? (
              <>
                <details
                  className="field-source"
                  onToggle={(e) => {
                    if (e.currentTarget.open) {
                      useVisit.setState({ reading: true });
                      finish();
                    }
                  }}
                >
                  <summary>Unfold the folio</summary>
                  <ArgumentFolio />
                  <p>{reading.text}</p>
                  <small>Teaching paraphrase · {reading.label}</small>
                </details>
                {v.reading && (
                  <button onClick={() => goStop("lesson", 14.6)}>
                    Bring the passage back to the teacher
                  </button>
                )}
              </>
            ) : (
              <button
                onClick={() => {
                  if (v.stop === "cell") useVisit.setState({ cloth: true });
                  finish();
                }}
                disabled={v.visited.includes(v.stop)}
              >
                {v.visited.includes(v.stop)
                  ? "Recorded in your journal"
                  : (
                      {
                        cell: "Take the bathing cloth",
                        water: v.cloth
                          ? "Unfold your cloth at the bank"
                          : "Observe the bathing hour",
                        meal: "Join the meal",
                        evening: "Listen to the procession",
                      } as const
                    )[v.stop]}
              </button>
            )}
          </>
        )}
        {atStop && v.stop === "lesson" && teacherPresent && <TeacherQuestions />}
        {v.stop === "water" && atStop && (
          <button
            onClick={async () => {
              setFeedback(
                "Bathing signal · four bell strokes, interpreted with a modern recording.",
              );
              if (useStore.getState().sound)
                try {
                  await replayBathingSignal();
                } catch {
                  setFeedback(
                    "Bell recording unavailable. Caption: four bell strokes call the community to bathe.",
                  );
                }
            }}
          >
            Replay the bathing signal
          </button>
        )}
        {atStop && v.stop === "cell" && <button className="field-primary" onClick={() => walkTo("water")}>Walk to the bathing pool</button>}
        {atStop && v.stop === "water" && <button className="field-primary" onClick={() => walkTo("lesson")}>Walk back to the lesson</button>}
        {(v.stop === "lesson" || v.stop === "reading") && <StudyCatalogue />}
        {v.visited.includes(v.stop) && <Checkpoint key={v.stop} ids={DAY_PATH.steps.find((x) => x.stop === v.stop)?.questions ?? []} />}
        <SourceNote id={s.source} />
        {(v.stop === "lesson" || v.stop === "reading") && (
          <details className="field-source">
            <summary>Why this example is staged here</summary>
            <p>
              {
                db.claimsById.get(
                  "claim:student.inference-example.dsbc-nyayapravesaka",
                )?.note
              }
            </p>
            <SourceNote id="excerpt:beal-1911-life.13" />
          </details>
        )}
        <small className="field-muted">
          The route, clock times, and conversations are interpretive. Source
          notes identify the practices behind each stop.
        </small>
        {next && v.visited.includes(v.stop) && (
          <button className="field-primary" onClick={() => goStop(next)}>
            Continue to {scenes[next].when.toLowerCase()} →
          </button>
        )}
      </article>
      <details className="field-source">
        <summary>
          Your journal · {v.visited.length} of {stops.length} stops
        </summary>
        <p>
          {v.visited.map((stop) => scenes[stop].title).join(" · ") ||
            "Visit a stop and take part to begin your journal."}
        </p>
        {v.response && <p>{replies[v.response]}</p>}
        {v.reading && <p>Reading collected · A valid inference</p>}
        {v.defended && (
          <p>
            Your defense · The sound and the pot are both produced and
            impermanent. Hearing the pot is incidental to the example.
          </p>
        )}
        <QuestionJournal />
      <FieldNotebook />
        {v.residents.length > 0 && (
          <p>Residents met · {v.residents.join(", ")}</p>
        )}
      </details>
      <div className="field-actions">
        <button onClick={enterArchive}>Visit the manuscript room</button>
        <button onClick={visitTempleCourt}>Meet residents at Temple 3</button>
        <button
          onClick={() => {
            const saved = captureView();
            if (saved) {
              useVisit.setState({ saved });
              setFeedback("Visit saved on this device.");
            } else setFeedback("Enter walking view to save your visit.");
          }}
        >
          Save visit
        </button>
        {v.saved && (
          <button
            onClick={() => {
              recall(v.saved!);
              setFeedback("Saved position and time restored.");
            }}
          >
            Resume visit
          </button>
        )}
      </div>
      <output>{feedback}</output>
    </>
  );
}
