# Pilgrim texts on Nālandā — extraction notes

Scope: Nālandā in the public-domain English translations of Xuanzang, Huili and Yijing. These feed the c. 650 CE reconstruction and `schedule:daily-routine-c690`.

## What I read (archive.org OCR, `_djvu.txt`)

| Source id | Edition / scan | Sections extracted |
|---|---|---|
| `source:beal-1884-siyuki-vol2` | Beal, *Si-yu-ki* II, Trübner 1884 — `siyukibuddhistre02hsua` | bk. IX pp. 166–176 (Rājagṛha → Nālandā); bk. VIII p. 110 (Śīlabhadra) |
| `source:beal-1911-life` (new) | Huili/Yancong, *Life of Hiuen-Tsiang*, trans. Beal, new ed. 1911 — `in.ernet.dli.2015.80415`; transcribed from the cleaner 1914 reprint `lifeofhiuentsian030569mbp` (same pagination, checked at p. 110) | bk. III pp. 105–121; bk. IV pp. 154–161; Beal's Introduction pp. xxviii–xl (his abstract of Yijing's *Memoirs*) |
| `source:takakusu-1896-yijing` | Yijing, *Record*, trans. Takakusu 1896 — `arecordbuddhist00takagoog` | Intro pp. xxxi–xxxiv; chs. III, VI, IX, X, XI, XIV, XIX, XX, XXIII, XXV, XXX–XXXII, XXXIV; Additional Notes p. 221 |

- **Chavannes 1894 (*Mémoire … sur les religieux éminents*)**: I couldn't find it on archive.org (I tried several advancedsearch queries by title and creator). It's probably on Gallica. I did not create `source:chavannes-1894-memoire`. Two passages reach us indirectly. Takakusu quotes Chavannes's French on the Nālandā caṅkrama (Takakusu p. 221, excerpt tk.20) and on the monastery offices (Takakusu p. 148 n., tk.26). Beal's Life Introduction also gives an English abstract of Yijing's Nālandā description (lf.24–27, lf.30). **To do:** get Chavannes pp. 84–97 (Nālandā) and replace these second-hand excerpts.
- I skipped Lahiri 1986 because it is copyrighted.
- **OCR quality:** good for Beal 1884 and Beal 1914. Takakusu's diacritics are garbled ("N&landa" and similar). I normalised all excerpts to ASCII and silently corrected OCR errors. Footnotes are interleaved with the main text in Beal's OCR. Page numbers come from the running heads and were checked at the page breaks. Quotes should still be spot-checked against the page images.

## Output

- **Counts:** 3 sources (2 updated, 1 new), 83 excerpts (Si-yu-ki 19, Life 30, Yijing 34) and 117 claims (Si-yu-ki 31, Life 48, Yijing 38). All JSON parses, and every evidence id resolves to an excerpt.
- **Claim ids:** `claim:<subject-slug>.<property-in-kebab-case>.<source-slug>`, matching the other agents. Ids must be lowercase.
- **Testimony:** every claim note begins with `Testimony:`, followed by one of these:
  - eyewitness (Xuanzang)
  - eyewitness (Yijing)
  - Huili's biography (second-hand)
  - Yijing via Beal's abstract
  - hearsay / local tradition
  - Yijing applied to Nālandā by analogy

### Certainty and status policy

- **Eyewitness (Xuanzang or Yijing)** → `attested`.
- **Huili's grand prose** → `inferred` or `conjecture`.
- **Yijing on Indian practice generally, or on Tāmralipti** → `analogy`.
- **Foundation and miracle stories** → `legend` / `conjecture`. This covers the Nāga name, the 500 merchants, the soothsayer, Śīlabhadra's healing dream and Xuanzang's dream.
- **Royal foundation sequence** → `disputed`, because the Si-yu-ki and the Life disagree. The alternative (Śakrāditya = Kumāragupta I, 5th c.) comes from general scholarship and has no excerpt yet; it needs a secondary source.
- **Rhetorical figures** → `conjecture` and/or `disputed`, each with a note. These are:
  - 10,000 monks
  - the abbot entertaining "a myriad"
  - towers "lost in the vapours"
  - 700 years without a breach of the rules
  - 1,000 / 500 / 10 scholars
  - "hundreds" of relics
  - 7–8 in 10 failing the gate examination
  - heights of 200 or 300 "feet"
- **Heights:** Beal's "feet" are probably Chinese *chi* (Tang chi ≈ 0.30 m). So 300 ft ≈ 90 m, which is taller than the Mahābodhi temple (~55 m). Treat these heights as "very tall", not as measurements.

### Population — evidence now available for the shared example claim
`claim:nalanda-site.population-c650` belongs to another agent, so I didn't change it. It can now cite these excerpts:
- Xuanzang "several thousands": sy.07
- Huili 10,000: lf.13
- Yijing >3,000: tk.09, tk.28
- 5,000 variant reading: tk.10
- Memoir 3,500: lf.27

My own versions are `nalanda-site.resident-monks.{beal-1884-siyuki-vol2, beal-1911-life, takakusu-1896-yijing}`.

## Place ids

