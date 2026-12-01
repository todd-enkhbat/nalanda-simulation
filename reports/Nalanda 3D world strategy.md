# Build a walkable Nālandā that cites itself

**Build a browser-walkable reconstruction of Nālandā Mahāvihāra as it was around 640–690 CE, in the format of the viral campus simulators, where every building, scholar and simulated monk carries a visible confidence level and links back to its sources and to the Tengyur texts the Nālandā Project is translating.** Three facts make this the right project. First, the Eternity Foundation's project already calls itself a "Restoration & Experience" effort and promises "immersive educational experiences", yet nalanda.wiki is a one-page Squarespace placeholder with no map, no data and no 3D, so the experience half is visibly unbuilt. Second, David Kittay is both an Eternity advisor and the instructor of RELI GU4616 "Technology, Religion, Future", a seminar that covers ethics in virtual worlds and karma when humans merge with machines. Third, no public, downloadable 3D reconstruction of Nālandā appears to exist. The build itself should be modest. Procedurally generate the eleven excavated monasteries from one parametric template in Blender, hand-model one hero structure (Temple 3, the "Sāriputra stupa"), and serve it with three.js on free static hosting. Drive everything from a single git-tracked "claims" dataset that powers the geometry, the info panels and the inhabitants. AI belongs in two places only: atmosphere, and a few source-grounded named characters behind a server-side proxy. It should never generate the architecture or invent doctrine. What will separate this from findtheowl.dev, Columbia's existing entry in the genre, is scholarly honesty: an "evidence view" toggle that shows what is excavated, what is inferred and what is conjecture.

## The Nālandā Project has a missing "Experience" half

The X post that prompted this idea has nothing to do with Nālandā. In it, Stanford student Matthew Yu, who built stanfordsimulator.com ("a walkable, 1:1 stylised Stanford campus in your browser"), lists copies that students built at Berkeley, Yale, Columbia, Vanderbilt and UTD. **Columbia's entry, findtheowl.dev, is an "Unofficial student project" with WASD controls, a season and time-of-day toggle, and a claimed 600,000 triangles** ([fxtwitter](https://api.fxtwitter.com/matthewyuart/status/2127459644188819528); [findtheowl.dev](https://findtheowl.dev/)). The Stanford site credits "© OpenStreetMap contributors" and ships one Vite-style bundle of about 237 KB, which points to three.js geometry built from OSM data ([stanfordsimulator.com](https://www.stanfordsimulator.com/)). The genre is therefore light, fast to build and viral. A Columbia student would add little by making a second modern campus, but a lot by making a historical and scholarly one.

