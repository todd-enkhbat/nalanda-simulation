import { useState } from "react";

const details = [
  {
    label: "Whole leaf",
    x: 50,
    zoom: 1,
    text: "The walk borrows the painted side of this later leaf. Its path through the campus, its covers and the red tie are imagined.",
  },
  {
    label: "Damaged end",
    x: 3,
    zoom: 3.4,
    text: "Trace the missing corner at the left. The model follows the broken outline approximately.",
  },
  {
    label: "Binding holes",
    x: 35,
    zoom: 4.2,
    text: "Find the opening in the narrow painted band. A second hole lies across the central panel. The tie around the model is a separate staging choice.",
  },
  {
    label: "Painting",
    x: 50,
    zoom: 4.4,
    text: "Look at the border between the painting and the lines of script. Switch sides to see how the page changes.",
  },
];

export function LeafReading() {
  const [at, show] = useState(0),
    [back, turn] = useState(false),
    [failed, fail] = useState(false);
  const selected = details[at];
  return (
    <section aria-label="Museum leaf" className="leaf-reading">
      <h3>Read the photograph</h3>
      <p>
        Compare the model with the later museum object. This photograph does not document a find at Nālandā.
      </p>
      <div className="study-tools">
        {details.map(({ label }, i) => (
          <button key={label} aria-pressed={i === at} onClick={() => show(i)}>
            {label}
          </button>
        ))}
      </div>
      <div className="leaf-detail">
        {failed ? (
          <p>Photograph unavailable. The museum record is linked below.</p>
        ) : (
          <img
            src={
              import.meta.env.BASE_URL + "manuscripts/met-2001-445c-" + (back ? "written" : "painted") + ".webp"
            }
            onError={() => fail(true)}
            alt={
              back
                ? "Written side of the palm leaf"
                : "Painted panel between two fields of script, with a damaged left edge"
            }
            style={{ width: selected.zoom * 100 + "%", left: -(selected.zoom - 1) * selected.x + "%" }}
          />
        )}
      </div>
      <div className="study-tools">
        <button
          onClick={() => {
            turn(!back);
            fail(false);
          }}
        >
          {back ? "Show painted side" : "Turn leaf"}
        </button>
        <a href="https://www.metmuseum.org/art/collection/search/74903" target="_blank" rel="noreferrer">
          The Met · 2001.445c ↗
        </a>
      </div>
      <p aria-live="polite">
        {back
          ? "Compare the positions of the binding holes and the spacing of the script on each side."
          : selected.text}
      </p>
    </section>
  );
}
