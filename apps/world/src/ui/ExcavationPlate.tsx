import { useState } from "react";
import { cite } from "../content";

const scan = "https://archive.org/download/dli.ministry.09383/15274.21752.pdf";
const image = import.meta.env.BASE_URL + "plates/asi-1923-24-ix-d.webp";

export function ExcavationPlate() {
  const [open, setOpen] = useState(false);
  const photo = cite("excerpt:asi-ar-1923-24.23");
  const testPit = cite("excerpt:asi-ar-1923-24.15");
  return <details className="field-source" onToggle={event => setOpen(event.currentTarget.open)}>
    <summary>Inspect the excavation photograph · Plate IX(d)</summary>
    {open && <>
      <figure style={{ margin: "1rem 0" }}>
        <a href={image} target="_blank" rel="noreferrer" aria-label="Enlarge the photograph of the east-wall drains">
          <img src={image} alt="Stacked drainage openings in exposed brickwork alongside a projecting wall."
            width="759" height="1134" style={{ width: "100%", maxWidth: 360, height: "auto", display: "block" }} />
        </a>
        <figcaption>{photo.text}</figcaption>
      </figure>
      <small>Archaeological Survey of India, Annual Report 1923–24, published 1926. Detail from Plate IX(d), public domain.</small>
      <p><a href={scan + "#page=270"} target="_blank" rel="noreferrer">View the complete plate ↗</a></p>
      <h3>Where the section depths come from</h3>
      <p>{testPit.text}</p>
      <p>The horizontal planes in this reconstruction extend those local observations across the model.</p>
      <p><a href={scan + "#page=87"} target="_blank" rel="noreferrer">East-wall drains, printed pp. 72–73 ↗</a></p>
      <p><a href={scan + "#page=88"} target="_blank" rel="noreferrer">Courtyard test pit, printed p. 73 ↗</a></p>
    </>}
  </details>;
}
