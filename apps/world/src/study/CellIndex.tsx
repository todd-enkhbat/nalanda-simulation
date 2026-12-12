import { useState } from "react";
import { useStore } from "../store";
import { cellDesign } from "./cells";
import { visitCell } from "./state";
import { cellHouses, previewYear } from "./views";

/** Access by floor and door. Names are labels for the staging at each stop. */
export function CellIndex() {
  const year = useStore((s) => s.year);
  const plan = useStore((s) => s.mode === "plan");
  const houses = cellHouses();
  const [building, choose] = useState(0),
    [level, floor] = useState(0),
    [index, door] = useState(0);
  const house = houses[building],
    p = house.plan!;
  const count = houses.reduce((n, h) => n + h.plan!.floors.length * h.plan!.doors.length, 0);
  const target = previewYear(house, year);
  return (
    <details className="cell-index">
      <summary>Browse all {count} cells</summary>
      <div className="study-tools">
        <label>
          Building
          <select
            value={building}
            onChange={(e) => {
              choose(+e.target.value);
              floor(0);
              door(0);
            }}
          >
            {houses.map((s, i) => (
              <option value={i} key={s.id}>
                {s.name}
              </option>
            ))}
          </select>
        </label>
        <label>
          Floor
          <select value={level} onChange={(e) => floor(+e.target.value)}>
            {p.floors.map((_, i) => (
              <option value={i} key={i}>
                {i + 1}
              </option>
            ))}
          </select>
        </label>
        <label>
          Cell
          <select value={index} onChange={(e) => door(+e.target.value)}>
            {p.doors.map((_, i) => (
              <option value={i} key={i}>
                {i + 1} · {cellDesign(house.id, level, i).title}
              </option>
            ))}
          </select>
        </label>
        <button disabled={plan} onClick={() => visitCell({ building, level, index })}>
          Visit cell →
        </button>
      </div>
      <p className="study-note" role="status">
        {target !== year && <>This range is unavailable in {year} CE. </>}Preview in {target} CE with the earliest
        dating setting. Return to walk restores your original view.
        {house.displayShift && (
          <>
            {" "}
            The model is offset by {Math.hypot(house.displayShift.x, house.displayShift.z).toFixed(2)} m to keep
            adjoining rooms separate.
          </>
        )}
      </p>
    </details>
  );
}