I used the canonical id `place:nalanda-site`. I created no place files, but my claims reference these new ids, which still need place files:

| id | What it is | Possible identification (NOT mapped) |
|---|---|---|
| place:nalanda-residential-courts | Huili's "outside courts … of four stages" | the monastery row (Monasteries 1–11) |
| place:nalanda-west-vihara | vihāra on the west side where the Buddha stayed 3 months | — |
| place:great-vihara-200ft | "great vihāra about 200 ft", east of the tooth-stick tree | — |
| place:avalokitesvara-vihara | vihāra 100 paces north, with the "moving" image | — |
| place:baladitya-great-vihara | Bālāditya's 300 ft (Si-yu-ki) / 200 ft (Life) vihāra; the Memoir's "great stūpa" 50 paces north of the Mūlagandhakuṭī | often linked to Temple 3 or Temple 12; needs archaeology |
| place:siladitya-brass-vihara | Harṣa's brass-plated vihāra, 100 ft | — |
| place:purnavarman-copper-buddha | 80 ft copper Buddha under a six-stage pavilion, 200 paces east, outside the walls | — |
| place:tara-vihara | brick Tārā vihāra 2–3 li north of the copper Buddha | — |
| place:nalanda-south-gate-well | large well just inside the southern gate | — |
| place:tooth-stick-tree | twin-trunk tree inside the walls | — |
| place:hair-nail-stupa | stūpa with the Buddha's hair and nails | — |
| place:sparrow-stupa | stūpa outside the wall by a tank; the Memoir's 10 ft caitya | — |
| place:mulagandhakuti | "Root Temple"; 100 ft stūpa about 20 paces from the west gate | sometimes linked to the Temple 3 complex |
| place:buddha-cankrama | the Buddha's brick walkway with lime lotuses | — |
| place:kulika-village | village 8–9 li south-west; Maudgalyāyana's birthplace; site of the monastery's farm-house | modern Jagdishpur? — check |
| place:rajagriha-new-city | — | — |

## New properties

These are not in the brief's vocabulary:
- **Site, layout and setting:** distanceFromRajagriha, regionalDistances, nameOrigin, siteDonationLegend, founder, buildingSequence, enclosureWall, plan, storeyHeight, architecturalCharacter, surfaceTreatment, landscape, poolCount, hallCount, apartmentCount, reliquaryLandscape, relativeLocation, plannedSize, constructionStatus, festival, nalandaEstate, population
- **Institution and its rules:** endowedVillages, dailySupply, foundersHallOffering, seniorityRule, rulesSeverity, disciplineRecord, intellectualLife, admissionExamination, curriculum, scholarTiers, lecturesPerDay, advancedStudyDuration, travelCustom, governance, notableScholars, communalProvision
- **People:** arrivalAtNalanda, residence, dailyAllowance, studiesAtNalanda, debateAtGate, propheticDream, office, origin, kin, illness, teaching, profile, residenceAtNalanda, teachersAtNalanda, presence
- **Roles:** duties, definition, function, educationStages, dressInMonastery
- **Schedule:** timekeeping, hourSignal, bellSignal, bathingTime, mealTime, gateDrum, nightSignal, nightWatches, chantingTime, lectureTime, walkingTime, imageBathing, ordinationTime, roomAssignment

## People and roles

