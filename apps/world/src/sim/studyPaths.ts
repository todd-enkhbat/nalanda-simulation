import { db } from "../content";
import type { Stop } from "./visit";

/**
 * Study paths: an ordered walk with goals and a check at each stop. A path holds no history of its own: its stops
 * are the student-day scenes, and its questions live in content/questions, each resting on claims. Objectives are
 * what a learner should be able to do afterwards, in our words.
 */
export interface Step {
  /** A student-day scene (the day path) … */
  stop?: Stop;
  /** … or a place to stand, with a heading in our words naming the method it teaches. */
  place?: string;
  title?: string;
  questions: string[];
  /** Records whose sourced connections (teachers, students, texts, subjects) the step shows. */
  focus?: string[];
}
export interface Path {
  id: string;
  title: string;
  /** The line above the title, for place-based paths. */
  kicker?: string;
  /** Sensitive history: kept out of Today and other light, daily views. */
  sensitive?: boolean;
  objectives: string[];
  steps: Step[];
}

const q = (slug: string) => `question:day-680.${slug}`;

export const DAY_PATH: Path = {
  id: "path:day-680",
  title: "A day at Nālandā",
  objectives: [
    "Explain how shared signals gave a community of thousands one daily rhythm.",
    "Describe the morning bath and why it came before the meal.",
    "Name the parts of an inference with the sound-and-pot example.",
    "Tell what an eyewitness reports from what this reconstruction stages.",
  ],
  steps: [
    { stop: "cell", questions: [q("bathing-sheet")] },
    { stop: "water", questions: [q("bathing-signal"), q("bathing-pools"), q("bathing-before-meal")] },
    { stop: "lesson", questions: [q("inference-example")] },
    { stop: "meal", questions: [q("water-clock"), q("noon-cutoff")] },
    { stop: "reading", questions: [q("inference-contrast")] },
    { stop: "evening", questions: [q("precentor-why"), q("precentor-escort")] },
  ],
};

const e = (slug: string) => `question:evidence.${slug}`;

/** How do we know? Each step stands somewhere and teaches one way of knowing; the facts are in the questions' claims. */
export const EVIDENCE_PATH: Path = {
  id: "path:evidence",
  title: "How do we know?",
  kicker: "Field method · the excavated site",
  objectives: [
    "Say who excavated Nālandā, and when the digging began.",
    "Explain how a stamped seal names a place.",
    "Read a sequence of building phases from what lies inside what.",
    "Use a dated object and a burnt layer to date a building's end.",
    "Tell a recorded legend from an inscription and a layer.",
    "Weigh two witnesses who disagree.",
  ],
  steps: [
    { place: "place:nalanda-site", title: "Who dug, and when", questions: [e("dig-start")] },
    { place: "place:nalanda-site", title: "A name in clay", questions: [e("seal-legend"), e("seal-creed")] },
    { place: "place:temple-3", title: "What lies inside what", questions: [e("temple3-layers"), e("temple3-nucleus")] },
    { place: "place:monastery-1", title: "A dated object in a burnt layer", questions: [e("devapala-grant"), e("devapala-fire"), e("devapala-findyear")] },
    { place: "place:nalanda-site", title: "A story of fire, and a stone that mentions one", questions: [e("restoration-burning"), e("library-legend")] },
    { place: "place:nalanda-site", title: "When witnesses disagree", questions: [e("population")] },
  ],
};

const n = (slug: string) => `question:end.${slug}`;

/**
 * How did Nālandā end? Sensitive history, walked witness by witness: the ground, the chronicle, the later history,
 * the eyewitness and the heritage assessment. Each question says what one source says, and how sure that is.
 */
export const END_PATH: Path = {
  id: "path:end",
  title: "How did Nālandā end?",
  kicker: "An inquiry · sensitive history",
  sensitive: true,
  objectives: [
    "Read burnt layers as evidence that the monasteries burned, and were rebuilt, more than once.",
    "Say what Minhāj-i-Sirāj's chronicle reports about the raid on “Bihār”, how he learned it, and what it does not name.",
    "Explain how the raided “Bihār” is identified with Odantapurī, and why that is an inference.",
    "Use Dharmasvāmin's eyewitness account to describe Nālandā in 1235.",
    "Tell a gradual decline from a single day's destruction.",
  ],
  steps: [
    { place: "place:monastery-11", title: "Charcoal on the door-sills", questions: [n("cell-charcoal")] },
    { place: "place:monastery-1", title: "Built, ruined, built again", questions: [n("levels")] },
    { place: "place:nalanda-site", title: "What the chronicle says, and does not", questions: [n("minhaj-place"), n("minhaj-informant")] },
    { place: "place:nalanda-site", title: "Which “Bihār”?", questions: [n("which-bihar"), n("taranatha-fort")] },
    { place: "place:nalanda-site", title: "An eyewitness in 1235", questions: [n("dharmasvamin-found"), n("garrison-1235")] },
    { place: "place:nalanda-site", title: "After the raids", questions: [n("after")] },
  ],
};

const w = (slug: string) => `question:studied.${slug}`;

/**
 * What was studied: the curriculum, the training before it, and the teachers and students the sources link.
 * The sources tie study to Nālandā as a whole, never to a numbered building, so every step stands at the site.
 */
export const STUDIED_PATH: Path = {
  id: "path:studied",
  title: "What was studied",
  kicker: "The curriculum · texts, teachers, students",
  objectives: [
    "Name what Huili says every monk at Nālandā studied, and the non-Buddhist subjects he lists beside it.",
    "Describe the training Yijing says came before two or three years at Nālandā or Valabhī.",
    "Trace one line of teachers: Dharmapāla, Śīlabhadra, Xuanzang.",
    "Say which texts Xuanzang heard explained at Nālandā, and how often.",
    "Name a pilgrim who copied books there and a teacher Yijing learned from.",
  ],
  steps: [
    { place: "place:nalanda-site", title: "One curriculum for everyone", questions: [w("all-monks"), w("ordinary-works")], focus: ["subject:mahayana"] },
    { place: "place:nalanda-site", title: "The years before Nālandā", questions: [w("before-nalanda"), w("how-long")], focus: ["subject:sabdavidya", "subject:hetuvidya"] },
    { place: "place:nalanda-site", title: "A teacher and his teacher", questions: [w("silabhadra-teacher")], focus: ["person:silabhadra"] },
    { place: "place:nalanda-site", title: "What Xuanzang heard", questions: [w("yoga-sastra"), w("three-times"), w("kosa-kashmir")], focus: ["person:xuanzang"] },
    { place: "place:nalanda-site", title: "Two pilgrims after him", questions: [w("daoxi-copied"), w("ratnasimha")], focus: ["person:daoxi", "person:yijing"] },
  ],
};

export const PATHS = [DAY_PATH, EVIDENCE_PATH, END_PATH, STUDIED_PATH];

export const pathQuestions = (p: Path) => p.steps.flatMap((s) => s.questions);

/** Show choices in a fixed but mixed order, so the right answer is not always in the same place. */
export function choiceOrder(id: string, n: number): number[] {
  let h = 2166136261;
  for (const ch of id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
  const order = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0;
    const j = h % (i + 1);
    [order[i], order[j]] = [order[j], order[i]];
  }
  return order;
}

/** The first place among a question's claims, for "where does this belong?" */
export function placeOfQuestion(id: string): string | undefined {
  const q = db.questions.get(id);
  return q?.claims.map((c) => db.claimsById.get(c)?.subject).find((s): s is string => !!s && db.places.has(s));
}
