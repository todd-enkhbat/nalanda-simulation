/**
 * Folios to find: palm-leaf pages left on reading stands round the campus. Each carries one thing worth knowing —
 * from the pilgrims' accounts, the excavation reports, or the texts taught here — with its source.
 * Text is quoted from the excerpts in content/excerpts (public-domain translations: Beal 1884/1911, Takakusu 1896;
 * ASI reports) or from the named Sanskrit text.
 */
export interface Folio {
  id: string; title: string; sa: string; excerpt?: string; quote?: string; source?: string; context?: string;
  place: string; at: "entrance" | "court" | "verandah" | "north" | "east" | "south" | "west";
}
export const FOLIOS: Folio[] = [
  { id: "ten-thousand", title: "Ten thousand monks", sa: "daśasahasrāṇi bhikṣavaḥ", excerpt: "excerpt:beal-1911-life.13", place: "place:monastery-1", at: "entrance" },
  { id: "pulpits", title: "A hundred pulpits a day", sa: "śataṃ dharmāsanāni", excerpt: "excerpt:beal-1911-life.14", place: "place:monastery-4", at: "court" },
  { id: "gate", title: "The gatekeeper's hard questions", sa: "dvārapālasya praśnāḥ", excerpt: "excerpt:beal-1884-siyuki-vol2.08", place: "place:monastery-1a", at: "entrance" },
  { id: "villages", title: "More than two hundred villages", sa: "dviśatādhikā grāmāḥ", excerpt: "excerpt:takakusu-1896-yijing.09", place: "place:monastery-5", at: "court" },
  { id: "clock", title: "Water-clocks and the hours", sa: "ghaṭikāyantram", excerpt: "excerpt:takakusu-1896-yijing.21", place: "place:monastery-6", at: "court" },
  { id: "siddham", title: "Learning to read: the Siddham primer", sa: "siddhirastu", excerpt: "excerpt:takakusu-1896-yijing.31", place: "place:monastery-7", at: "verandah" },
  { id: "masters", title: "The masters of Nālandā", sa: "nālandāyā ācāryāḥ", excerpt: "excerpt:beal-1884-siyuki-vol2.09", place: "place:temple-12", at: "east" },
  { id: "baladitya", title: "Bālāditya's great vihāra", sa: "bālādityasya mahāvihāraḥ", excerpt: "excerpt:beal-1884-siyuki-vol2.13", context: "Xuanzang attributes a great vihāra to Bālāditya. The identification of that building with excavated Temple 3 remains open. This reading stand invites comparison with the surviving brickwork.", place: "place:temple-3", at: "north" },
  { id: "founders", title: "The kings who built it", sa: "saṅghārāmakārakā rājānaḥ", excerpt: "excerpt:beal-1884-siyuki-vol2.04", place: "place:temple-13", at: "east" },
  { id: "teachers", title: "The teachers Yijing knew", sa: "ācāryāḥ", excerpt: "excerpt:takakusu-1896-yijing.33", place: "place:monastery-10", at: "court" },
  { id: "silabhadra", title: "Śīlabhadra", sa: "śīlabhadraḥ", excerpt: "excerpt:beal-1884-siyuki-vol2.18", place: "place:monastery-11", at: "court" },
  { id: "levels", title: "Eight monasteries, one on another", sa: "aṣṭau bhūmayaḥ", excerpt: "excerpt:asi-ar-1921-22.04", place: "place:monastery-1", at: "court" },
  { id: "devapala", title: "A gift from Suvarṇadvīpa", sa: "suvarṇadvīpād dānam", excerpt: "excerpt:asi-ar-1924-25.25", place: "place:monastery-1b", at: "entrance" },
  { id: "fire", title: "The fire", sa: "agnidāhaḥ", excerpt: "excerpt:asi-ar-1922-23.14", place: "place:monastery-8", at: "court" },
  { id: "armour", title: "Mail armour among the finds", sa: "kavacāni", excerpt: "excerpt:asi-ar-1922-23.17", place: "place:monastery-9", at: "court" },
  { id: "orange", title: "Peeling the stūpa like an orange", sa: "stūpasya utkhananam", excerpt: "excerpt:asi-ar-1925-26.08", place: "place:temple-3", at: "east" },
  { id: "emptiness", title: "Teaching: dependent arising", sa: "yaḥ pratītyasamutpādaḥ śūnyatāṃ tāṃ pracakṣmahe",
    quote: "Whatever arises dependently, that we call emptiness; that is a dependent designation; that itself is the middle way.", source: "Nāgārjuna, Mūlamadhyamakakārikā 24.18 — studied at Nālandā (the Madhyamaka masters Āryadeva and Candrakīrti are associated with it).", place: "place:monastery-5", at: "verandah" },
  { id: "inference", title: "Teaching · a valid inference", sa: "hetu · dṛṣṭānta",
    excerpt: "excerpt:dsbc-nyayapravesaka.01", place: "place:monastery-4", at: "verandah" },
  { id: "mind-only", title: "Teaching: mind only", sa: "cittamātram idaṃ yad uta traidhātukam",
    quote: "All this, the three realms, is mind only.", source: "Daśabhūmika Sūtra; Śīlabhadra expounded the Yogācārabhūmi to Xuanzang here (Huili).", place: "place:monastery-6", at: "verandah" },
];
