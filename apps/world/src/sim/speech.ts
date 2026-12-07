import { cite } from "../content";
import type { ActivityId, Agent } from "./routine";

/** Certainty belongs to the modeled utterance, distinct from evidence for its subject. */
export interface Line {
  text: string;
  src: string;
  cert: "attested" | "inferred" | "analogy" | "conjecture";
  sa?: string;
  form: "dialogue" | "action" | "reading";
}

function line(
  form: Line["form"],
  text: string,
  note: string,
  excerpt?: string,
  sa?: string,
): Line {
  const label = {
    dialogue: "Dialogue written for this reconstruction.",
    action: "Action described by the reconstruction.",
    reading:
      "Model reading. The English wording translates or paraphrases a text.",
  }[form];
  return {
    form,
    text,
    sa,
    cert: form === "reading" ? "analogy" : "conjecture",
    src: [label, note, excerpt && cite("excerpt:" + excerpt).label]
      .filter(Boolean)
      .join(" "),
  };
}
const dialogue = (text: string, note: string, excerpt?: string, sa?: string) =>
  line("dialogue", text, note, excerpt, sa);
const action = (text: string, note: string, excerpt?: string) =>
  line("action", text, note, excerpt);
const reading = (text: string, note: string, excerpt: string, sa?: string) =>
  line("reading", text, note, excerpt, sa);
const pupil = "takakusu-1896-yijing.34";
const study = "beal-1911-life.19";
const logic = "dsbc-nyayapravesaka.01";
const received = "beal-1911-life.01";

export const GREETING: Line[] = [
  dialogue(
    "Svāgatam! Welcome, friend.",
    "Huili describes a reception. The greeting is composed.",
    received,
    "svāgatam |",
  ),
  dialogue(
    "Svāgatam, āyuṣman. Have you come far?",
    "Huili describes a reception. The salutation and question are composed.",
    received,
    "svāgatam āyuṣman | kaccid dūrād āgato 'si |",
  ),
];

