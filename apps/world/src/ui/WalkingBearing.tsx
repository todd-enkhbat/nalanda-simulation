import { useEffect, useState } from "react";
import { useVisit } from "../sim/visit";

const names = {
  cell: "Your cell",
  water: "Western pool",
  lesson: "Teaching verandah",
  meal: "Meal court",
  reading: "Reading verandah",
  evening: "Evening assembly",
};
export function WalkingBearing() {
  const stop = useVisit((s) => s.following);
  const [bearing, setBearing] = useState<{
    cue?: string;
    angle: number;
    distance: number;
  } | null>(null);
  useEffect(() => {
    setBearing(null);
    if (!stop) return;
    const update = (e: Event) =>
      setBearing(
        (e as CustomEvent<{ angle: number; distance: number; cue?: string }>).detail,
      );
    window.addEventListener("nalanda:bearing", update);
    return () => window.removeEventListener("nalanda:bearing", update);
  }, [stop]);
  if (!stop) return null;
  return (
    <div className="field-bearing">
      <span
        aria-hidden="true"
        style={{ transform: "rotate(" + (bearing?.angle ?? 0) + "rad)" }}
      >
        ↑
      </span>
      <div>{bearing?.cue && <b>{bearing.cue}</b>}{names[stop]} {bearing && "· " + bearing.distance + " m"}</div>{" "}
      <button
        aria-label="End walking guidance"
        onClick={() => useVisit.setState({ following: null })}
      >
        ×
      </button>
    </div>
  );
}
