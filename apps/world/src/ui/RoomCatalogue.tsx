import { cellDesign } from "../study/cells";
import { useState } from "react";
import { db, cite } from "../content";
import type { Structure } from "../generate/structures";
import { cellId, cellView } from "../sim/rooms";
import { captureView, recall } from "../scene/FieldVisit";
import { useVisit } from "../sim/visit";

export function RoomCatalogue({
  building,
  standing,
}: {
  building: Structure;
  standing: boolean;
}) {
  const [level, setLevel] = useState(0);
  const [index, setIndex] = useState(0);
  const p = building.plan;
  if (!p || !p.doors.length || !p.floors.length) return null;
  const room = cellId(building.id, level, index);
  const roomFields = [
    ["cellWidth", "Cell width"],
    ["cellLength", "Cell depth"],
    ["cellsPerLevel", "Cells per floor"],
    ["storeys", "Number of storeys"],
  ];
  const used = building.usedClaims.map((id) => db.claimsById.get(id));
  const dimensions = used.filter(c => c?.subject === building.id && roomFields.some(([key]) => key === c.property));
  const excerpts = new Set(dimensions.flatMap(c => c?.evidence ?? []));
  return (
    <div className="field-article">
      <h3>Residential plan</h3>
      {building.displayShift&&<p>Conjectural alignment · The walk shifts this rectangular model by {Math.hypot(building.displayShift.x,building.displayShift.z).toFixed(2)} m to keep adjoining rooms separate. The traced plan retains its original coordinates.</p>}
      <div className="field-pair">
        <label>
          Floor{" "}
          <select value={level} onChange={(e) => setLevel(+e.target.value)}>
            {p.floors.map((y, i) => (
              <option key={i} value={i}>
                {i + 1} · {y.toFixed(2)} m
              </option>
            ))}
          </select>
        </label>
        <label>
          Cell{" "}
          <select value={index} onChange={(e) => setIndex(+e.target.value)}>
            {p.doors.map((_, i) => (
              <option key={i} value={i}>
                {i + 1} · {cellDesign(building.id,level,i).title}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p>
        <strong>{cellDesign(building.id,level,index).title}</strong> · Illustrative arrangement<br/>{room} · modeled width {p.doors[index].w.toFixed(2)} m, depth{" "}
        {p.cellDepth.toFixed(2)} m. These cells derive from the building plan.
        Their individual occupants are unknown.
      </p>
      <details className="field-source">
        <summary>Evidence for this cell</summary>
        <p>
          Generated cell · {dimensions.length} building-level dimensional claims from {excerpts.size} cited passages.
          The catalogue contains no individually verified record for this cell.
        </p>
        {roomFields.map(([property, label]) => {
          const supporting = used.find(
            (c) => c?.property === property && c.subject === building.id,
          );
          if (!supporting)
            return (
              <p key={property}>
                <strong>{label}</strong> · model assumption without a direct
                building measurement linked here.
              </p>
            );
          const passage = cite(supporting.evidence[0]);
          return (
            <p key={property}>
              <strong>{label}</strong> · {supporting.certainty}, building level
              · {supporting.review.state}
              <br />
              {passage.url ? (
                <a href={passage.url} target="_blank" rel="noreferrer">
                  {passage.label} ↗
                </a>
              ) : (
                passage.label
              )}
            </p>
          );
        })}
      </details>
      {standing && (
        <button
          onClick={() => {
            const base = captureView();
            if (!base) return;
            recall({
              ...base,
              ...cellView(building, level, index),
              cameraEye: undefined,
              seated: false,
              place: null,
            });
            useVisit.setState({ panel: null });
          }}
        >
          Enter this cell
        </button>
      )}
    </div>
  );
}
