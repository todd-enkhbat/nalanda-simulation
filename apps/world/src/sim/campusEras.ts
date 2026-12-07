import { narrationOf } from "../content";
/**
 * Stops on the model timeline: a year to stand in and the claim it rests on. A regnal year, a stratigraphic level and a
 * calendar date carry different precision. Titles, date labels and text live in content/narration.
 */
const STOPS = [
  { year: 450, claim: "nalanda-site.founder.beal-1884-siyuki-vol2" },
  { year: 540, claim: "nalanda-site.building-sequence.beal-1884-siyuki-vol2" },
  { year: 640, claim: "siladitya-brass-vihara.construction-status.beal-1911-life" },
  { year: 680, claim: "daily-routine-c690.bathing-time.takakusu-1896-yijing" },
  { year: 850, claim: "nalanda-site.monastery-endowment.sastri-1942-epigraphy" },
  { year: 1170, claim: "nalanda-site.manuscript-witness.weissenborn-2012-publisher" },
  { year: 1235, claim: "nalanda-site.late-occupation.icomos-2016-evaluation" },
  { year: 1924, claim: "monastery-4.phase-level-height-court-pavements.asi-ar-1923-24" },
  { year: 2020, claim: "temple-3.survey-documentation.iirs-geospatial-atlas" },
] as const;

export const campusEras = STOPS.map((stop) => {
  const n = narrationOf(`narration:campus-era.${stop.year}`);
  return { ...stop, title: n.title ?? "", date: n.when ?? "", text: n.text ?? "" };
});

export function closestEra(year: number) {
  return campusEras.reduce((best, next) => Math.abs(year - next.year) < Math.abs(year - best.year) ? next : best);
}
