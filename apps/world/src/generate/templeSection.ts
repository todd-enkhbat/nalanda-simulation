import { toMetres } from "@nalanda/timeline";
import { db } from "../content";

export type TemplePhase = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type TempleSelection = TemplePhase | "year";
const claim = (suffix: string) => db.claimsById.get("claim:temple-3." + suffix)!;
const nucleus = claim("base-dimensions-nucleus.asi-ar-1926-27");
const otherNucleus = claim("base-dimensions-nucleus.asi-ar-1925-26");
const inner = claim("base-dimensions-inner-structures-2-4.asi-ar-1926-27");
const front = claim("base-dimensions-fourth-stupa.asi-ar-1926-27");
const style = claim("dating-fifth-stupa-towers.asi-ar-1925-26");
const paving = claim("phase-level-height-sixth-vs-seventh-paving.asi-ar-1927-28");
const sequence = claim("construction-phases.asi-ar-1926-27");
const metre = (v: unknown) => {
  const m = toMetres(v, "ft");
  if (m === undefined || !Number.isFinite(m)) throw new Error("Missing Temple 3 section measurement");
  return m;
};
const base = nucleus.value as { side: unknown; survivingHeight: unknown };
const alternative = otherNucleus.value as typeof base;
const measuredFront = front.value as Record<string, number>;
type Foundation = { n: number; side?: unknown; ew?: unknown; ns?: unknown; floorAbovePrev_ft?: number; foundationAbovePrev_ft?: number };

let relativeLevel = 0;
export const templeMeasurements = {
  core: { side: metre(base.side), height: metre(base.survivingHeight), otherHeight: metre(alternative.survivingHeight) },
  foundations: (inner.value as Foundation[]).map((layer) => {
    relativeLevel += metre(layer.foundationAbovePrev_ft ?? layer.floorAbovePrev_ft);
    return { phase: layer.n, width: metre(layer.ew ?? layer.side), depth: metre(layer.ns ?? layer.side), level: relativeLevel };
  }),
  wall: { span: metre(measuredFront.cornerToCorner_ft), projectionWidth: metre(measuredFront.centralProjection_ft),
    heightLimit: metre(measuredFront.survivingHeight_max_ft), setback: metre(measuredFront.insideStuccoFacadeApprox_ft) },
  pavingInterval: metre(paving.value),
};

export const templePhases = [
  { phase: 1, name: "Brick nucleus", claims: [nucleus, otherNucleus] },
  { phase: 2, name: "Square enclosure", claims: [inner] },
  { phase: 3, name: "Rectangular foundation", claims: [inner] },
  { phase: 4, name: "Chamber and plain façade", claims: [inner, front] },
  { phase: 5, name: "Stucco façade", claims: [front, style, claim("function-interpretation-fifth-stupa-berm.asi-ar-1926-27")] },
  { phase: 6, name: "North paving", claims: [paving, claim("stair-location-sixth-stupa.asi-ar-1926-27")] },
  { phase: 7, name: "Higher paving and outer shell", claims: [paving, claim("construction-phases-seventh-structure.asi-ar-1926-27")] },
] as const;
export const sequenceClaim = sequence;
export const datedPhases = [
  { phase: 1, dates: nucleus.valid!.start! },
  { phase: 5, dates: style.valid!.start! },
] as const;

/** Latest datable fabric under the chosen bounds, including its stratigraphic predecessors. */
export function sectionPhase(selection: TempleSelection, year: number, dating: "earliest" | "latest"): TemplePhase | 0 {
  if (selection !== "year") return selection;
  let phase: TemplePhase | 0 = 0;
  for (const dated of datedPhases) if (year >= dated.dates[dating]) phase = dated.phase;
  return phase;
}
