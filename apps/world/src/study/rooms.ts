import type { ObjectNote } from "../sim/objectNotes";

export type Specimen =
  | "roll"
  | "mat"
  | "desk"
  | "wrap"
  | "seated"
  | "standing"
  | "open"
  | "closed"
  | "jar"
  | "bowl"
  | "cloth"
  | "flower"
  | "burner"
  | "tower"
  | "stupa";
export const labels: Record<Specimen, string> = {
  mat: "Sleeping mat",
  roll: "Rolled cloth",
  desk: "Low table",
  wrap: "Draped figure",
  seated: "Seated image",
  standing: "Standing image",
  open: "Open leaf",
  closed: "Tied bundle",
  jar: "Water jar",
  bowl: "Bowl",
  cloth: "Hanging robe",
  flower: "Offering dish",
  burner: "Burner",
  tower: "Tower",
  stupa: "Stūpa",
};

/** Curated routes through the reconstruction. A question is a prompt to
 * look, never a claim that this activity took place in the selected cell. */
type Room = {
  name: string;
  prompt: string;
  sources: string[];
  plates: string[];
  inspect: Specimen[];
};
export const rooms = {
  robe: {
    name: "The monastic cell",
    prompt: "Look for a fold that begins at the shoulder. Follow its lower edge in a standing and a seated pose.",
    sources: ["bhiksu.dress-in-monastery.takakusu-1896-yijing", "monastery-1.cell-fittings-upper-level.asi-ar-1923-24"],
    plates: ["commons-114018028", "commons-142564536", "commons-144674999"],
    inspect: ["wrap", "cloth", "bowl", "roll", "mat"],
  },
  manuscript: {
    name: "The manuscript room",
    prompt:
      "Follow the cord from the cover through the leaf. What would have to move before you could read the next line?",
    sources: [
      "nalanda-site.manuscript-witness.weissenborn-2012-publisher",
      "nalanda-site.manuscript-cover-comparison.met-37791",
    ],
    plates: ["cma-133068", "cma-117658"],
    inspect: ["open", "closed", "desk"],
  },
  translation: {
    name: "The translators’ table",
    prompt: "Compare both sides of a single leaf. Then try matching a word across two languages in the reading below.",
    sources: ["student.translation-comparison.bodhicaryavatara"],
    plates: ["cma-117672", "cma-117673"],
    inspect: ["closed", "open"],
  },
  water: {
    name: "Water in the court",
    prompt: "Stand at the rim. Which details can you find in the photograph, and which would leave little trace?",
    sources: ["monastery-4.well-count.asi-ar-1923-24", "monastery-1.well-count.asi-ec-1919-20"],
    plates: ["commons-73200316", "commons-176941864"],
    inspect: ["jar", "bowl"],
  },
  teaching: {
    name: "The teaching verandah",
    prompt: "Take the listener’s place. Find a line of sight between the teacher, a student and the court.",
    sources: ["silabhadra.teaching.beal-1911-life"],
    plates: ["commons-110112369", "commons-62395767"],
    inspect: ["bowl", "open"],
  },
  debate: {
    name: "The debate court",
    prompt: "Study the pot. In the argument below, which words give the reason and which supply the example?",
    sources: ["student.inference-example.dsbc-nyayapravesaka"],
    plates: ["commons-176941864", "commons-62395770"],
    inspect: ["jar", "bowl"],
  },
  journey: {
    name: "A pilgrim’s journey",
    prompt:
      "Pause at the entrance. What would be visible from the road, and what only becomes clear after crossing the threshold?",
    sources: ["xuanzang.arrival-at-nalanda.beal-1911-life"],
    plates: ["commons-15684121", "commons-144675033"],
    inspect: ["cloth", "jar"],
  },
  carving: {
    name: "The sculptor’s study",
    prompt: "Turn the two carvings to the side. Compare the thickness of the back slab and the cut of the robes.",
    sources: ["nalanda-site.shrine-image-comparison.cma-1935-146"],
    plates: ["cma-114974", "cma-142560", "commons-144698812"],
    inspect: ["seated", "standing"],
  },
  architecture: {
    name: "The shape of a tower",
    prompt:
      "Look up from the foot of the stair. Compare the two museum objects and imagine how each outline would change the skyline.",
    sources: [
      "temple-3.construction-phases.asi-ar-1926-27",
      "temple-3.spire-comparison.cma-1971-167",
      "temple-3.spire-comparison.cma-1982-132",
    ],
    plates: ["commons-72645288", "commons-144698812"],
    inspect: ["tower", "stupa"],
  },
  excavation: {
    name: "The archaeologist’s view",
    prompt:
      "Compare the line of the steps with the relief photographs. The optional photo survey has gaps where the cameras missed a surface.",
    sources: ["temple-3.finds-sculpture-se-tower-stucco.asi-ar-1925-26"],
    plates: ["commons-144698812", "commons-138030450"],
    inspect: ["standing", "seated"],
  },
  history: {
    name: "A history of Nālandā",
    prompt:
      "Compare the view over the cells with the excavation photographs. How much of the upper floor can you infer from below?",
    sources: ["nalanda-site.founder.beal-1911-life", "monastery-1.cell-fittings-upper-level.asi-ar-1923-24"],
    plates: ["commons-138030450", "commons-144724355", "commons-62350604"],
    inspect: ["tower", "standing"],
  },
  evening: {
    name: "The evening shrine",
    prompt:
      "Follow the last light from the court into the shrine. Which surfaces still catch the light after the walls darken?",
    sources: ["daily-routine-c690.chanting-time.takakusu-1896-yijing"],
    plates: ["commons-142564536", "cma-114974"],
    inspect: ["flower", "burner", "seated"],
  },
} satisfies Record<string, Room>;
export type RoomId = keyof typeof rooms;
export const roomIds = Object.keys(rooms) as RoomId[];
export const related: Record<ObjectNote, RoomId> = {
  robe: "robe",
  mat: "robe",
  well: "water",
  pot: "water",
  bowl: "debate",
  leaves: "manuscript",
  flower: "evening",
  burner: "evening",
  cookpot: "debate",
  lamp: "evening",
  seated: "carving",
  standing: "carving",
  frieze: "excavation",
};
export const relatedModel: Partial<Record<ObjectNote, Specimen>> = {
  robe: "cloth",
  mat: "mat",
  well: "jar",
  pot: "jar",
  bowl: "bowl",
  leaves: "open",
  flower: "flower",
  burner: "burner",
  seated: "seated",
  standing: "standing",
};
