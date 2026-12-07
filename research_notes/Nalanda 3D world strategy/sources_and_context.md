# Sources and Context: the X post, nalanda.wiki, David Kittay / TRF, and the Nālandā Project (as of 30 Nov 2026)

## What does the X post literally say and show, and who is Matthew Yu?

### Takeaway
The post is a "campus simulator" roundup. Matthew Yu, a Stanford student who made stanfordsimulator.com (a walkable, stylised 1:1 Stanford campus in the browser), lists copycat simulators built by students at other schools: Berkeley, Yale, Columbia, Vanderbilt and UTD. The post itself has nothing to do with Nālandā. Its relevance is as a format precedent: a browser-walkable 3D recreation of a campus, which a viewer could apply to the ancient Nālandā mahāvihāra.

### Cited Findings
- Post text (a long-form "note tweet"), posted Mon 30 Nov 2026, 17:48 UTC: "Since posting [stanfordsimulator.com], more and more schools have made their own!!" It is followed by a list of links and credits — [api.fxtwitter.com](https://api.fxtwitter.com/matthewyuart/status/2127459644188819528):
  - Berkeley: berkeley-simulator.pages.dev (@rikh1l)
  - Yale: yale-walk-flow.base44.app (@alanwu379)
  - Columbia: findtheowl.dev (@haileyhmt)
  - Vanderbilt: vanderbiltsimulator.com (@sefika_ozturk_)
  - UTD: utdsimulator.vercel.app (@abd4laTX)
- The post has no media of its own. When fetched it had about 6,790 views, 14 replies, 4 reposts, 82 likes, 66 bookmarks and 1 quote — [fxtwitter](https://api.fxtwitter.com/matthewyuart/status/2127459644188819528)
- It quotes a post by Rikhil Tanugula (@rikh1l): "berkeley does it better" with a link to berkeley-simulator.pages.dev. That post carries a 15-second 1920×1080 video and had about 31.7k views and 346 likes. Tanugula's bio reads "eecs @ucberkeley | w27 @ycombinator" — [fxtwitter](https://api.fxtwitter.com/matthewyuart/status/2127459644188819528)
- The reply threads themselves were not retrieved; only the counts are known.
- Matthew Yu's X profile:
  - Bio: "@stanford cs / design / making smth goofy, or cool, or both"
  - Location: SF; about 2.7k followers; joined July 2022
  - Website: matthewyu.dev
  - Source: [fxtwitter](https://api.fxtwitter.com/matthewyuart/status/2127459644188819528)
- matthewyu.dev:
  - Title: "Matthew Yu"; meta description: "tech, art, design, film — Stanford '29"
  - Links to Instagram @matthewyuart, LinkedIn /in/matthew-yu2029 and X
  - Source: [matthewyu.dev](https://matthewyu.dev)
- stanfordsimulator.com:
  - Title "Stanford Simulator"; meta description: "A walkable, 1:1 stylised Stanford campus in your browser. Bike the Oval, climb Hoover Tower, wander the Main Quad."
  - UI shows "Play" and "Customize character", plus a "© OpenStreetMap contributors" attribution
  - Ships a single Vite-style bundle, assets/stanford-*.js (about 237 KB)
  - Source: [stanfordsimulator.com](https://www.stanfordsimulator.com/)
- findtheowl.dev (the Columbia simulator):
  - An "Unofficial student project", described as a browser 3D walking tour of the Morningside campus
  - Controls: WASD to walk, mouse to look, Shift to jog, Space to jump, M for map, Esc for menu
  - Settings for season (autumn/winter), time of day (afternoon/night), detail level and audio; a tagline mentions "600,000 triangles"
  - Source: [findtheowl.dev](https://findtheowl.dev/)

### Inferences
- The Stanford bundle contains the identifier `InstancedMesh` and the string "osm". Together with the OpenStreetMap credit, this points to three.js geometry built from OSM building and road data. This is likely but not confirmed: no three.js REVISION string was found.
- The "genre" is lightweight, stylised, browser-based campus walk simulators, built quickly (one Yale entry is a base44 app) and spread virally among students. A Nālandā version would be a historically reconstructed campus in the same format.
- There is already a Columbia entry (findtheowl.dev). A Columbia-linked Nālandā simulator would therefore stand out by being historical and scholarly rather than another present-day campus.

### Gaps
- Reply contents were not retrieved; x.com was not fetched directly.
- No firm confirmation of the Stanford Simulator's stack (three.js vs. other) or of its source repository.

## What is nalanda.wiki?

### Takeaway
nalanda.wiki is a single-page Squarespace landing site titled "The Great Library of Nālandā – Rediscovering a Lost Renaissance for the Digital Age". It is the public face of the Nālandā Project of the Eternity Foundation, an AI-assisted effort to translate the surviving Nālandā corpus preserved in the Tibetan Tengyur. It holds no data, wiki, 3D or simulation. Its only calls to action are a newsletter signup and social links.

### Cited Findings
- Server header `server: Squarespace`; the source contains SQUARESPACE_CONTEXT and Squarespace rollups; images are served from the squarespace-cdn — [nalanda.wiki](https://www.nalanda.wiki/) (curl inspection)
- Meta description: "The Great Library of Nālandā - Reviving one of history's greatest libraries, the Nālandā Project – backed by the Eternity Foundation." The OG image is "Nalanda Future.png", uploaded around Feb 2025 judging by the Squarespace asset timestamp — [nalanda.wiki](https://www.nalanda.wiki/)
- Body text names the "Eternity Civilization Foundation" as launching the initiative — [nalanda.wiki](https://www.nalanda.wiki/)
- Structure:
  - Hero with a Sign Up button (/signup)
  - History: founded early 5th c. CE; about 10,000 students and faculty; supported by 200 villages; destruction, including the burning of its three libraries
  - Preservation: Tibetan translations of over 4,000 Sanskrit treatises; claims of about 30M original manuscripts, about 2M surviving texts, and about 93.33% of classical Sanskrit texts lost
  - Tengyur: "outer" and "inner" sciences; 491 texts by 17 scholar-adepts (Nāgārjuna, Asaṅga, Vasubandhu, Candrakīrti…)
  - Mission: AI-assisted translation, with insights framed as useful for AI development
  - Newsletter, plus Instagram @nalanda.wiki and a LinkedIn company page
  - Source: [nalanda.wiki](https://www.nalanda.wiki/)
- Subpages: /signup returns 200; /about, /team and /mission return 404; there is a /cart (Squarespace commerce default). No roadmap, credits, contributor call, datasets, 3D, maps or simulation — [nalanda.wiki](https://www.nalanda.wiki/)
- The Eternity Foundation site (eternity.giving), "Wisdom in the Age of AI":
  - A non-sectarian research and educational charity, founded 2025 by Francis Pedraza; 501(c)(3) pending
  - Mission includes building digital versions of historic libraries and "immersive educational experiences"
  - Projects listed: Nālandā (linking to nalanda.wiki), Alexandria and others
  - Source: [eternity.giving](https://www.eternity.giving/)
- Eternity team and advisors:
  - Team: Nico Sarian (Executive Director), Brian Hoffstein (Chief of Staff), Tom Yarnall (Strategic Consultant)
  - Board: Bear Kittay, Piero Tomassoni, Katherine Embiricos, Nicholas Paul
  - Advisors include **David Kittay (Columbia University / Tibet House US)**, Bob Thurman and Peter Diamandis
  - Program partners: Tibet House US, American Institute of Buddhist Studies, Columbia University Center for Buddhist Studies
  - Strategic partners: Supernal AI; Lightning Studios
  - Source: [eternity.giving](https://www.eternity.giving/)
- A LinkedIn post by Nicolas Sarian, surfaced only as a search snippet, calls it "The Great Library of Nālandā AI Restoration & Experience Project". It claims translation partners cut the time to a scholarly first draft "from 18 months to 3 weeks" (a self-reported, unverified claim) — [LinkedIn (via search)](https://www.linkedin.com/in/nicolas-sarian-170868aa/)
- Related open work, the Source Library (sourcelibrary.org, repository Embassy-of-the-Free-Mind/sourcelibrary-v2):
  - A "Nālandā shelf" of Sanskrit Tengyur-source editions went live on 1 Oct 2026 after a working session with Eternity in October
  - Eight of nine books passed the by-eye check; six were published in the collection, while three (Pramāṇavārttika, MMK, Abhidharmakośa) were withheld over copyright notices
  - A full machine-draft English Derge Tengyur (213 volumes) is proposed to Eternity, estimated at $500–1,000
  - Source: [GitHub #5494](https://github.com/Embassy-of-the-Free-Mind/sourcelibrary-v2/issues/5494); [#5497](https://github.com/Embassy-of-the-Free-Mind/sourcelibrary-v2/issues/5497)
- A related issue proposes review of 30 machine-draft pages by Tibetologists via Eternity. It notes that quality figures so far come from AI judges and cites a study finding sense reversals on 11–17% of pages in machine drafts versus 3% for humans — [GitHub #5800 (via search)](https://github.com/Embassy-of-the-Free-Mind/sourcelibrary-v2/issues/5800)

### Inferences
- The "Experience" half of the project name and Eternity's "immersive educational experiences" language suggest an intended but not yet built immersive or 3D component. Nothing public exists yet, which is the gap a 3D Nālandā world could fill.
- The site is a placeholder. It has no structured content: no text list, no map, no scholar bios. A 3D world could link out to real texts (sourcelibrary Nālandā shelf, 84000, AIBS Treasury) per building or scholar.

### Gaps
- No named site operator or contact beyond the social links; no public roadmap.
- The "Eternity Civilization Foundation" (site text) vs. "Eternity Foundation" (meta and eternity.giving) naming discrepancy is unexplained; they are very likely the same entity.
- The LinkedIn post and GitHub #5800 were seen only as search snippets.

## Who is David Kittay, and what is TRF?

### Takeaway
David R. Kittay is an Adjunct Assistant Professor of Religion at Columbia (JD Boston University, PhD Columbia), a translator of Guhyasamāja tantric literature, a Tibet House US board member and an advisor to the Eternity Foundation, the backer of the Nālandā Project. "TRF" almost certainly stands for his Columbia seminar **RELI GU4616 "Technology, Religion, Future"**, offered Fall 2026. This is a strong inference from the exact initials and a current offering; no source uses the abbreviation "TRF" explicitly.

### Cited Findings
- Columbia profile: Adjunct Assistant Professor, Department of Religion; BU JD; CU PhD. Research interests: Buddhist philosophy and tantra, hermeneutic yoga, consciousness studies. Courses include "Technology, Religion, Future", "Interpreting Buddhist Yoga", "Law and Religion" and "Reincarnation, Simulation, Resurrection" — [religion.columbia.edu](https://religion.columbia.edu/content/david-kittay)
- Roles:
  - Board, Tibet House US
  - President, Tibetan Classics Translators Guild of New York
  - Director and Professor of Philosophy, Harlem Clemente Course for the Humanities
  - Former trial and civil rights lawyer, federal bankruptcy trustee and SEC receiver
  - Source: [religion.columbia.edu](https://religion.columbia.edu/content/david-kittay)
- Translations:
  - *The Vajra Rosary Tantra* (Wisdom Publications)
  - With Lozang Jamspal: the explanatory tantras of the Guhyasamāja (the first complete English translations), and Pha Dampa Sangs rgyas's *One Hundred Instructions*
  - *Symphony of Dharma Sūtra* for 84000
  - Source: [religion.columbia.edu](https://religion.columbia.edu/content/david-kittay); [Wisdom](https://wisdomexperience.org/content-author/david-kittay)
- He has appeared in conversation with Robert Thurman (Tibet House US Menla podcast, Ep. 281) — [podknife](https://podknife.com/episodes/a-tibet-house-us-menla-conversation-with-dr-david-kittay-robert-thurman-ep-281)
- He is listed as an advisor to the Eternity Foundation — [eternity.giving](https://www.eternity.giving/). Note the separate board member **Bear Kittay**; any relation between the two is not stated on the site.
- RELI GU4616 "Technology, Religion, Future", Fall 2026, Section 001:
  - Instructor: David R. Kittay; 4 points, in-person seminar; call number 10834; 23 of 25 enrolled
  - Description: how technology and media have affected religion and vice versa, through to religion today and in the future
  - Readings: Eliade, McLuhan, Mumford, Weber, Kurzweil, Lanier, Taylor
  - Topics: ethics in virtual worlds, Burning Man, God and the Rapture in Kurzweil's Singularity, and karma when humans merge with silicon-based entities
  - Source: [Columbia Directory of Classes](https://doc.sis.columbia.edu/subj/RELI/W4616-20263-001/)
- Also offered in Spring 2019–2022 and Fall 2025 — [Science & Society listing](https://scienceandsociety.columbia.edu/courses/gu4616-technology-religion-future-d-kittay)
- A related Kittay course is GU4515 "Reincarnation and Technology" — [Science & Society](https://scienceandsociety.columbia.edu/courses/gu4515-reincarnation-and-technology-d-kittay)

### Inferences
- Kittay's teaching sits exactly at the junction of religion, virtual worlds and simulation ("ethics in virtual worlds", "Reincarnation, Simulation, Resurrection"). A 3D Nālandā simulation submitted as TRF work would fit the seminar's themes and his advisory role in the Eternity Nālandā Project.
- What would likely impress him:
  - Scholarly grounding: Tengyur authors, accurate site layout from ASI excavation plans, Sanskrit/Tibetan names with diacritics, explicit sourcing
  - A link to the actual translation effort (texts tied to places and scholars)
  - A reflective component connecting to course readings (McLuhan on medium, virtual-world ethics, AI and karma)
  - Honesty about reconstruction uncertainty

### Gaps
- No source spells out "TRF". Other expansions are possible (for example an Eternity-internal acronym), but none was found.
- Kittay's specific role in Eternity's AI translation work beyond the "advisor" listing is not documented publicly.

## What does "the Nālandā Project" refer to, and how do these items relate?

### Takeaway
In this context "the Nālandā Project" is the Eternity Foundation's project: "The Great Library of Nālandā", "Reviving… the Nālandā Project – backed by the Eternity Foundation". It is an AI-assisted effort to restore and translate the Nālandā commentarial corpus preserved in the Tibetan Tengyur. It has program partners Tibet House US, AIBS and the Columbia Center for Buddhist Studies, the institutions behind the long-running Treasury of the Buddhist Sciences Tengyur translation series edited by Robert Thurman. Kittay is an advisor. The X post is unrelated to Nālandā but supplies the "walkable campus simulator" format.

### Cited Findings
- nalanda.wiki meta: "the Nālandā Project – backed by the Eternity Foundation" — [nalanda.wiki](https://www.nalanda.wiki/)
- A community directory describes the Nalanda Project as using AI-assisted tools to enhance ongoing translation of the Tengyur — [engagedbuddhists.ai (via search)](https://www.engagedbuddhists.ai/field-framework)
- AIBS's Tengyur Translation Initiative aims to translate the Tengyur (about 4,000 Sanskrit works by more than 700 Indian authors) into English, published as *The Treasury of the Buddhist Sciences* — [AIBS](https://aibs.columbia.edu/about/translation-initiative)
- The series is co-published by AIBS and Wisdom Publications with the Columbia Center for Buddhist Studies and Tibet House US; Robert A.F. Thurman is editor-in-chief — [Wisdom](https://wisdomexperience.org/treasury-buddhist-sciences)
- AIBS affiliated with Columbia in 1988 to create the Center for Buddhist Studies — [AIBS (via search)](https://aibs.columbia.edu/about)
- Eternity's Tom Yarnall (Strategic Consultant) is listed on eternity.giving — [eternity.giving](https://www.eternity.giving/). His AIBS role (Yarnall is known as an AIBS executive editor) was not verified in this session.
- Distinct "Nalanda" entities, not this project:
  - Nalanda University, a modern central university in Rajgir, Bihar — [nalandauniv.edu.in](https://www.nalandauniv.edu.in/about-nalanda/history-and-revival/)
  - Nava Nalanda Mahavihara (1951)
  - Nalanda Monastery in France and the Nalanda Institute in Malaysia
  - Source: search results (see Wikipedia [Nalanda University](https://en.wikipedia.org/wiki/Nalanda_University)); the Nalanda Translation Committee was not researched.

### Inferences
- The chain: Kittay (TRF instructor, Eternity advisor) → Eternity Foundation's Nālandā Project (nalanda.wiki, AI translation of the Tengyur; "Restoration & Experience") → missing "experience" layer → campus-simulator format (X post) as the model. That makes a browser-walkable Nālandā a natural proposal for the "Experience" half.
- A strong deliverable would be:
  - Stylised but archaeologically grounded (excavated vihāras and temples, the libraries Ratnasāgara, Ratnodadhi and Ratnarañjaka)
  - Populated with the 17 Nālandā paṇḍitas, linked to their real Tengyur texts and translations (sourcelibrary Nālandā shelf, AIBS Treasury, 84000)
  - Built in the lightweight three.js / browser genre seen in the X post

### Gaps
- The names of the three libraries are from general knowledge; nalanda.wiki references "three libraries" but they were not verified here.
- No public statement from Eternity or Kittay that they want a 3D or simulation component.
