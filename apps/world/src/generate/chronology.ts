import type { Certainty } from "@nalanda/schema";

/**
 * When each structure was built (the form shown in the reconstruction), with the basis for the dates.
 * The two bounds describe uncertain dating. Destruction (1190–1235) is site-wide, except for the buildings with a
 * lateUse claim, which stay in use after the raids (Dharmasvāmin found two vihāras serviceable in 1235).
 * These are the best current readings of the dating claims — see content/claims/*.dating / *.constructionPhases.
 */
export interface Built { from: number; to: number; certainty: Certainty; basis: string }

export const BUILT: Record<string, Built> = {
  "place:monastery-1b": { from: 450, to: 500, certainty: "inferred", basis: "Built before 1A (1A's wall wraps 1B's corner); the southern monasteries' early paving is linked to Baladitya/Buddhagupta, late 5th c." },
  "place:monastery-1": { from: 480, to: 540, certainty: "inferred", basis: "Earliest court paving c. 6th–7th c. with 200–300 years of accumulation below the 9th-c. court; nine levels span c. 6th–12th c." },
  "place:monastery-1a": { from: 520, to: 580, certainty: "inferred", basis: "Built after 1B and after Monastery 1's first collapse." },
  "place:temple-3": { from: 500, to: 620, certainty: "inferred", basis: "A brick dated Gupta era 197 (516 CE) deposited inside; the stucco-faced 5th stūpa dated 7th–8th c. by style. Seven successive stūpas in all." },
  "place:temple-2": { from: 540, to: 600, certainty: "inferred", basis: "Sculptured panels of the 6th–7th c. (Gupta style); the building may reuse them." },
  "place:monastery-4": { from: 540, to: 600, certainty: "conjecture", basis: "Several earlier levels below the Devapāla-period one; built together with Site 5. Date by position in the row (conjecture)." },
  "place:monastery-5": { from: 550, to: 610, certainty: "conjecture", basis: "Annex built with Monastery 4 (conjecture for date)." },
  "place:monastery-6": { from: 570, to: 630, certainty: "conjecture", basis: "Two levels, the upper contemporary with Devapāla's Monastery 1; lower level earlier (date conjecture)." },
  "place:monastery-7": { from: 580, to: 640, certainty: "conjecture", basis: "Three levels; the earliest court paved with large-size bricks (date conjecture)." },
  "place:temple-12": { from: 600, to: 680, certainty: "conjecture", basis: "Earlier shrine beneath the later colossal-Buddha shrine (dates conjecture)." },
  "place:temple-13": { from: 600, to: 680, certainty: "conjecture", basis: "Original chaitya later rebuilt over its ruins (dates conjecture)." },
  "place:temple-14": { from: 620, to: 700, certainty: "conjecture", basis: "No dating claim yet; placed with Temples 12–13." },
  "place:monastery-8": { from: 800, to: 850, certainty: "inferred", basis: "Main level of the Devapāla period (r. c. 810–850)." },
  "place:monastery-9": { from: 800, to: 850, certainty: "inferred", basis: "Devapāla period." },
  "place:monastery-10": { from: 810, to: 850, certainty: "inferred", basis: "'Earliest (Devapāla) monastery' — the lowest court found is Devapāla-period." },
  "place:monastery-11": { from: 820, to: 880, certainty: "conjecture", basis: "No dating claim; one construction phase; placed after Monastery 10." },
  "place:monastery-12": { from: 850, to: 950, certainty: "conjecture", basis: "Unexcavated mound north of Monastery 11." },
};

/** A building kept in use after the raids, until a fuzzy end (from its lateUse claim). */
export interface LateUse { until: { earliest: number; latest: number }; certainty: Certainty }

export const DEFAULT_BUILT: Built = { from: 415, to: 455, certainty: "conjecture", basis: "Site founding (Gupta, c. 427)." };

export const SITE = {
  founding: { earliest: 415, latest: 455 },
  destruction: { earliest: 1190, latest: 1235 },
};

export type Dating = "earliest" | "latest";
export type State = "absent" | "standing" | "ruin" | "mound";

/** Compare the endpoints of a dating interval while keeping each inhabited phase at its physical scale. */
export function stateAt(s: { built: Built; excavatedIn?: number; lateUse?: LateUse }, year: number, dating: Dating = "earliest"): { state: State; uncertainDate: boolean } {
  if (year < s.built.from) return { state: "absent", uncertainDate: false };
  if (year < s.built.to) return { state: dating === "earliest" ? "standing" : "absent", uncertainDate: true };
  if (year < SITE.destruction.earliest) return { state: "standing", uncertainDate: false };
  if (s.lateUse) {
    // still lived in after the raids (Dharmasvāmin, 1235): standing until the community's end, then a mound
    const end = dating === "earliest" ? s.lateUse.until.earliest : s.lateUse.until.latest;
    if (year < end) return { state: "standing", uncertainDate: year >= s.lateUse.until.earliest };
    if (year < (s.excavatedIn ?? 1925)) return { state: "mound", uncertainDate: year < s.lateUse.until.latest };
    return { state: "ruin", uncertainDate: false };
  }
  if (year < SITE.destruction.latest) return { state: "ruin", uncertainDate: true };
  if (year < (s.excavatedIn ?? 1925)) return { state: "mound", uncertainDate: false };
  return { state: "ruin", uncertainDate: false };
}
