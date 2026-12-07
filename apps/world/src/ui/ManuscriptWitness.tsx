import { useState } from "react";

export function ManuscriptWitness() {
  const [open, setOpen] = useState(false),
    [zoom, setZoom] = useState(1);
  return (
    <details
      className="field-source"
      onToggle={(e) => setOpen(e.currentTarget.open)}
    >
      <summary>Inspect a Pāla palm-leaf witness</summary>
      {open && (
        <>
          <p>
            Mahāvihāra Master, early twelfth century. The Met attributes these
            leaves to West Bengal or Bangladesh. This image enlarges the central
            painted figure. The manuscript room shows the complete leaf and its binding holes.
          </p>
          <label>
            Magnification · {zoom}×{" "}
            <input
              type="range"
              min="1"
              max="5"
              value={zoom}
              onChange={(e) => setZoom(+e.target.value)}
            />
          </label>
          <div
            className="folio-lens"
            tabIndex={0}
            aria-label="Magnified manuscript. Use arrow keys to pan."
          >
            <img
              alt="Detail of a painted figure framed between lines of script on a palm leaf"
              width="3657"
              height="4000"
              style={{ width: zoom * 100 + "%" }}
              src={import.meta.env.BASE_URL + "manuscripts/met-2001-445c.jpg"}
            />
          </div>
          <small>
            The Metropolitan Museum of Art, 2001.445c. Purchase, Lila Acheson
            Wallace Gift, 2001. Public domain.
          </small>
          <p>
            <a
              href="https://www.metmuseum.org/art/collection/search/74903"
              target="_blank"
              rel="noreferrer"
            >
              Collection record ↗
            </a>
          </p>
        </>
      )}
    </details>
  );
}
