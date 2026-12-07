import { db } from "../content";
import { useStore, type Mode } from "../store";
import { useVisit } from "../sim/visit";

export const structureOf = (id: string) => db.layout.structures.find((s) => s.id === id);

/** Stand at a place (and year), with its evidence card open; closes the journal. */
export function goPlace(id: string, year: number | null, mode?: Mode) {
  const st = useStore.getState();
  useVisit.setState({ panel: null });
  if (year !== null) st.setYear(year);
  if (mode) st.setMode(mode);
  st.select(id);
  const s = structureOf(id);
  if (s) st.goTo(s.x, s.z);
}
