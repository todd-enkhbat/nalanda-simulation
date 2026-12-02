import type { ActivityId, Agent } from "./routine";

/**
 * What people say. Every line is either a quotation of a text in the Nālandā curriculum, a formula the sources say
 * was used (greeting, chant), or an everyday line written for the model and marked as such.
 */
export interface Line { text: string; src: string; cert: "attested" | "inferred" | "analogy" | "conjecture"; sa?: string }

const L = (text: string, src: string, cert: Line["cert"]): Line => ({ text, src, cert });

export const GREETING: Line[] = [
  L("Svāgatam! Welcome, friend.", "Monks greet a newcomer with 'svāgata', 'welcome' (Yijing, ch. on receiving guests).", "attested"),
  L("Svāgatam, āyuṣman. Have you come far?", "The 'svāgata' greeting (Yijing); the question is written for the model.", "inferred"),
];

const BY_ACT: Partial<Record<ActivityId, Line[]>> = {
  debate: [
    L("Sound is impermanent — because it is produced — like a pot.", "Dignāga's standard example of a valid inference (Nyāyamukha), taught in the logic (hetuvidyā) curriculum.", "attested"),
    L("Your reason is inconclusive: space is unproduced, yet is it permanent?", "Debate in the hetuvidyā manner; the wording is written for the model.", "conjecture"),
    L("Whatever arises dependently, that we call emptiness.", "Nāgārjuna, Mūlamadhyamakakārikā 24.18.", "attested"),
    L("If all is empty, your own words are empty too!", "A standard objection answered in Nāgārjuna's Vigrahavyāvartanī.", "attested"),
    L("All this is mind only.", "'Cittamātram idaṃ', Daśabhūmika Sūtra, central to Yogācāra study at Nālandā.", "attested"),
    L("Then how do separate minds see one world?", "A standard objection answered in Vasubandhu's Viṃśatikā.", "attested"),
  ],
  forenoonLecture: [
    L("Evaṃ mayā śrutam — thus have I heard…", "Opening formula of the sūtras.", "attested"),
    L("All conditioned things are impermanent.", "'Sarve saṃskārā anityāḥ', a core teaching.", "attested"),
    L("Consciousness has three natures: imagined, dependent, perfected.", "Vasubandhu, Trisvabhāvanirdeśa (Yogācāra; Śīlabhadra taught Xuanzang the Yogācārabhūmi).", "attested"),
  ],
  afternoonLecture: [
    L("Neither from itself nor from another do things arise.", "Nāgārjuna, Mūlamadhyamakakārikā 1.1.", "attested"),
    L("A valid cognition is one that does not deceive.", "The definition of pramāṇa in the Dignāga–Dharmakīrti tradition.", "attested"),
  ],
  chanting: [
    L("Buddhaṃ śaraṇaṃ gacchāmi…", "The threefold refuge.", "attested"),
    L("♪ (Mātṛceṭa's Hymn in 150 Verses)", "Yijing: Mātṛceṭa's hymns are learnt by all and chanted in the evening service.", "attested"),
  ],
  procession: [L("♪ (three to five ślokas at each hall)", "The precentor chants 3–5 ślokas in each hall (Yijing).", "attested")],
  attendTeacher: [L("Upādhyāya, here are your water-pot and tooth-wood.", "Pupils bring the teacher water and tooth-wood at the start of the day (Yijing).", "attested")],
  firstWatch: [L("(meditating in silence)", "First watch: meditation (Yijing).", "attested")],
  lastWatch: [L("(meditating in silence)", "Last watch: meditation (Yijing).", "attested")],
  rest: [
    L("(reading the Abhidharmakośa under his breath)", "Study in the cells after the meal (reconstruction); Vasubandhu's Abhidharmakośa was a standard text.", "conjecture"),
    L("Which commentary did the teacher follow this morning — Sthiramati's?", "Sthiramati is among Nālandā's masters named by Xuanzang; the line is written for the model.", "conjecture"),
    L("My upādhyāya says I must know the Vinaya by heart before the rains.", "New monks learn the Vinaya first (Yijing); the line is written for the model.", "inferred"),
    L("Have you heard? A monk from China has come to hear Śīlabhadra.", "Xuanzang studied under Śīlabhadra (Huili); the line is written for the model.", "inferred"),
    L("(copying a leaf with an iron stylus, then rubbing in lamp-black)", "Palm-leaf writing practice of the period (analogy).", "analogy"),
  ],
  bathing: [L("The ghaṇṭī has sounded — to the tank.", "The bell calls the monks to bathe (Yijing); the wording is written for the model.", "inferred")],
  meal: [L("(eating in silence before noon)", "The meal is finished before noon (Yijing).", "attested")],
  serveMeal: [L("Rice, ghee and lentils for the saṅgha.", "Xuanzang's allowance at Nālandā included rice, ghee and other foods (Huili); the line is written for the model.", "inferred")],
  carryWater: [L("Clean water for the drinking-pots.", "Two water pots, one clean (Yijing); the line is written for the model.", "inferred")],
  gate: [L("Before you enter, stranger: what is the mark of a valid reason?", "Outsiders were tested with hard questions at the gate; 7–8 in 10 failed (Xuanzang).", "attested")],
  drum: [L("(beating the gate drum)", "At dawn and sunset a drum is beaten outside the gate (Yijing).", "attested")],
  pilgrimage: [L("Namo buddhāya.", "Homage formula.", "attested")],
  circumambulation: [L("(walking clockwise, keeping the shrine on the right)", "Pradakṣiṇā.", "attested")],
  vinayaExam: [L("A bhikṣu who eats after noon commits an offence…", "Rule on untimely eating (Prātimokṣa), recited daily by new monks (Yijing).", "attested")],
  imageBathing: [L("(pouring scented water over the image)", "Bathing the image with perfumed water (Yijing).", "attested")],
  toothwood: [L("(chewing a twig of tooth-wood, then rinsing the mouth)", "Every morning one chews tooth-wood before anything else (Yijing ch. VIII).", "attested")],
  sweeping: [
    L("(sweeping the verandah from the cell doors outward)", "The pupil sweeps the apartment and the yard (Yijing ch. XXV).", "attested"),
    L("The upādhyāya's floor first, then the court.", "Pupils sweep for the teacher (Yijing); the line is written for the model.", "inferred"),
  ],
  walkingExercise: [
    L("(walking slowly up and down, silent)", "Walking backwards and forwards along a path, away from noise (Yijing ch. XXIII).", "attested"),
    L("Walking settles the meal and clears the mind.", "Yijing gives health as the purpose of walking up and down; the wording is written for the model.", "inferred"),
  ],
  cooking: [L("Keep the fire low under the rice — the meal must be ready before noon.", "The meal is eaten before noon (Yijing); the line is written for the model.", "inferred")],
  drawWater: [L("Strain it first — look for any living thing.", "Water is examined for insects and strained before use (Yijing ch. XXV).", "attested")],
  copying: [
    L("(incising a line of the Aṣṭasāhasrikā with an iron stylus)", "Pāla-period Prajñāpāramitā manuscripts on palm leaf (analogy for the work).", "analogy"),
    L("Pass the lamp-black; this leaf is done.", "Incised leaves are rubbed with soot to show the letters (analogy); the line is written for the model.", "analogy"),
  ],
  washRobes: [L("Wring it well — it must dry before the evening chant.", "Robes are washed and dried on lines (Vinaya); the line is written for the model.", "analogy")],
  fieldWork: [L("The radishes are up; the beans need water.", "The 'pure men' cultivate fields for the saṅgha (Takakusu on Yijing); the line is written for the model.", "conjecture")],
  lighting: [L("(lighting the lamps along the verandah)", "Lamp-lighting at dusk (reconstruction).", "conjecture")],
  porter: [
    L("Rice from Baragaon, and a jar of ghee.", "Householders bring rice, butter and milk daily (Huili); the village name is today's.", "inferred"),
    L("Where does the steward want the oil?", "Supplies from the villages (Xuanzang, Yijing); the line is written for the model.", "conjecture"),
  ],
  worship: [L("Namo buddhāya.", "Homage formula.", "attested")],
};

