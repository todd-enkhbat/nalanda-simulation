import { presence } from "@nalanda/timeline";
import type { Certainty, Claim } from "@nalanda/schema";

interface Activity {
  label: string;
  claim?: string;
  excerpt?: string;
  /** A source for the setting or object alone cannot attest the staged action. */
  illustrative?: boolean;
}

const routine = (property: string) => `claim:daily-routine-c690.${property}.takakusu-1896-yijing`;
const teacher = "claim:upadhyaya.duties.takakusu-1896-yijing";
const layService = "claim:pure-man.duties.takakusu-1896-yijing";
const lectures = "claim:nalanda-site.lectures-per-day.beal-1911-life";

export const ACTIVITIES = {
  sleep: { label: "Sleeping", claim: routine("night-watches") },
  lastWatch: { label: "Meditation in the last watch", claim: routine("night-watches") },
  bathing: { label: "Morning bath at the pools", claim: routine("bathing-time"), excerpt: "excerpt:takakusu-1896-yijing.16" },
  forenoonLecture: { label: "Morning lecture", claim: lectures },
  imageBathing: { label: "Bathing the Buddha image", claim: routine("image-bathing") },
  vinayaExam: { label: "Vinaya recitation and examination", claim: routine("lecture-time") },
  circumambulation: { label: "Walking around the stūpa" },
  meal: { label: "Communal meal", claim: routine("meal-time") },
  rest: { label: "Resting or studying in a cell" },
  afternoonLecture: { label: "Afternoon lecture", claim: lectures },
  debate: { label: "Debating", claim: "claim:student.education-stages.takakusu-1896-yijing" },
  chanting: { label: "Evening chanting", claim: routine("chanting-time") },
  firstWatch: { label: "First night watch", claim: routine("night-watches") },
  serveMeal: { label: "Serving the meal", claim: layService, illustrative: true },
  carryWater: { label: "Fetching water" },
  drum: { label: "Sounding the gate drum", claim: routine("gate-drum") },
  procession: { label: "Precentor’s chanting round", claim: routine("chanting-time") },
  gate: { label: "Questioning newcomers", claim: "claim:nalanda-site.admission-examination.beal-1884-siyuki-vol2" },
  pilgrimage: { label: "Pilgrims visiting the shrines" },
  attendTeacher: { label: "Attending the teacher", claim: teacher, excerpt: "excerpt:takakusu-1896-yijing.34" },
  toothwood: { label: "Chewing tooth-wood", claim: routine("tooth-cleaning") },
  sweeping: { label: "Sweeping the verandah and court", claim: teacher, excerpt: "excerpt:takakusu-1896-yijing.34" },
  walkingExercise: { label: "Walking exercise", claim: routine("walking-time") },
  cooking: { label: "Cooking at the hearth", claim: "claim:monastery-7.oven-count.asi-ar-1929-30", illustrative: true },
  drawWater: { label: "Drawing water at the well", claim: "claim:nalanda-site.well-count-pattern.asi-ar-1926-27", illustrative: true },
  copying: { label: "Copying a manuscript" },
  washRobes: { label: "Washing robes" },
  fieldWork: { label: "Working in the fields", claim: layService, illustrative: true },
  lighting: { label: "Tending the lamps", claim: "claim:monastery-9.finds-terracotta-lamp.asi-ar-1930-34", illustrative:true },
  porter: { label: "Bringing provisions", claim: "claim:nalanda-site.endowed-villages.beal-1911-life", illustrative: true },
  worship: { label: "Worship at a shrine", claim: routine("chanting-time"), illustrative: true },
} satisfies Record<string, Activity>;
export type ActivityId = keyof typeof ACTIVITIES;

/** Report the support for this action separately from the precise route, individual and minute. */
export function activityReading(id: ActivityId, year: number, claims: ReadonlyMap<string, Claim>, role?: string) {
  const activity: Activity = ACTIVITIES[id];
  const claim = activity.claim ? claims.get(activity.claim) : undefined;
  const cited = claim?.evidence ?? [];
  const excerpts = activity.excerpt ? cited.filter((ref) => ref === activity.excerpt) : cited;
  const differentPeriod = !!claim?.valid && presence(claim.valid, year) === 0;
  const differentRole = id === "sweeping" && role !== undefined && role !== "novice";
  let certainty: Certainty = "conjecture";
  if (claim && claim.status !== "legend" && !activity.illustrative && !differentRole) {
    certainty = differentPeriod && claim.certainty !== "conjecture" ? "analogy" : claim.certainty;
  }
  return { claim, certainty, excerpts, differentPeriod, differentRole };
}

export interface SourceAnswer {
  /** The passage: the source's own words ("quote") or our wording of it ("ours"); null when no passage is held. */
  passage: { text: string; kind: "quote" | "ours"; label: string; url?: string } | null;
  /** What the evidence does and does not show about this scene, in our words. */
  caveat: string | null;
  certainty: Certainty;
  claim: string | null;
}

/**
 * The answer to "Why is it done this way?": not a line for the resident, but the passage behind the practice, with
 * how far it reaches. Nothing here is composed about the past; the caveats only describe how the scene uses the source.
 */
export function sourceAnswer(
  id: ActivityId, year: number, claims: ReadonlyMap<string, Claim>,
  excerpt: (ref: string) => { text?: string; kind?: string; label: string; url?: string },
  role?: string,
): SourceAnswer {
  const { claim, certainty, excerpts, differentPeriod, differentRole } = activityReading(id, year, claims, role);
  if (!claim) return { passage: null, caveat: "No source has been linked to this practice yet, so the scene shows it as illustrative.", certainty, claim: null };
  const held = excerpts.map(excerpt).find((e) => e.text);
  const activity: Activity = ACTIVITIES[id];
  const caveat = [
    activity.illustrative && "The source attests the setting or the objects, not this action; the scene stages it.",
    differentPeriod && "The source describes another period; the scene borrows the practice for this year.",
    differentRole && "The passage concerns a pupil attending a teacher; giving this task to this resident is illustrative.",
  ].filter(Boolean).join(" ") || null;
  return {
    passage: held ? { text: held.text!, kind: held.kind === "quote" ? "quote" : "ours", label: held.label, url: held.url } : null,
    caveat, certainty, claim: claim.id,
  };
}
