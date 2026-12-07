# Research sprint 1 — summary (2026-12-01)

## What is in `content/` now
| Kind | Count |
|---|---|
| Sources | 42 |
| Excerpts (page-cited) | 467 |
| Claims (all `draft`) | 680 |
| Places / people / roles | 44 / 8 / 12 (stubs, except `place:nalanda-site`) |

Cross-check (Python, not zod — zod not installed yet): all JSON parses, ids unique and well-formed, every claim's evidence exists, every excerpt's source exists, disputed claims have alternatives. Still missing: `schedule:daily-routine-c690` as an entity (16 claims point at it).

Coverage: ASI Annual Reports 1915-16 → 1936-37 (+ 1937-38 Part I), Eastern Circle 1915-16 → 1919-20, Xuanzang (Beal 1884), Huili's *Life* (Beal 1911), Yijing (Takakusu 1896). Details per source: `asi_1915_1921.md`, `asi_1921_1928.md`, `asi_1928_1937.md`, `pilgrim_texts.md`.

## What this gives the build
- **Monastery template, measured**: Monasteries 1, 7, 9, 10, 11 are all ~61–65 × 51–54 m; 34–37 cells of ~2.8–3.7 m; verandah ~3.2 m; west entrance with porch/stair, east shrine bay, SW stair, courtyard well, hearths/ovens, NE drain. Room height 11 ft (3.35 m) from beam holes (Monastery 4); at least two storeys; timber columns on stone bases; concrete-on-beam floors.
- **Phases**: Monastery 1 has 9 levels in ~25 ft; Devapāla level (9th c.) ends in fire; Monastery 4 pavements at −10/−16/−18 ft. Temple 3 = 7 nested stupas (nucleus 5′8″ square; 4th stupa 47 ft across; 5th with stucco corner towers). Temple 12 two-storey shrine (+15 ft walkway).
- **Daily life c. 690 (Yijing)**: water clock + drums/conch, noon cut-off, morning bathing at 10+ pools, hall-to-hall evening chanting through 8 halls, 3 night watches, annual room reallocation, gatekeeper exam.
- **Campus c. 650 (Xuanzang/Huili)**: walled precinct, 8 halls/300 apartments, sequence of great vihāras (Bālāditya's etc.); heights are rhetorical.
- **Modern fabric to flag**: vaulted roofs (1918), rebuilt walls of Monasteries 7–8, Temple 3 east face (1934–35, after the 15 Jan 1934 earthquake), Monastery 5 doorway (1929–30).

## Open contradictions (recorded as `disputed`)
Spooner start 1915 vs 1916; Monastery 1 levels 8 vs 9; Temple 3 nucleus height; NE vs NW corner tower; Temple 13 wall 33′ vs 21′; Devapāla plate find year; gate orientation in the texts.

## Gaps
- Not online: ASI AR 1920-21; 1937-38 Part II; Eastern Circle 1918-19.
- Temple 14: nothing in these volumes. Monastery 12 and the northern row: unexcavated.
- Brick sizes: almost none recorded.
- Copyrighted modern scholarship not yet read: Stewart (2018 + Pāla study), Asher 2015, Rajani 2016 & 2019 (JSTOR), Kumar 2018 (EBSCO), UNESCO dossier + ICOMOS evaluation.
- Mapping textual temples (Bālāditya's, Mūlagandhakuṭī…) to excavated temples: not attempted yet.

## Plates to view at full resolution (for tracing)
1. Eastern Circle 1919-20 Pl. I (Monastery 1 plan + sections) and Pl. II (Temple 3 plan) — archive.org `india.history.resource.112364`, PDF pp. 58, 60
2. ASI AR 1922-23 Pl. XVIII (site plan, Monasteries 1/1A/1B/4 with strata) — `in.ernet.dli.2015.35512`, PDF p. 336
3. ASI AR 1930-34 Pl. LXXI (site survey to 1932), LXIX (Temple 12), LXXII (Monastery 10 plan + section)
4. ASI AR 1929-30 Pl. XXXII (Monastery 8); 1928-29 Pl. XXXIV (Monastery 7)

## Next
1. Read the copyrighted modern sources (needs JSTOR terms accepted; PDF downloads need a permission rule).
2. Georeference plates 1–3 in QGIS → `data/geo/`.
3. Human spot-check of a sample of claims against page images; then promote to `checked`.
4. Install the toolchain and run the real zod validation in CI.
