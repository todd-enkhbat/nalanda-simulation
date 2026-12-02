import { buildStructures } from "../generate/structures";
import { useStore, WALKING_CLOCK } from "../store";
import { useVisit } from "./visit";
import { quiet, useEncounter } from "./encounter";
import { toWorld } from "./paths";
import { meshHeight } from "../scene/terrain";

export function visitTempleCourt() {
  const temple = buildStructures().find(s => s.id === "place:temple-3")!;
  const entry = toWorld(temple, -1.05, (temple.templeAccess?.northZ ?? -40) - 4.8);
  const target = toWorld(temple, 0, -8);
  const eyeY = meshHeight(entry.x, entry.y) + 1.6;
  const dx = target.x - entry.x, dz = target.y - entry.y;
  const hour = 12 + 37 / 60;
  useStore.setState({
    year: 680, hour, playing: true, speed: WALKING_CLOCK, mode: "reconstruction",
    flying: false, view: "first", selected: null, artifact: null, person: null,
    map: false, guide: false, journal: false, folio: null,
  });
  useEncounter.setState(quiet);
  useVisit.setState({ heldView: null, seated: false, travel: null,
    restore: { eye:[entry.x, eyeY, entry.y], angles:[Math.atan2(4.4 - eyeY, Math.hypot(dx,dz)),Math.atan2(-dx,-dz)],
      year:680, hour, day:useStore.getState().dayOfYear, place:null },
    following: null, surveyReturn: null, sectionDepth: null, templeSelection: null, beforeTemple: null, panel: null });
}