**People** (only some have claims):
- **With claims:** xuanzang, yijing, silabhadra, buddhabhadra, ratnasimha, wu-xing, xuanzhao, daoxi.
- **Referenced in claims, no claims of their own:** dharmapala, chandrapala, gunamati, sthiramati, prabhamitra, jinamitra, jnanachandra, sighrabuddha (Beal's uncertain restoration of Ming-min).
- **Named in the texts but not yet given ids:**
  - kings: Śakrāditya, Buddhagupta, Tathāgatagupta, Bālāditya, Vajra, Śīlāditya/Harṣa, Pūrṇavarman, Kumāra (Bhāskaravarman)
  - monks in the debate party: Sāgaramati, Prajñāraśmi, Siṃharaśmi
  - Dacheng-deng (Mahāyānapradīpa), Jayasena
  - authors: Huili, Yancong

**Roles:** karmadana, gatekeeper, vihara-pala, vihara-svamin, sthavira, precentor, pure-man (*jingren*, lay servant), clepsydra-boy, manava (lay pupils), upadhyaya, student, bhiksu.

## Contradictions

1. **Building sequence.** The Si-yu-ki has Vajra building on the west and an unnamed king of Central India building to the north plus the wall. The Life has Vajra building to the north, then "six kings".
2. **Bālāditya's vihāra.** The Si-yu-ki says 300 ft and north of the 200 ft vihāra. The Life says 200 ft and north-west of the convent. The Memoir abstract calls it a "great stūpa" higher than the 100 ft Mūlagandhakuṭī.
3. **Brass vihāra.** The Si-yu-ki gives 100 "in measurement", which Beal reads as length. The Life gives a height of 100 ft and more. The Si-yu-ki and Life p. 118 say it was unfinished. Life p. 159 says it was built and renowned by c. 643, so **show it complete in 650**.
4. **Gates and orientation.**
   - Si-yu-ki: "a high wall with one gate", but also "the southern gate of the wall".
   - Memoir: "the great temple opens to the west", with a "western gate of the great hall".
   - Huili's dream: "Western gate of the hall of Bālāditya".
   - The ASI evidence (west-facing monastery row) should decide this.
5. **Storeys.** Huili says the residential courts are of four stages, and Buddhabhadra's dwelling has "four storeys (or the fourth storey)". The Memoir says three storeys of about 12 ft each, though Beal is unsure whether that refers to the gates.
6. **Population and villages.** About 100 villages c. 640 (Huili) versus more than 200 c. 690 (Yijing). For the population figures, see above.
7. **Water clock.** The Memoir abstract says Nālandā was "the only temple" with one. The Record says clepsydrae were common in great monasteries. This is probably Beal's paraphrase.
8. **Caṅkrama.** Beal has lotuses "carved out of the stone, a foot high". Chavannes, via Takakusu, has lime lotuses about 2 cubits high on brick.
9. **Governance.** At Tāmralipti there was no principal officer and the assembly decided. Nālandā had a "superior" and a Karmadāna as chief officer.
10. **"Hiuen-ta".** Beal (Life p. xl) attaches Yijing's own autobiographical journey to "Hiuen-ta". Takakusu shows it is Yijing's.

## Top findings

**Daily life (c. 690, Yijing):**
1. **Water clock and signals.** A royal-gift clepsydra (a floating perforated bowl, watched by boys) gives 4 day-hours and 4 night-hours. Drum strokes mark each immersion of the bowl, with conch blasts at the end of each hour. Two extra drum strokes mark noon, and anyone found eating after them is expelled. A drum is beaten outside the gate at sunset and at dawn by lay servants. At night only the Karmadāna sounds signals, with a drum in a loft.
2. **Morning bathing.** Every morning a ghaṇṭī calls the monks to bathe. Groups of 100 to 1,000 walk out to more than ten great pools in bathing-sheets. Bathing comes before the noon meal. Monks eat sitting on individual low rattan chairs after washing their hands and feet (the seating is general Indian practice).
3. **Evening chanting.** The community (>3,000) is too big to assemble, so a precentor goes hall to hall from late afternoon to twilight. He sings 3–5 ślokas in each of the 8 halls, preceded by lay servants and boys carrying incense and flowers. Others worship alone facing the Gandhakuṭī.
4. **Night watches.** The night has three watches: the first and last for services and meditation, the middle for sleep. Pupils attend their teacher at the first and last watches. Walks happen in the forenoon and late afternoon.
5. **Institutional calendar and offices.**
   - Before the rains, the assembly reallocates rooms every year by seniority, so nobody owns a cell.
   - Full ordinations take place at dawn on the 17th of the 6th month.
   - The gatekeeper examines outsiders who want to join.
   - The Karmadāna rings for services and runs the kitchen. Lay "pure men" do the menial work.
   - Learned monks travel in sedan-chairs, never on horseback.

**Architecture (c. 650):**
1. **Square, walled campus.** It is a "four-square, like a city precinct" brick-walled enclosure with (per Xuanzang) one main gate. Inside are a "great college" and 8 halls in the middle; Yijing counts 8 halls and 300 apartments. Monasteries were added by successive kings on compass bearings around an original core.
2. **Multi-storey residences.** The residential courts are multi-storeyed: four stages (Huili) or three storeys of about 12 ft (Yijing). They have tiled porch eaves, and Huili adds carved red pillars and balustrades. Treat "towers lost in the mists" as rhetoric meaning tall buildings with many windows.
3. **Monumental temples.** These form a sequence (positions are the Si-yu-ki's):
   - the 200 ft vihāra
   - Avalokiteśvara's vihāra, 100 paces north of it
   - Bālāditya's great vihāra, north again, modelled on the Mahābodhi
   - Harṣa's brass-plated vihāra, south of that, about 100 ft and complete by c. 643
   - the Mūlagandhakuṭī, about 100 ft (positioned by the Memoir: about 20 paces from the west gate)
   
   The heights are unreliable but the relative order is usable.
4. **Outside the walls.** About 200 paces east stands an 80 ft copper Buddha under a six-storey pavilion (Pūrṇavarman). A brick Tārā shrine 2–3 li north holds seven-day festivals with music. Stūpas by tanks lie outside the west wall, with a large well inside the south gate and mango groves and lotus ponds all around.
5. **Hinterland economy.** The monastery owned a farm-house in Kulika village, 8–9 li south-west. About 100 (later more than 200) endowed villages had 200 householders delivering rice, butter and milk daily. Rājagṛha, 30 li south, was a Brahman town of about 1,000 families with two hostels for travelling monks.

## Worth photographing / checking against page images
- Beal, Si-yu-ki II pp. 167–175: the whole Nālandā tour, to verify bearings and paces.
- Beal, Life pp. 110–113 and pp. xxxvi–xxxviii.
- Takakusu pp. 144–146 (clepsydra), p. 154 (halls and apartments) and p. 221.
- No plans or plates in these volumes are relevant.
