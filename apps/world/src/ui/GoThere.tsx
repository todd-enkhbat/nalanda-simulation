import { db } from "../content";
import type { Mode } from "../store";
import { goPlace, structureOf } from "./goPlace";

/**
 * The one "Go there" button: walks to a building and opens its card. A place with no building of its own (the whole
 * site, a pool) cannot be walked to, so the same button opens its evidence instead and says so.
 */
export function GoThere({ place, year = null, mode, className = "linkish", onGo, label }: {
  place: string; year?: number | null; mode?: Mode; className?: string; onGo?: () => void; label?: string;
}) {
  if (!db.places.has(place)) return null;
  const name = db.places.get(place)?.names?.en ?? place;
  const walk = !!structureOf(place);
  return (
    <button className={className} onClick={() => { onGo?.(); goPlace(place, year, mode); }}>
      {label ?? (walk ? `Go to ${name}` : `Read the evidence for ${name}`)}{year !== null ? `, ${year} CE` : ""}
    </button>
  );
}