nalanda.wiki is the other half of the picture. It is a single Squarespace landing page for "The Great Library of Nālandā". It tells the history (founded early 5th century, about 10,000 students, three libraries burned), describes the Tengyur's "491 texts by 17 scholar-adepts", and states a mission of AI-assisted translation. Its only calls to action are a newsletter and social links, and /about, /team and /mission all return 404 ([nalanda.wiki](https://www.nalanda.wiki/)). Its backer, the Eternity Foundation, was founded in 2025. **It lists David Kittay (Columbia University / Tibet House US) as an advisor and names Tibet House US, AIBS and the Columbia Center for Buddhist Studies as program partners.** It describes its mission as building digital versions of historic libraries and "immersive educational experiences" ([eternity.giving](https://www.eternity.giving/)). An executive director's LinkedIn post calls the effort "The Great Library of Nālandā AI Restoration & Experience Project" ([LinkedIn, via search](https://www.linkedin.com/in/nicolas-sarian-170868aa/)). Nothing immersive has been published.

Kittay is the right audience for a project at this intersection. He is an Adjunct Assistant Professor of Religion and a translator of Guhyasamāja literature, and he has taught "Reincarnation, Simulation, Resurrection" ([Columbia Religion](https://religion.columbia.edu/content/david-kittay)). **His Fall 2026 seminar GU4616 (23 of 25 enrolled) reads McLuhan, Mumford, Kurzweil and Lanier, and covers ethics in virtual worlds, Burning Man, and karma when humans merge with silicon-based entities** ([Columbia Directory of Classes](https://doc.sis.columbia.edu/subj/RELI/W4616-20263-001/)). No source spells out the abbreviation "TRF"; matching it to this course is an inference from the initials. Two cautions follow from this. The semester is in its final weeks as of 30 November 2026, so a scoped-down demo may be all that fits this term. And Kittay's actual role in Eternity's translation work, beyond the "advisor" listing, is not publicly documented. Nothing public says Eternity wants a 3D component.

### The pitch in one paragraph

*"Walk Nālandā" is a free, browser-walkable reconstruction of the mahāvihāra around 650 CE, the decades when Xuanzang and Yijing lived there. It works like the campus simulators going viral this fall, with one difference: every wall knows how sure we are about it. Toggle "evidence view" and the excavated brick turns solid while the conjectural towers turn translucent. Click a building and you see the ASI excavation record and the pilgrim's description side by side. Walk to the gate, and the gatekeeper scholar examines you, as Xuanzang reports he examined every newcomer. Inside, scholars such as Śīlabhadra point you to the actual Tengyur works that the Nālandā Project is now translating with AI. The project is itself an argument for the seminar. It asks what it means to let an AI speak for a revered teacher, and answers by making every AI utterance show its sources and its uncertainty.*

That last sentence matters most for this audience. In a seminar on technology and religion, the artifact should come with a short designer's essay. The essay should explain why the build refuses to let a model improvise doctrine, why some figures are not voiced at all, and how the evidence toggle carries out the London Charter's transparency principle. Read that way, the simulation becomes an object of reflection for the course and not only a demo.

## Show Kittay one walk, one gate and one evidence toggle

The demo has to work on a teacher's laptop from a link, in under a minute. It should prove three things: the place is grounded in archaeology, the world is honest about uncertainty, and it connects to the translation corpus. On that basis the MVP has five parts.

**1. The site.** A walkable site plan of the excavated core: about **488 × 244 m, a ~30 m north–south passage, a row of about 11 west-facing brick monasteries on the east, and temples on the west, closed at the south by Temple 3** ([Wikipedia: Nalanda mahavihara](https://en.wikipedia.org/wiki/Nalanda_mahavihara)). Every monastery is generated from one template. Temple 3 is the single hand-detailed hero. Temple 3 has at least seven construction phases, with phase 5 (often dated to the 6th century) best preserved, including corner towers and stucco Buddha and Bodhisattva images ([indianvagabond.com](https://indianvagabond.com/2024/01/27/nalanda-mahavihara-archaeological-site/)).

**2. An evidence-view toggle.** It tints every mesh by a four-level certainty scale:
- excavated
- inferred from excavation
- by analogy with comparable sites
- conjecture

A second toggle switches between "ruins today" and "c. 650 CE". This follows the London Charter and Seville Principles. Both define authenticity as evidence-based accuracy rather than photorealism ([Cazzaro, Bologna](https://amsdottorato.unibo.it/id/eprint/10817/1/irene_cazzaro_digital_3d_reconstructions.pdf); [Seville Principles](https://vwhl.luddy.indiana.edu/sevillePrinciples/index.html)).

**3. A guided tour.** Six to eight narrated stops that drive the camera, framed as Xuanzang's arrival. Guidance is essential, not decoration. In one classroom test of Assassin's Creed's Discovery Tour, **55% of students passed a follow-up quiz after normal class versus 42% after the tour** ([Engadget](https://www.engadget.com/2018-02-13-assassins-creed-origins-discovery-tour.html)), so immersion alone does not teach.

**4. The gatekeeper examination.** This is the opening quest. Xuanzang's account says the keeper of the gate "proposes some hard questions" and **seven or eight in ten fail** ([ThePrint excerpt](https://theprint.in/pageturner/excerpt/nalanda-had-a-scholar-at-the-gate-to-screen-students-only-three-out-of-10-were-admitted/2482002); [Beal, vol. II](https://archive.org/stream/in.ernet.dli.2015.84923/2015.84923.Buddhist-Records-Of-The-Western-World-Vol-Ii_djvu.txt)). For the MVP, draw the questions from a curated, source-tied bank. A failed visitor is told to "return after further study", which matches the attested rejection rate.

**5. Scholar markers and a library shelf.** Each marker opens a card listing the person's attested facts and their Tengyur works. Each card links out to readable texts: the Source Library's Nālandā shelf, which went live on 1 Oct 2026 after a working session with Eternity ([GitHub #5494](https://github.com/Embassy-of-the-Free-Mind/sourcelibrary-v2/issues/5494)), AIBS's *Treasury of the Buddhist Sciences* ([AIBS](https://aibs.columbia.edu/about/translation-initiative)), and 84000.

A live LLM character is a stretch goal for the demo, not a requirement. The strongest candidate is a Xuanzang you can question, with a split screen. In-character speech appears on one side. A "scholar's footnote" pane on the other side shows the retrieved passages from the public-domain Beal translations. If it ships, it should run through a server-side proxy with a hard spend cap. If it does not, the MVP still makes its argument.

## Build in Blender and three.js, not Unreal or an AI world generator

The decisive constraint is "a link a professor clicks". That rules out the heavyweight engines:
- **Unreal Engine 5 has no web export.** Its browser route, Pixel Streaming, needs a cloud GPU per concurrent viewer ([Epic docs](https://dev.epicgames.com/documentation/en-us/unreal-engine/pixel-streaming-in-unreal-engine); [Unreal forums](https://forums.unrealengine.com/t/pixel-streaming-scaling-solutions/2173188)).
- **Unity 6 labels WebGPU "experimental and not recommended for production"**, and its web builds support only baked GI ([Unity docs](https://docs.unity3d.com/Manual/WebGPU-limitations.html); [Unity web overview](https://docs.unity3d.com/Manual/webgl-technical-overview.html)).
- **Godot 4 web exports fall back to the WebGL2 Compatibility renderer** and cannot export C# ([Godot forum](https://forum.godotengine.org/t/godot-4-web-export-issues/49346); [Godot docs](https://docs.godotengine.org/fr/4.5/_sources/tutorials/export/exporting_for_web.rst.txt)).

The campus-simulator genre runs on plain three.js for good reason. In 2026, **three.js r186 (8 Sept 2026) added a native Gaussian-splat renderer, and World Labs' open-source Spark library renders splats and ordinary meshes in the same three.js scene, with LoD and streaming in Spark 2.0** ([Radiancefields](https://radiancefields.com/three.js-ships-its-native-gaussian-splat-renderer-and-splat-raycasting-in-r186); [Spark GitHub](https://github.com/sparkjsdev/spark); [World Labs](https://www.worldlabs.ai/blog/spark-2.0)).

### The recommended stack

| Layer | Choice | Why |
|---|---|---|
| Modelling | Blender + Python (bpy) "vihāra generator" | Free. The excavated monasteries share one template, so a script beats hand-modelling. AI-generated Geometry Nodes are reported "brittle" ([MindStudio](https://www.mindstudio.ai/blog/claude-blender-mcp-real-world-performance)). Blender MCP can help write bpy ([blender-mcp](https://github.com/emeryporter/blender-mcp)). |
| Layout | QGIS Georeferencer → GeoJSON footprints | GeoJSON is WGS84 lon/lat ([RFC 7946](https://datatracker.ietf.org/doc/html/rfc7946)). Trace the ASI/UNESCO plan against satellite imagery, then project to local metres. OSM, unlike for Stanford, has no ancient buildings. |
| Asset format | glTF .glb, Meshopt + KTX2 via gltf-transform | One `optimize` command ([npm](https://www.npmjs.com/package/@gltf-transform/cli)). Meshopt decodes faster than Draco and avoids reported iPhone Draco problems ([Babylon forum](https://forum.babylonjs.com/t/about-the-gltf-transform-tool/49116)). |
| Runtime | Vite + React Three Fiber (or plain three.js), WebGL2 baseline | R3F v9 supports WebGPU with WebGL2 fallback ([R3F v9 guide](https://r3f.docs.pmnd.rs/tutorials/v9-migration-guide)). Firefox lacks WebGPU on Linux and Android ([web.dev](https://web.dev/blog/webgpu-supported-major-browsers)). |
| Atmosphere (optional) | World Labs Marble splat or HDRI sky via Spark, labelled "atmospheric" | Marble's PLY export is free and an HQ GLB costs about $2.80 ([World Labs pricing](https://docs.worldlabs.ai/api/pricing)). |
| Props (optional) | Tripo / Meshy / TRELLIS 2 for lamps, pots, manuscript bundles | Free tiers are often non-commercial, which is fine for coursework ([3DAI Studio](https://www.3daistudio.com/3d-generator-ai-comparison-alternatives-guide/ai-3d-generator-pricing-compared)). |
| Hosting | Cloudflare Pages + R2 for large assets + a Worker for the LLM proxy | Pages caps files at 25 MiB ([limits](https://developers.cloudflare.com/pages/platform/limits/)). R2 gives 10 GB free with no egress fees ([R2 pricing](https://developers.cloudflare.com/r2/pricing)). Workers hold secrets via `wrangler secret` ([docs](https://developers.cloudflare.com/workers/configuration/secrets/index.md)). |

Babylon.js 9 and PlayCanvas are credible all-in-one alternatives with mature splat support ([Windows Dev Blog](https://blogs.windows.com/windowsdeveloper/2026/03/26/announcing-babylon-js-9-0); [PlayCanvas](https://blog.playcanvas.com/new-in-supersplat-webgpu-and-streaming-bring-huge-performance-wins)). three.js still wins because it has the largest ecosystem and matches the genre being riffed on. GitHub Pages also works if total assets stay under 1 GB ([GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)), but it has no serverless functions, so the LLM proxy would need a Worker anyway. Avoid Git LFS for deployable assets, because every clone and CI checkout spends its 10 GiB bandwidth allowance ([GitHub LFS billing](https://docs.github.com/en/billing/concepts/product-billing/git-lfs)).

### Generate the world procedurally from the excavated template

Nālandā suits procedural generation unusually well. **Except for 1A and 1B, the monasteries all face west, drain east and have a staircase in the SW corner. Each has a central court ringed by a verandah and cells, with a shrine cell opposite the entrance** ([Wikipedia](https://en.wikipedia.org/wiki/Nalanda_mahavihara)). The site guide's record of the ASI signboards supplies the parameters ([indianvagabond.com](https://indianvagabond.com/2024/01/27/nalanda-mahavihara-archaeological-site/)):
- **Cells per level:** 20 (Monastery 4), 31 (Monastery 11), 32 per court (Monastery 6) and 34 (Monasteries 1 and 9).
- **Storeys:** at least two, with floor levels nearly 4 m apart in Monastery 1.
- **Verandah height:** just over 2 m, from beam holes.
- **Fittings:** wells, ovens and drains.
- **Timber:** wooden lintels, evidenced in Monastery 8.

The bpy generator should therefore take the following as inputs:
- footprint polygon
- cell count per arm
- storey count
- shrine position
- staircase corner
- feature flags for well, ovens and drain
- a certainty level per element

It then emits one GLB per structure. Each mesh node carries `extras.entityId` and `extras.certainty`, so a click in the browser resolves straight to the data.

Exact per-monastery footprints, wall thicknesses and Temple 3's base dimensions were **not** found online. They live in the ASI Annual Reports (1915–37), Ghosh's ASI guidebook, Sankalia's *The University of Nālandā* (1934) and the UNESCO nomination dossier ([WHC 1502 documents](https://whc.unesco.org/en/list/1502/documents/)). Getting those sources, ideally through Columbia's libraries, is the main early research task. A first massing model can still be extruded from traced GeoJSON before the exact numbers are known.

AI world generators belong only in the background. Google's Project Genie produces non-exportable 60-second sessions for $250/month subscribers ([Google](https://blog.google/innovation-and-ai/models-and-research/google-deepmind/project-genie/)), so it is useless as a deliverable. A generated "ancient Indian monastery" will most likely blend Hindu temple, Tibetan and fantasy motifs instead of Gupta–Pala brick. No source has tested generators on South Asian heritage, so that is an informed inference, but it is reason enough to label all such output "atmospheric". A safer pattern is to paint over a render of the accurate blockout and feed that image to Marble for a horizon backdrop.

## One claims file drives the geometry, panels and inhabitants

The core design decision is to keep **a single git-tracked knowledge base where the basic unit is a *claim*, not a building**. A claim records one asserted fact: its certainty, its sources, and any competing alternatives. The Blender generator, the info panels, the evidence-view shader, the tour and the agent schedules all read the same files. That single design makes transparency cheap to maintain. It turns the London Charter's demand for intellectual transparency into a build step. A 2026 Dublin Core paradata framework makes the same argument: blurring evidence-based and inferred elements produces "unwarranted certainty" ([DCMI 2026](https://dcpapers.dublincore.org/article/952627904)).

```jsonc
// content/claims/monastery-1.storeys.json
{
  "id": "monastery-1.storeys",
  "subject": "place:monastery-1",
  "property": "numberOfStoreys",
  "value": 2,
  "certainty": "attested",            // attested | inferred | analogy | conjecture
  "sources": [{ "ref": "source:asi-signboard-m1", "page": null }],
  "alternatives": [{ "value": 3, "certainty": "conjecture", "note": "No evidence above 2 storeys" }],
  "note": "Floor levels of lower/upper monastery differ by ~4 m"
}
```

The rest of the schema:
- **`place`**: id, names, type, Wikidata QID, GeoJSON ref, model path, periods.
- **`person`**: roles, floruit, knowledge horizon, and the places they are tied to.
- **`text`**: title, author, language, Tengyur location, and links to the Source Library, AIBS, 84000 or IIIF.
- **`event`**: dates in EDTF style with certainty.
- **`source`**: CSL-JSON citation, reliability class and **license**.
- **`schedule`**: the daily routine, itself sourced and certainty-tagged.

Validate everything with Zod in CI. Astro content collections offer the same thing with typed cross-references if the knowledge-base pages grow ([Astro docs](https://docs.astro.build/en/guides/content-collections/)). Map the entities loosely to CIDOC-CRM and CRMarchaeo in the README instead of implementing them ([CRMarchaeo v2.1](https://cidoc-crm.org/sites/default/files/CRMarchaeo_v2.1%28site%29.pdf)). Anchor the site to **Wikidata Q216243 ("Nalanda Mahavihara")**, and avoid Q3523248, which is the *modern* Nalanda University in Rajgir ([Wikidata](https://www.wikidata.org/w/index.php?search=Nalanda+Mahavihara&title=Special:Search&ns0=1)). No database is needed until the dataset reaches thousands of entities.

### Pick 650 CE, and say why

The period choice is itself a claim. **The mid-7th century is the best-documented moment, because both Xuanzang (637 and 642) and Yijing (ten of his years in India, 673–695) lived there. But most of the visible ruins are later Pala-period upper phases**: Temple 3 has seven phases and Monastery 1 has nine ([Wikipedia](https://en.wikipedia.org/wiki/Nalanda_mahavihara)). A "c. 650 CE" reconstruction therefore combines 7th-century texts with architecture that is partly later. The methodology page should say so plainly, and a later timeline slider can show the phases.

### Source reliability and licensing at a glance

| Source | What it gives you | Reliability | License / use |
|---|---|---|---|
| ASI excavation reports, Ghosh guidebook, Sankalia 1934 | Plans, dimensions, phases | Highest for physical fabric | Not openly licensed and not online in text form. Trace geometry, do not redistribute scans ([gap noted in research](https://whc.unesco.org/en/list/1502/documents/)) |
| UNESCO WHC 1502 dossier and maps | Boundaries, site plan, Site 3 description | High, though its "Ashokan stupa with Sāriputra's relics" is tradition, not archaeology ([UNESCO doc 152813](https://whc.unesco.org/document/152813)) | © UNESCO / State Party |
| Huili's *Life of Hiuen-Tsiang* (Beal) | Towers, "observatories lost in the mists", gate, enclosure wall; 10,000 students and 1,510 teachers | Eyewitness-derived but rhetorical. Deeg argues Xuanzang "streamlined" the foundation story ([Wisdom Library](https://www.wisdomlib.org/buddhism/journal/hualin-international-journal-of-buddhist-studies/d/doc1673845.html)) | Public domain ([archive.org](https://archive.org/download/LifeOfHsuanTsangHiuenTsiangCompiledByMonkHuiLiOCR/Life%20of%20Hsuan%20Tsang%20%28Hiuen%20Tsiang%29%20Compiled%20By%20Monk%20Hui%20Li%20OCR.pdf)) |
| Yijing, *Record* (Takakusu 1896) | 3,000+ monks, 8 halls, 10 pools, bell-signalled bathing, consensus governance | Best source for routine. Detailed daily schedule not yet extracted | Public domain ([Wikipedia: Yijing](https://en.wikipedia.org/wiki/I-tsing)) |
| Tāranātha (1608) and Tibetan tradition | Three libraries (Ratnasāgara, Ratnodadhi, Ratnarañjaka), nine-storey Ratnodadhi | Late. The library fire legend is called "ahistorical and unverifiable" ([Wikipedia](https://en.wikipedia.org/wiki/Nalanda_mahavihara)) | Show as **legend** only |
| 84000 translations | Readable canonical texts | Scholarly | **CC BY-NC-ND**: link or display unmodified only. Metadata and glossaries are CC BY 4.0 ([84000 terms](https://www.84000.co/documentation/terms-of-use)) |
| Source Library Nālandā shelf | Sanskrit Tengyur-source editions, machine drafts | Machine drafts. A related issue cites **sense reversals on 11–17% of pages vs 3% for humans** ([GitHub #5800](https://github.com/Embassy-of-the-Free-Mind/sourcelibrary-v2/issues/5800)) | Check per item. Three titles were withheld over copyright ([#5494](https://github.com/Embassy-of-the-Free-Mind/sourcelibrary-v2/issues/5494)) |
| SuttaCentral, Wikidata, BDRC ontology | Texts, IDs, person records | Varies | CC0 for original SuttaCentral material, Wikidata and the BDRC ontology ([ReadingFaithfully](https://daily.readingfaithfully.org/copyright/); [BDRC owl-schema](https://github.com/buda-base/owl-schema/blob/master/README.md)) |
| Copernicus GLO-30 DEM | Surrounding terrain (30 m, too coarse for mounds) | Good | Free, with attribution ([OpenTopography](https://opentopography.org/node/3557)) |

The population figures show why ranges are better than single numbers. Huili gives more than 10,000 students, Yijing more than 3,000 monks, and Asher and Scharfe consider 10,000 exaggerated ([Wikipedia](https://en.wikipedia.org/wiki/Nalanda_mahavihara)). My own back-of-envelope from the archaeology: about 11 monasteries × about 30 cells × 2 storeys ≈ 660 cells, which implies roughly 1,500–3,000 residents. Treat that as an inference to show in the paradata, not a sourced figure. The simulation should expose it as a slider with its sources, not hard-code it.

## Schedules for the crowd, LLMs only for named scholars

To populate the world, copy the established hybrid pattern rather than adopting a research framework. **Park et al.'s generative agents (memory stream, reflection, planning) remain the reference design, and AI Town is its MIT-licensed web-native implementation.** AI Town uses a server-authoritative tick loop, a shared world-state database, per-agent memories, and pauses when idle ([arXiv 2304.03442](https://arxiv.org/abs/2304.03442); [AI Town](https://github.com/a16z-infra/AI-town)). Concordia contributes the one other idea worth borrowing: a **Game Master** that adjudicates outcomes so individual agents never write world state directly ([Concordia](https://github.com/google-deepmind/concordia)). Project Sid, OASIS and AgentSociety solve problems of scale (hundreds to millions of agents) that a Nālandā with 10–15 named characters does not have.

The architecture has five layers:

| Layer | What it does | Uses an LLM? |
|---|---|---|
| Schedule | Data-driven timetables per role (bhikṣu, upādhyāya, śrāmaṇera, visiting scholar, lay servant, dvārapaṇḍita): bathing at the bell, chanting, lectures, meals, debate, recitation, driven by a clock plus utility scoring | No |
| Ambient | Crowd animations and short "barks", batch-generated offline, reviewed by a human, stored as JSON | Offline only |
| Named agents | About 5–15 characters with persona cards, memories, nightly batched reflection | Async |
| Interaction | Live dialogue, lecture Q&A and debate, returning a validated schema `{utterance, citations[], gesture, intent}` | Yes, on demand |
| Game Master | Scores gate-exam answers and debate moves, then updates state | Rule engine plus an occasional LLM judge |

Practitioners converge on this split: keep anything that changes state deterministic, use the LLM for dialogue, and fall back to scripted lines on timeout ([abratabia](https://abratabia.com/game-ai-npc/ai-vs-llm-npcs.php)). The Claude API's native citations return `cited_text` with locations, which fits the footnote pane. One trade-off to plan around: citations cannot be combined with structured-output formatting, so either make separate calls or use a tool schema with a server-checked `citations` field. On model routing, the Anthropic pricing reference in the research notes supports a three-tier split. A small, cheap model handles barks and anachronism guards. A mid-tier model handles live named-character dialogue. A top model handles offline authoring of persona cards and lecture scripts, run through the 50%-discounted Batch API. By my own estimate, with persona prompts cached, a grounded named-character turn costs well under a cent. Measure this rather than trusting the estimate, and enforce a per-session token cap in the Worker.

### Pick names whose period and status are secure

**Securely attested 7th-century residents are Śīlabhadra (abbot, said to be the only master of all the collections), Xuanzang and Yijing, plus visiting Korean monks** ([Wikipedia](https://en.wikipedia.org/wiki/Nalanda_mahavihara)). Nāgārjuna, Āryadeva, Asaṅga and Vasubandhu are tied to Nālandā mainly by later Tibetan hagiography. Nāgārjuna in particular predates the c. 427 CE founding. They should therefore appear as **revered past authors**: names on library shelves and in lectures, linked to their Tengyur works, not walking NPCs. Śāntideva, Nāropa and Atiśa belong to later centuries and do not belong in a 650 CE scene.

Each persona card should hold:
- attested facts, each with a source ID
- school and doctrinal commitments
- a knowledge horizon (Xuanzang in 637 knows nothing after his departure)
- a taboo lexicon ("university", events after 1200, Islamic-era references)
- an explicit policy: "if it is not in the sources, say the teachers disagree or that you do not know"

The museum evidence points both ways. **The National Gallery of Denmark's guarded artist bot "could not say anything that was not true" but failed to bring her to life** ([arXiv 2606.15565](https://arxiv.org/pdf/2606.15565)). The Copenhagen Worker's Museum pilot recommends **deliberately exposing the bot's unreliability** to prompt critical reflection ([arXiv 2503.22345](https://arxiv.org/pdf/2503.22345)). For a seminar on technology and religion, the second lesson is the more interesting one. The footnote pane and a visible "reconstruction" label become content to discuss, not an apology.

### Debate as a closed-move state machine

Debate is the signature mechanic, and it fits a state machine well. Tibetan monastic debate has a standing Challenger and a seated Defender. The Challenger argues by syllogism or by consequences drawn from the Defender's own commitments. The Defender's reply set is closed: the respondent must challenge either the reason or the pervasion, and a contradiction draws "Tsa!" ([Asia Society](https://asiasociety.org/tibetan-buddhist-debate); [Oxford THSC](https://thsc.web.ox.ac.uk/event/clap-logic-and-realization-tibetan-tradition-monastic-debate)). The game should track the thesis and the defender's commitments, let an LLM generate challenger moves, restrict the defender to *accept / reason not established / no pervasion / distinguish*, and have the Game Master check for contradiction. The closed reply set guards against the failure noted in LLM debate engines, where simulated debates drift into circular argument or recursive agreement ([arXiv 2603.27404](https://arxiv.org/pdf/2603.27404)).

The historical caveat must be visible. The clapping, collected-topics format is a later **Tibetan** descendant of Indian pramāṇa. Seventh-century Nālandā debate followed Indian vāda and Dignāga-era logic, and no source found confirms its posture or choreography. Label the Tibetan style as such, or build the more defensible Indian assembly format. Also frame debate outcomes as procedural (an unanswered consequence), never as one school being "wrong".

## Four risks to design around from day one

| Risk | Concrete failure | Mitigation |
|---|---|---|
| **Historical accuracy** | Presenting the nine-storey library, 10,000 students or the 80-ft Sarai Mound Buddha as fact. Mixing in Pala phases unannounced | Certainty levels on every claim. Legend shown as legend. Population ranges. Methodology page citing the London Charter and Seville Principles ([Internet Archaeology](https://intarch.ac.uk/journal/issue72/13/full-text.html)) |
| **AI hallucination** | A Xuanzang who quotes a sūtra that does not exist, or a summary of a machine draft that reverses the sense | Retrieval over curated public-domain chunks only. Server-checked citation IDs. A Haiku-class anachronism guard. Scripted fallback. Never treat machine drafts as authoritative, given the 11–17% sense-reversal finding ([GitHub #5800](https://github.com/Embassy-of-the-Free-Mind/sourcelibrary-v2/issues/5800)). RAG reduces hallucination but does not eliminate it ([AI Weekly](https://aiweekly.co/alerts/museums-test-ai-chatbots-weigh-trust-and-hallucination-risk)) |
| **Cultural and religious sensitivity** | Voicing the Buddha. Putting new doctrine in revered teachers' mouths. Gamifying a living tradition. Using the 1200 CE destruction as spectacle | Do not voice the Buddha. Revered past authors are not voiced at all. Debate scored procedurally. Ask Kittay and Tibet House colleagues to review. Cite 84000's published position against "unedited, unsupervised machine translations" ([84000 position paper](https://old-wp.84000.co/wp-content/uploads/84000-Position-Paper-AI-and-the-MT-of-Canonical-Literature-2023.pdf)) |
| **Licensing and affiliation** | Redistributing ASI scans or modified 84000 text. Implying Eternity endorsement | Trace plans, don't ship scans. Link to 84000 instead of embedding it. Use MIT for code and CC BY 4.0 for original content, plus `ATTRIBUTION.md`. Label it "Unofficial student project" as findtheowl.dev does. Do not reuse nalanda.wiki branding without permission |

Two more risks are practical rather than ethical. The first is cost and abuse: an open LLM endpoint on a public link needs a secret key, an origin check, per-IP rate limits and a spend cap, all of which Cloudflare Workers support ([Workers limits](https://developers.cloudflare.com/workers/platform/limits)). The second is device performance. No benchmark exists for heritage scenes on school hardware, so test on the kind of machine Kittay will use. Keep to rough budgets: under ~15 MB initial download, under ~500k visible triangles, and instanced cells, so that each monastery is not hundreds of draw calls.

## A phased roadmap from massing model to living monastery

| Phase | Time | Deliverable | Done when |
|---|---|---|---|
| **0: Skeleton** | 1–2 weeks (fits before term ends) | Repo scaffold (`app/`, `content/`, `data/geo/`, `scripts/`, `worker/`), Zod schema plus CI validation, footprints traced in QGIS, extruded massing blocks in three.js, click a block to see claims and sources, deployed on Cloudflare Pages | Kittay can open a link, walk the passage, and see sourced claims |
| **1: MVP demo** | +3–4 weeks | bpy vihāra generator for all monasteries, hero Temple 3, evidence-view and ruins-vs-650 toggles, 6–8 stop guided tour, curated gate exam, scholar cards linked to Tengyur texts, methodology page, loading screen, assets on R2 | A 10-minute guided session that someone with no background can follow, plus a 1,500-word designer's essay tied to course readings |
| **2: Grounded voices** | +4–6 weeks | Xuanzang (and possibly Śīlabhadra) as LLM characters behind the Worker proxy with a footnote pane, anachronism guard, timeline slider for construction phases, IIIF and text excerpts | Expert review of ~30 transcripts on a factual, temporal and persona rubric ([CEUR-WS](https://ceur-ws.org/Vol-4307/paper16.pdf)) |
| **3: Living monastery** | Semester-scale | Schedule-driven crowd from Yijing's routine, debate courtyard mechanic, curriculum skill tree, optional splat "today" layer, JSON-LD export, small pre/post-quiz study with 20–50 users | Measured learning outcome, not just engagement. Published studies are small and engagement-heavy ([ACM 2025](https://api.crossref.org/works/10.1145%2F3757534)) |

The most valuable non-code step comes early: **ask Kittay whether he will introduce the work to the Eternity team.** If they want an "Experience" layer, the claims dataset and the scholar-to-text links become something they can adopt. If they do not, the project still stands as a seminar artifact. The other early step is library work: get the ASI reports, Ghosh, Sankalia and the UNESCO dossier through Columbia, because the dimensional gaps cannot be closed online.

## Conclusion

The campus-simulator genre was built for fun and novelty. Nālandā turns it toward a harder question: what does a faithful simulation of a vanished religious institution owe to its evidence, and to the living traditions that descend from it? The answer this strategy proposes is architectural, not rhetorical. Put uncertainty and provenance in the data model, then let the 3D, the tour and the AI characters inherit them. That turns a weakness of the material (sparse dimensions, inflated pilgrim numbers, late legends) into the project's most distinctive feature. It also gives Kittay's seminar a concrete case for its abstract questions about virtual worlds and machine voices.

The strategic opening is real but small. Eternity has announced an immersive ambition and has a scholar-heavy advisory bench, yet nothing public stands between that announcement and an empty landing page. A student who ships a credible, honest, linkable prototype, rather than a polished but unsourced fantasy, is offering the project a reusable building block: a claims-and-texts dataset that ties places and people to the corpus being translated. That dataset will outlast any particular rendering engine, and it is the part most worth getting right first.
