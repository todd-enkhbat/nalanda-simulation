/**
 * Sanskrit as Nālandā's pupils wrote it. Yijing describes children beginning with the Siddham primer ("siddhirastu",
 * 49 letters) before grammar; the script of 7th-century Magadha was the Siddhamātṛkā. Text is kept in IAST and
 * rendered into the Unicode Siddham block (font: Noto Sans Siddham, OFL).
 */
const V: Record<string, [number, number | null]> = {
  // independent, dependent sign (null = inherent a)
  a: [0x11580, null], "ā": [0x11581, 0x115af], i: [0x11582, 0x115b0], "ī": [0x11583, 0x115b1], u: [0x11584, 0x115b2], "ū": [0x11585, 0x115b3],
  "ṛ": [0x11586, 0x115b4], "ṝ": [0x11587, 0x115b5], "ḷ": [0x11588, null], e: [0x1158a, 0x115b8], ai: [0x1158b, 0x115b9], o: [0x1158c, 0x115ba], au: [0x1158d, 0x115bb],
};
const C: Record<string, number> = {
  k: 0x1158e, kh: 0x1158f, g: 0x11590, gh: 0x11591, "ṅ": 0x11592, c: 0x11593, ch: 0x11594, j: 0x11595, jh: 0x11596, "ñ": 0x11597,
  "ṭ": 0x11598, "ṭh": 0x11599, "ḍ": 0x1159a, "ḍh": 0x1159b, "ṇ": 0x1159c, t: 0x1159d, th: 0x1159e, d: 0x1159f, dh: 0x115a0, n: 0x115a1,
  p: 0x115a2, ph: 0x115a3, b: 0x115a4, bh: 0x115a5, m: 0x115a6, y: 0x115a7, r: 0x115a8, l: 0x115a9, v: 0x115aa, "ś": 0x115ab, "ṣ": 0x115ac, s: 0x115ad, h: 0x115ae,
};
const VIRAMA = 0x115bf, ANUSVARA = 0x115bd, VISARGA = 0x115be, CANDRA = 0x115bc, DANDA = 0x115c2, DDANDA = 0x115c3;
const ch = (n: number) => String.fromCodePoint(n);

/** IAST → Siddham. Non-Sanskrit characters (digits, punctuation, spaces) pass through. */
export function siddham(iast: string): string {
  const s = iast.normalize("NFC").toLowerCase().replace(/'/g, "");
  let out = "";
  let i = 0;
  const take = (tbl: Record<string, unknown>) => {
    for (const len of [2, 1]) { const k = s.slice(i, i + len); if (k in tbl) return k; }
    return null;
  };
  while (i < s.length) {
    const c = take(C);
    if (c) {
      i += c.length;
      out += ch(C[c]);
      const v = take(V);
      if (v) { i += v.length; const sign = V[v][1]; if (sign) out += ch(sign); }
      else out += ch(VIRAMA); // cluster or final consonant
      continue;
    }
    const v = take(V);
    if (v) { i += v.length; out += ch(V[v][0]); continue; }
    const x = s[i++];
    if (x === "ṃ") out += ch(ANUSVARA);
    else if (x === "ḥ") out += ch(VISARGA);
    else if (x === "m̐") out += ch(CANDRA);
    else if (x === "|") out += s[i] === "|" ? (i++, ch(DDANDA)) : ch(DANDA);
    else if (x === ".") out += ch(DANDA);
    else out += x;
  }
  // a virama before a space at a word end is correct Sanskrit spelling; nothing else to fix up
  return out;
}

/** UI words and names. English → IAST. */
export const SA: Record<string, string> = {
  "Walk Nālandā": "nālandāmahāvihāraḥ",
  Year: "varṣam", Time: "kālaḥ", Season: "ṛtuḥ", Weather: "vātāvaraṇam",
  Sound: "śabdaḥ", Labels: "nāmāni", Guide: "mārgadarśakaḥ", Map: "mānacitram", "First person": "svadṛṣṭiḥ", "Third person": "paradṛṣṭiḥ",
  Reconstruction: "punarnirmāṇam", Evidence: "pramāṇam", Plan: "talacitram",
  Monastery: "vihāraḥ", Temple: "caityam", Stūpa: "stūpaḥ", Shrine: "gandhakuṭī", Cell: "layanam", Verandah: "ālindaḥ", Court: "aṅgaṇam",
  Well: "kūpaḥ", Hearth: "cullī", Entrance: "dvārakoṣṭhakaḥ", Library: "dharmagañjaḥ", Tank: "puṣkariṇī",
  Now: "idānīm", Saying: "vacanam", Teaching: "adhyāpanam", Dress: "cīvaram", Sources: "pramāṇāni", "Go there": "tatra gaccha",
  Artifact: "avaśeṣaḥ", "Found": "labdham", "In this room": "asmin koṣṭhe",
  "Monk (bhikṣu)": "bhikṣuḥ", "Elder (sthavira)": "sthaviraḥ", "Novice / student": "śrāmaṇeraḥ", "Lay pupil (māṇava)": "māṇavaḥ",
  "Lay servant ('pure man')": "kalpikāraḥ", "Teacher (upādhyāya) on a preaching seat": "upādhyāyaḥ", Precentor: "stotrācāryaḥ", Gatekeeper: "dvārapālaḥ", Pilgrim: "tīrthayātrikaḥ",
};

/** Activities. ActivityId → IAST. */
export const SA_ACT: Record<string, string> = {
  sleep: "śayanam", lastWatch: "paścimayāme dhyānam", bathing: "prātaḥsnānam", forenoonLecture: "pūrvāhṇe vyākhyānam", imageBathing: "pratimāsnapanam",
  vinayaExam: "vinayapāṭhaḥ parīkṣā ca", circumambulation: "pradakṣiṇā", meal: "bhaktakṛtyam", rest: "svādhyāyaḥ", afternoonLecture: "aparāhṇe vyākhyānam",
  debate: "vādaḥ", chanting: "sāyaṃ stotrapāṭhaḥ", firstWatch: "prathamayāme dhyānam", serveMeal: "bhaktapariveṣaṇam", carryWater: "jalāharaṇam",
  drum: "bherītāḍanam", procession: "stotrayātrā", gate: "dvāre praśnaḥ", pilgrimage: "tīrthayātrā", attendTeacher: "upādhyāyasevā",
  toothwood: "dantakāṣṭhakhādanam", sweeping: "saṃmārjanam", walkingExercise: "caṅkramaṇam", cooking: "pacanam", drawWater: "kūpāj jalodvahanam",
  copying: "pustakalekhanam", washRobes: "cīvaradhāvanam", fieldWork: "kṣetrakarma", lighting: "dīpaprajvālanam", porter: "grāmād bhārāharaṇam", worship: "caityavandanā",
};