/** The line an agent is saying now, or null if silent. Changes every ~6 s; only some people speak at a time. */
export function lineFor(a: Agent, act: ActivityId, t: number): Line | null {
  const pool = BY_ACT[act];
  if (!pool) return null;
  const slot = Math.floor((t + a.id * 1.37) / 6);
  // a conversation: about half the time this person is the one speaking
  if ((slot + a.id) % 2 === 1 && act !== "chanting" && act !== "procession") return null;
  // at a lecture only the teacher speaks
  if ((act === "forenoonLecture" || act === "afternoonLecture") && a.role !== "upadhyaya") return null;
  if (act === "rest" && (slot + a.id) % 3 !== 0) return null;
  if (act === "gate" && a.role !== "gatekeeper") return null;
  // debate goes in pairs of thesis and objection, so neighbours answer each other
  if (act === "debate") { const topic = Math.floor(a.id / 2 + slot / 4) % (pool.length / 2); return pool[2 * topic + (slot % 2)]; }
  return pool[(slot + a.id) % pool.length];
}

/** The Sanskrit of each line, where there is one (originals for the quotations; plain renderings for the rest). */
const SA_LINES: Record<string, string> = {
  "Svāgatam! Welcome, friend.": "svāgatam |",
  "Svāgatam, āyuṣman. Have you come far?": "svāgatam āyuṣman | kaccid dūrād āgato 'si |",
  "Sound is impermanent — because it is produced — like a pot.": "anityaḥ śabdaḥ kṛtakatvāt ghaṭavat |",
  "Your reason is inconclusive: space is unproduced, yet is it permanent?": "anaikāntiko hetuḥ |",
  "Whatever arises dependently, that we call emptiness.": "yaḥ pratītyasamutpādaḥ śūnyatāṃ tāṃ pracakṣmahe |",
  "If all is empty, your own words are empty too!": "sarvaṃ śūnyaṃ ced vacanam api te śūnyam |",
  "All this is mind only.": "cittamātram idaṃ yad uta traidhātukam |",
  "Then how do separate minds see one world?": "kathaṃ tarhi bhinnacittāḥ ekaṃ lokaṃ paśyanti |",
  "Evaṃ mayā śrutam — thus have I heard…": "evaṃ mayā śrutam ekasmin samaye |",
  "All conditioned things are impermanent.": "sarve saṃskārā anityāḥ |",
  "Consciousness has three natures: imagined, dependent, perfected.": "kalpitaḥ paratantraś ca pariniṣpanna eva ca |",
  "Neither from itself nor from another do things arise.": "na svato nāpi parato na dvābhyāṃ nāpy ahetutaḥ |",
  "A valid cognition is one that does not deceive.": "pramāṇam avisaṃvādi jñānam |",
  "Buddhaṃ śaraṇaṃ gacchāmi…": "buddhaṃ śaraṇaṃ gacchāmi |",
  "Upādhyāya, here are your water-pot and tooth-wood.": "upādhyāya idaṃ kuṇḍikā dantakāṣṭhaṃ ca |",
  "Before you enter, stranger: what is the mark of a valid reason?": "āgantuka kiṃ samyag hetor lakṣaṇam |",
  "Namo buddhāya.": "namo buddhāya |",
  "The ghaṇṭī has sounded — to the tank.": "ghaṇṭī tāḍitā puṣkariṇīṃ gacchāmaḥ |",
  "Rice, ghee and lentils for the saṅgha.": "saṅghāya odanaṃ ghṛtaṃ sūpaś ca |",
  "Clean water for the drinking-pots.": "kuṇḍikābhyaḥ śuci jalam |",
  "Strain it first — look for any living thing.": "pūrvaṃ parisrāvaya prāṇino 'vekṣasva |",
  "Walking settles the meal and clears the mind.": "caṅkramaṇena bhaktaṃ jīryati cittaṃ ca prasīdati |",
  "A bhikṣu who eats after noon commits an offence…": "vikālabhojane pātayantikā |",
};
for (const l of [...GREETING, ...Object.values(BY_ACT).flat()]) if (l && SA_LINES[l.text]) l.sa = SA_LINES[l.text];
