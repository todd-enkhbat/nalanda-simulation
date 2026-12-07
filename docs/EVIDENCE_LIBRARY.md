# The Nālandā Evidence Library

The world is only as good as this library. This doc defines **how sources enter the project, how they become claims, and what we read first** (largely through Columbia's CLIO).

## 1. Pipeline

```
find (CLIO, archive.org, UNESCO, BDRC…)
  → content/sources/<id>.json        bibliographic record + license + access status
  → read (online, or a scan of the print copy)
  → content/excerpts/<id>.json       page-located quote (public domain) or paraphrase (copyrighted)
  → content/claims/<id>.json         one fact, certainty, status, alternatives
  → review (draft → checked → expert-reviewed)
  → consumed by geometry, timeline, sim, UI, personas
```

`access.status` tracks each source: `to-find → requested → in-hand → read → extracted`.

## 2. Copyright rules for a public repo

| Source license | What goes in the repo | What stays out |
|---|---|---|
| Public domain (Beal 1884, Takakusu 1896, ASI reports old enough to be PD — verify per item) | Full text in `corpus/`, quotes in excerpts | — |
| CC licensed (Wikidata CC0, 84000 metadata CC BY) | As the license allows, with attribution | 84000 translation text (CC BY-NC-ND): link only |
| Copyrighted (Stewart 2018, Asher 2015, UNESCO dossier, modern ASI plans) | Citation, page locator, **our paraphrase**, measurements as facts, traced geometry | Scans, PDFs, long quotes, the plan images themselves |

Private working files (scans, PDFs, photos of pages) go in `library/private/`, which is git-ignored.

## 3. How CLIO access works here

- **Catalog search needs no login.** I can search CLIO in the browser pane and turn records into `source` files with call numbers and locations. (Tested 2026-11-30: a search for "Nalanda excavation" returned 15 records, including Stewart 2018.)
- **E-books, databases and JSTOR-type articles need your Columbia sign-in.** You sign in yourself in the browser pane; I never type your password. After that I can read what your access allows.
- **Many key works are print, often Offsite.** You request them (delivery to a library, or a chapter scan if the item allows it); then photograph or scan the relevant pages into `library/private/` and I extract the excerpts and claims.
- Readings are summarised into excerpts and claims, not copied wholesale.

## 4. What to read first (research sprint)

Priority A unlocks geometry; B unlocks time and people; C unlocks the simulation.

### A. Physical site (dimensions, plans, phases)
| # | Work | Why | Access guess |
|---|---|---|---|
| A1 | Stewart, M. L., *Nalanda Mahavihara: a critical analysis of the archaeology of an Indian Buddhist site* (Manohar, 2018) | Modern archaeological synthesis; phases and critique | CLIO: Offsite, DS486.N264 S738 2018 |
| A2 | ASI *Annual Reports* (excavation seasons c. 1915–1937) | Primary plans, measurements, phase sequences | CLIO / HathiTrust; older volumes may be public domain |
| A3 | Ghosh, A., *Nalanda* (ASI guidebook, several editions) | Concise official site description with plan | CLIO; check edition |
| A4 | Sankalia, H. D., *The University of Nālandā* (1934) | Early synthesis of excavation + texts | CLIO / possibly public domain in India — verify |
| A5 | UNESCO World Heritage nomination dossier, site 1502 (2016) | Boundaries, site plan, structure descriptions | whc.unesco.org (blocked to automated fetch; open in the browser pane) |
| A6 | Asher, F., *Nalanda: Situating the Great Monastery* (Marg, 2015) | Art-historical overview with images | CLIO |

### B. Texts, chronology, people
| # | Work | Why |
|---|---|---|
| B1 | Xuanzang, *Great Tang Records of the Western Regions* — Beal 1884 (PD) and Li Rongxi 1996 (BDK) | Eyewitness description, gate exam |
| B2 | Huili, *Life of Xuanzang* — Beal 1888/1911 (PD) | Towers, enclosure, 10,000 figure, Śīlabhadra |
| B3 | Yijing, *Record* — Takakusu 1896 (PD) | Daily routine, governance, 3,000+ monks |
| B4 | Dharmasvāmin's biography — Roerich trans. (1959) | Eyewitness of the 13th-century aftermath |
| B5 | Tāranātha, *History of Buddhism in India* — Chimpa & Chattopadhyaya trans. (1970) | Source of library legends (to be tagged `legend`) |
| B6 | Minhāj-i-Sirāj, *Ṭabaqāt-i-Nāṣirī* — Raverty trans. (1881, PD) | Destruction narrative; **which monastery it describes is contested** |
| B7 | Dutt, S., *Buddhist Monks and Monasteries of India* (1962) | Institutional life, governance |

### C. Life and learning (for NPCs)
| # | Work | Why |
|---|---|---|
| C1 | Yijing (B3), chapters on daily practice | Schedules, bells, bathing, meals |
| C2 | Scholarship on Indian *vāda* / *pramāṇa* debate practice | Debate mechanic for 650 CE |
| C3 | Tengyur catalogues: 84000, BDRC, AIBS *Treasury of the Buddhist Sciences* | Linking scholars to their texts |

Each item above becomes a `source` file in `content/sources/` the moment we locate it in CLIO.

## 5. Gaps we already know about

- Exact per-monastery footprints, wall thicknesses, Temple 3 dimensions (A1–A5).
- Which phase of each structure was standing in 650 CE (A1, A2).
- Yijing's minute-level schedule (C1).
- Presence dates for named people at Nālandā, to the year (B1–B3).
- The rights status of ASI plan drawings.