const BY_ACT: Partial<Record<ActivityId, Line[]>> = {
  debate: [
    reading(
      "Sound is impermanent. It is produced, like a pot.",
      "The Nyāyapraveśa supplies the subject, reason and example. The spoken Sanskrit condenses them.",
      logic,
      "anityaḥ śabdaḥ kṛtakatvāt ghaṭavat |",
    ),
    dialogue(
      "Could you give an instance of something unproduced?",
      "The treatise contrasts the pot with space. This question is composed.",
      logic,
      "akṛtakasya kim udāharaṇam |",
    ),
    dialogue(
      "If all is empty, your own words are empty too!",
      "A staged objection about emptiness. Huili describes study of Buddhist treatises.",
      study,
      "sarvaṃ śūnyaṃ ced vacanam api te śūnyam |",
    ),
    dialogue(
      "How shall we examine the reason for your claim?",
      "A staged question in a debate about a reason.",
      logic,
      "kathaṃ tava hetuṃ parīkṣāmahe |",
    ),
    dialogue(
      "What do you mean by ‘mind only’?",
      "A staged question in a lesson on cognition. Huili describes the study of Yoga texts.",
      study,
      "cittamātram iti ko 'rthaḥ |",
    ),
    dialogue(
      "Then how do separate minds see one world?",
      "A classroom objection composed for this scene.",
      study,
      "kathaṃ tarhi bhinnacittāḥ ekaṃ lokaṃ paśyanti |",
    ),
  ],
  forenoonLecture: [
    dialogue(
      "Evaṃ mayā śrutam. Thus have I heard…",
      "A sūtra opening used as a modeled recitation.",
      "dsbc-astasa-prathama.01",
      "evaṃ mayā śrutam |",
    ),
    reading(
      "Hear the perfection of wisdom, take it up, remember it and recite it.",
      "A partial English rendering of the instruction to a bodhisattva. The Sanskrit reading comes from the edited text.",
      "dsbc-astasa-prathama.01",
      cite("excerpt:dsbc-astasa-prathama.01").text,
    ),
    dialogue(
      "How do you distinguish the imagined and the dependent?",
      "A question composed for a Yoga lesson. Huili records Xuanzang's studies.",
      study,
      "kalpitaḥ paratantrāt kathaṃ bhidyate |",
    ),
  ],
  afternoonLecture: [
    dialogue(
      "What gives us a reason to call sound impermanent?",
      "This teaching prompt paraphrases the written example.",
      logic,
      "śabdo 'nitya iti ko hetuḥ |",
    ),
    dialogue(
      "How shall we test this cognition?",
      "A question composed for a logic lesson.",
      logic,
      "katham idaṃ jñānaṃ parīkṣāmahe |",
    ),
  ],
  chanting: [
    dialogue(
      "Buddhaṃ śaraṇaṃ gacchāmi…",
      "The refuge formula is a choice for this performance. Yijing describes communal worship.",
      "takakusu-1896-yijing.27",
      "buddhaṃ śaraṇaṃ gacchāmi |",
    ),
    action(
      "(chanting a verse)",
      "Yijing describes a round of chanting. The performance stages an unnamed verse.",
      "takakusu-1896-yijing.29",
    ),
  ],
  procession: [
    action(
      "(chanting at the next hall)",
      "Yijing reports three or five stanzas at a hall.",
      "takakusu-1896-yijing.29",
    ),
  ],
  attendTeacher: [
    dialogue(
      "Upādhyāya, here is your water.",
      "Yijing describes a pupil checking water for insects before giving it to the teacher.",
      pupil,
      "upādhyāya idaṃ jalam |",
    ),
  ],
  firstWatch: [
    action(
      "(sitting quietly in the first watch)",
      "The account describes religious services during this watch. The posture is illustrative.",
      "beal-1911-life.25",
    ),
  ],
  lastWatch: [
    action(
      "(sitting quietly in the last watch)",
      "The account describes religious services during this watch. The posture is illustrative.",
      "beal-1911-life.25",
    ),
  ],
  rest: [
    action(
      "(reading under the breath)",
      "The book and reading place are illustrative.",
    ),
    dialogue(
      "Which commentary did the teacher follow this morning?",
      "A reader's question composed for the scene.",
      study,
    ),
    dialogue(
      "Shall we practise reciting these precepts together?",
      "Yijing describes instruction in the precepts.",
      "takakusu-1896-yijing.14",
    ),
    dialogue(
      "Will you bring your copy to the next lesson?",
      "An invented exchange between two students.",
    ),
  ],
  bathing: [
    dialogue(
      "The bell has sounded. Shall we go to the water?",
      "Yijing describes a signal for bathing at pools near Nālandā. The chosen pool and wording are illustrative.",
      "takakusu-1896-yijing.16",
      "ghaṇṭī tāḍitā puṣkariṇīṃ gacchāmaḥ |",
    ),
  ],
  meal: [
    action(
      "(taking the meal)",
      "The individual and serving scene are reconstructed.",
    ),
  ],
  serveMeal: [
    dialogue(
      "Rice for the saṅgha.",
      "Huili lists rice in a distinguished guest's allowance. This serving is staged.",
      "beal-1911-life.06",
      "saṅghāya odanam |",
    ),
  ],
  carryWater: [
    dialogue(
      "Clean water for the drinking-pots.",
      "Yijing describes care in presenting water to a teacher.",
      pupil,
      "kuṇḍikābhyaḥ śuci jalam |",
    ),
  ],
  gate: [
    dialogue(
      "Before you enter, stranger, what is the mark of a valid reason?",
      "Xuanzang describes difficult questions put to outsiders who wanted to join discussions. He gives no wording for this question.",
      "beal-1884-siyuki-vol2.08",
      "āgantuka kiṃ samyag hetor lakṣaṇam |",
    ),
  ],
  drum: [
    action(
      "(beating the gate drum)",
      "Yijing places a drum outside the gate at dawn and sunset.",
      "takakusu-1896-yijing.23",
    ),
  ],
  pilgrimage: [
    dialogue(
      "Namo buddhāya.",
      "A homage formula chosen for this scene.",
      undefined,
      "namo buddhāya |",
    ),
  ],
  circumambulation: [
    action(
      "(walking around the shrine)",
      "The route and the individual visitor are modeled.",
    ),
  ],
  vinayaExam: [
    dialogue(
      "How is this precept to be recited?",
      "Yijing describes a preceptor explaining offences and teaching the candidate to recite.",
      "takakusu-1896-yijing.14",
      "katham idaṃ śikṣāpadaṃ paṭhitavyam |",
    ),
  ],
  imageBathing: [
    action(
      "(pouring scented water over the image)",
      "Yijing describes image bathing in Indian monasteries.",
      "takakusu-1896-yijing.25",
    ),
  ],
  toothwood: [
    action(
      "(chewing the end of a stick to clean the teeth)",
      "Yijing describes the practice in India and mentions a tree at Nālandā.",
      "takakusu-1896-yijing.toothwood",
    ),
  ],
  sweeping: [
    action(
      "(sweeping near the court)",
      "Yijing describes a pupil sometimes sweeping the teacher's apartment and yard in India. The modeled location, sweeper and order of work are illustrative.",
      pupil,
    ),
    dialogue(
      "I’ll finish this stretch of the floor.",
      "The passage describes a pupil's occasional service. The resident's words and precise task are composed.",
      pupil,
    ),
  ],
  walkingExercise: [
    action(
      "(walking back and forth)",
      "Yijing describes quiet paths and corridors used for walks in India.",
      "takakusu-1896-yijing.19",
    ),
    dialogue(
      "Shall we walk a little after the meal?",
      "The question is composed. Yijing describes customary walking hours.",
      "takakusu-1896-yijing.19",
      "bhojanānantaraṃ kiñcic caṅkramāvaḥ |",
    ),
  ],
  cooking: [
    dialogue(
      "Keep the fire low under the rice.",
      "An instruction composed for the modeled hearth.",
    ),
  ],
  drawWater: [
    dialogue(
      "Look closely. Is there anything living in the water?",
      "Yijing describes a pupil examining water for insects. The wording and the well scene are illustrative.",
      pupil,
      "jale prāṇinaḥ santi kim |",
    ),
  ],
  copying: [
    action(
      "(working on a palm leaf)",
      "The museum comparison is a later inked manuscript. The copying technique in the animation is illustrative.",
      "met-74903.01",
    ),
    dialogue(
      "Pass me the next leaf, please.",
      "The exchange and writing tools are reconstructed.",
      "met-74903.01",
    ),
  ],
  washRobes: [
    dialogue(
      "Wring it well so it can dry.",
      "An exchange composed for the modeled washing place.",
    ),
  ],
  fieldWork: [
    dialogue(
      "Shall we water this row first?",
      "Takakusu describes lay servants cultivating monastic fields. The crop and conversation are illustrative.",
      "takakusu-1896-yijing.30",
    ),
  ],
  lighting: [
    action("(lighting a lamp)", "The lighting round is illustrative."),
  ],
  porter: [
    dialogue(
      "Here is the rice. Where shall I carry it?",
      "Huili describes village households providing rice to the monastery.",
      "beal-1911-life.16",
    ),
    dialogue(
      "Where does the steward want the oil?",
      "An exchange composed for the delivery scene.",
    ),
  ],
  worship: [
    dialogue(
      "Namo buddhāya.",
      "A homage formula chosen for this scene.",
      undefined,
      "namo buddhāya |",
    ),
  ],
};

/** A scheduled activity and one clock value produce the same line in a bubble, subtitle or encounter. */
export function lineFor(
  a: Agent,
  act: ActivityId,
  t: number,
  greeting = false,
): Line | null {
  if (greeting) return GREETING[a.id % GREETING.length];
  const pool = BY_ACT[act];
  if (!pool) return null;
  const slot = Math.floor((t + a.id * 1.37) / 6);
  if ((slot + a.id) % 2 === 1 && act !== "chanting" && act !== "procession")
    return null;
  if (
    (act === "forenoonLecture" || act === "afternoonLecture") &&
    a.role !== "upadhyaya"
  )
    return null;
  if (act === "rest" && (slot + a.id) % 3 !== 0) return null;
  if (act === "gate" && a.role !== "gatekeeper") return null;
  if (act === "debate") {
    const topic =
      (Math.floor(a.id / 2) + Math.floor(slot / 4)) % (pool.length / 2);
    return pool[2 * topic + (slot % 2)];
  }
  return pool[(Math.floor(slot / 2) + a.id) % pool.length];
}
