import { narrationOf } from "../content";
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
type Raw = Omit<Folio, "title" | "context"> & { title?: string };
/**
 * Where each folio lies and what it quotes. Titles and any context note are in content/narration (folio.<id>).
 * Two teachings ("emptiness", "mind-only") quote English renderings that have no source record yet; they keep their
 * title, quote and attribution here until a sourced, licence-checked translation is added as an excerpt.
 */
const RAW: Raw[] = [
  { id: "ten-thousand", sa: "daśasahasrāṇi bhikṣavaḥ", excerpt: "excerpt:beal-1911-life.13", place: "place:monastery-1", at: "entrance" },
  { id: "pulpits", sa: "śataṃ dharmāsanāni", excerpt: "excerpt:beal-1911-life.14", place: "place:monastery-4", at: "court" },
  { id: "gate", sa: "dvārapālasya praśnāḥ", excerpt: "excerpt:beal-1884-siyuki-vol2.08", place: "place:monastery-1a", at: "entrance" },
  { id: "villages", sa: "dviśatādhikā grāmāḥ", excerpt: "excerpt:takakusu-1896-yijing.09", place: "place:monastery-5", at: "court" },
  { id: "clock", sa: "ghaṭikāyantram", excerpt: "excerpt:takakusu-1896-yijing.21", place: "place:monastery-6", at: "court" },
  { id: "siddham", sa: "siddhirastu", excerpt: "excerpt:takakusu-1896-yijing.31", place: "place:monastery-7", at: "verandah" },
  { id: "masters", sa: "nālandāyā ācāryāḥ", excerpt: "excerpt:beal-1884-siyuki-vol2.09", place: "place:temple-12", at: "east" },
  { id: "baladitya", sa: "bālādityasya mahāvihāraḥ", excerpt: "excerpt:beal-1884-siyuki-vol2.13", place: "place:temple-3", at: "north" },
  { id: "founders", sa: "saṅghārāmakārakā rājānaḥ", excerpt: "excerpt:beal-1884-siyuki-vol2.04", place: "place:temple-13", at: "east" },
  { id: "teachers", sa: "ācāryāḥ", excerpt: "excerpt:takakusu-1896-yijing.33", place: "place:monastery-10", at: "court" },
  { id: "silabhadra", sa: "śīlabhadraḥ", excerpt: "excerpt:beal-1884-siyuki-vol2.18", place: "place:monastery-11", at: "court" },
  { id: "levels", sa: "aṣṭau bhūmayaḥ", excerpt: "excerpt:asi-ar-1921-22.04", place: "place:monastery-1", at: "court" },
  { id: "devapala", sa: "suvarṇadvīpād dānam", excerpt: "excerpt:asi-ar-1924-25.25", place: "place:monastery-1b", at: "entrance" },
  { id: "fire", sa: "agnidāhaḥ", excerpt: "excerpt:asi-ar-1922-23.14", place: "place:monastery-8", at: "court" },
  { id: "armour", sa: "kavacāni", excerpt: "excerpt:asi-ar-1922-23.17", place: "place:monastery-9", at: "court" },
  { id: "orange", sa: "stūpasya utkhananam", excerpt: "excerpt:asi-ar-1925-26.08", place: "place:temple-3", at: "east" },
  { id: "emptiness", title: "Teaching: dependent arising", sa: "yaḥ pratītyasamutpādaḥ śūnyatāṃ tāṃ pracakṣmahe",
    quote: "Whatever arises dependently, that we call emptiness; that is a dependent designation; that itself is the middle way.", source: "Nāgārjuna, Mūlamadhyamakakārikā 24.18 — studied at Nālandā (the Madhyamaka masters Āryadeva and Candrakīrti are associated with it).", place: "place:monastery-5", at: "verandah" },
  { id: "inference", sa: "hetu · dṛṣṭānta",
    excerpt: "excerpt:dsbc-nyayapravesaka.01", place: "place:monastery-4", at: "verandah" },
  { id: "mind-only", title: "Teaching: mind only", sa: "cittamātram idaṃ yad uta traidhātukam",
    quote: "All this, the three realms, is mind only.", source: "Daśabhūmika Sūtra; Śīlabhadra expounded the Yogācārabhūmi to Xuanzang here (Huili).", place: "place:monastery-6", at: "verandah" },
];

export const FOLIOS: Folio[] = RAW.map((f) => {
  if (!f.excerpt) return { ...f, title: f.title ?? f.id };
  const n = narrationOf(`narration:folio.${f.id}`);
  return { ...f, title: n.title ?? f.id, context: n.text };
});
