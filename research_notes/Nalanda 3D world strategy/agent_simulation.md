# Agent Simulation for a Historical Nalanda World (Generative Agents, ABM, Grounding, Debate, Cost)

Research date: 2026-11-30. Scope: architectures, frameworks and design patterns for filling a 3D Nalanda with simulated monks, teachers, students and visiting scholars (for example Xuanzang), including debate and teaching interactions grounded in sources. The notes favour patterns a student or solo developer can ship.

## 1. Generative agents (Smallville) and 2024-2026 frameworks: which are practical for a solo dev?

### Takeaway
The Park et al. pattern (memory stream, reflection, planning) is still the reference design. The newer frameworks mostly specialize it. AI Town is a web-native TypeScript starter kit. Concordia is a Python research library built around a "Game Master". Project Sid is a concurrency and scale demo. OASIS and AgentSociety target social media or city scale, and TinyTroupe targets persona experiments. For a solo web demo, AI Town (or its architecture copied into your own stack) is the closest fit. Concordia's Game Master idea is the most useful single concept to borrow for adjudicating debates and exams.

### Cited Findings
- Generative Agents (Park et al., 2023) extends an LLM to keep "a complete record of the agent's experiences using natural language". The record is synthesized into higher-level reflections and retrieved dynamically to plan behavior. The demo has 25 agents in a Sims-like sandbox. One user-seeded goal (a Valentine's Day party) spread through invitations, and agents arrived together. Ablations show that observation, planning and reflection each contribute to believability. — [arXiv 2304.03442](https://arxiv.org/abs/2304.03442)
- **AI Town (a16z-infra)** is an MIT starter kit inspired by Generative Agents. Convex serves as the game engine, database and vector search, and it "natively supports shared global state, transactions, and a simulation engine". Characters live in `data/characters.ts`. Maps are made in Tiled and converted with `data/convertMap.js`. Ollama (`llama3`, `mxbai-embed-large`) is the default provider. OpenAI, Together.ai, or any OpenAI-compatible URL can be swapped in, but you must wipe data and match `EMBEDDING_DIMENSION` when you do. The simulation pauses after 5 minutes of an idle window. Deployment is `npx convex deploy` plus Vercel, Fly.io or Docker. Setting `NUM_MEMORIES_TO_SEARCH` to 1 reduces prompt size and slowness. — [GitHub a16z-infra/AI-town](https://github.com/a16z-infra/AI-town)
- **Concordia (Google DeepMind)**: an LLM drives the agents, and a Game Master agent "inspired by tabletop role-playing games" simulates the environment. Agents state their actions in natural language, and the GM resolves them. v2.0 (Aug 2025) moved to an Entity-Component pattern, made game masters into entities, made clocks optional, and added serialization and checkpointing. It needs an LLM API and a text embedder for associative memory. It is on PyPI as `gdm-concordia` and is "not an officially supported Google product". — [Cooperative AI Foundation on v2.0](https://www.cooperativeai.com/post/google-deepmind-releases-concordia-library-v2-0); [GitHub](https://github.com/google-deepmind/concordia); [v2 tech report arXiv 2507.08892](https://arxiv.org/pdf/2507.08892) (framed for social science, interactive narrative and AI evaluation); [original arXiv 2312.03664](https://arxiv.org/abs/2312.03664)
- **Project Sid (Altera)** introduces the PIANO architecture, which runs modules concurrently so agents can act in real time. It uses working, short-term and long-term memory. The acronym is expanded inconsistently: "Parallel Input Aggregation via Neural Orchestration" vs "Parallel Information Aggregation". Agent counts: a 30-agent village whose agents specialized into roles, then 500 to 1,000+ agent runs in Minecraft. The 1,000 figure appears mainly in press coverage. — [arXiv 2411.00114](https://arxiv.org/html/2411.00114v1); [GitHub altera-al/project-sid](https://github.com/altera-al/project-sid); [MIT Tech Review](https://www.technologyreview.com/2024/11/27/1107377/a-minecraft-town-of-ai-characters-made-friends-invented-jobs-and-spread-religion/amp/)
- **OASIS (CAMEL-AI)** is a social media simulator (Twitter/Reddit) that scales "up to one million users". It installs with `pip install camel-oasis`. The repo was still active in Dec 2025. — [arXiv 2411.11581](https://arxiv.org/pdf/2411.11581); [GitHub camel-ai/oasis](https://github.com/camel-ai/oasis)
- AgentSociety runs more than 10,000 agents. Larger-scale successors (AgentSociety, OASIS) are surveyed alongside Smallville. — [arXiv 2507.19364 (Taillandier et al., position paper, rev. Feb 2026)](https://arxiv.org/html/2507.19364v2); [Mou et al. survey 2412.03563](https://arxiv.org/html/2412.03563v1)
- **Microsoft TinyTroupe** is a Python toolkit of "TinyPersons" with long, detailed persona specs. It offers population sampling, `InPlaceExperimentRunner` for A/B tests, and `SimulationExperimentEmpiricalValidator` for checking runs against empirical data. It is installed from the repo, not PyPI. Its disclaimer says it is for research and simulation only. — [TinyTroupe README](https://raw.githubusercontent.com/microsoft/TinyTroupe/main/README.md); [arXiv 2507.09788](https://arxiv.org/html/2507.09788v1)
- Validation is "the central challenge" for generative ABMs. A systematic review (Larooij & Törnberg, AI Review, Nov 2025) criticizes weak empirical grounding. A 2025 position paper argues current simulations are too static and calls for "Dynamic Scenario Evolution" and agent-environment co-evolution. — [UvA PDF](https://pure.uva.nl/ws/files/305306574/Validation_is_the_central_challenge_for_generative_social_simulation.pdf); [arXiv 2510.13982](https://arxiv.org/pdf/2510.13982v2)

### Inferences
- **Recommended for a solo, web-based 3D demo:** do not adopt a heavy Python framework as the runtime. Instead:
  - Copy AI Town's architecture into the stack you already use: a server-authoritative tick loop, a shared world-state DB, per-agent memory rows with embeddings, and an "LLM only at conversation time" approach.
  - Swap AI Town's 2D Pixi map for a three.js / R3F / Babylon scene, or keep a Godot or Unity client that talks to the same backend.
- Borrow Concordia's **Game Master** as a server-side "Abbot/Registrar GM". It adjudicates the outcomes of debates, examinations and schedule conflicts, so individual agents never decide the world state directly.
- Project Sid, OASIS and AgentSociety solve scale problems (hundreds to millions of agents) that a Nalanda demo with about 10 to 30 named characters plus a crowd does not have. Cite them as context, not as dependencies.
- TinyTroupe-style detailed persona specs and validation runs are useful offline. For example, generate 50 student personas and check that their dialogue stays within the period.
- From the original paper (not re-verified in this session's fetch, which covered only the abstract): retrieval ranks memories by a weighted sum of recency, importance and relevance. Reflection fires when the summed importance of recent events passes a threshold. These details should be confirmed in the full PDF.

### Gaps
- I did not fetch AgentVerse, CAMEL core or LangGraph documentation in this session. My search for them returned only OASIS, so I have no current sourced claims on them. In general terms, LangGraph is a graph or state-machine orchestration library rather than a world simulator. Treat that as unverified.
- I found no published per-agent-day token or cost figure for Smallville or AI Town in the sources I fetched.

## 2. Classic ABM, behaviour trees and utility AI vs LLM agents: hybrid patterns to control cost

### Takeaway
Practice has converged on a hybrid. Deterministic systems (schedules, FSMs or behaviour trees, utility scoring) handle movement, daily routine and anything that changes game state. The LLM is called only for dialogue, teaching and debate when a player is nearby, and its output is constrained to a validated action schema. A scripted fallback covers outages.

### Cited Findings
- A thesis proposes combining LLM language understanding with FSMs and behaviour trees to resolve "the tradeoff between control and naturalness". — [Aalto thesis](https://aaltodoc.aalto.fi/items/307c8b44-d9bd-4b26-831c-ca69ddc808c6)
- A systematic mapping study of LLM-based NPCs (arXiv 2611.05427) finds that papers mostly compare against ablations (19 of 42). Scripted, behaviour-tree or utility baselines are rarer. It asks how realism is traded against latency, cost and reliability (RQ6). — [arXiv 2611.05427](https://arxiv.org/pdf/2611.05427)
- Practitioner guidance: keep quests, combat and the economy deterministic, and use the LLM for dialogue, hints and lore. Fall back to a traditional dialogue tree if the LLM is unavailable because of network issues, rate limits or timeouts. — [abratabia guide](https://abratabia.com/game-ai-npc/ai-vs-llm-npcs.php); [metavert comparison](https://metavert.io/compare/game-ai-vs-agent-npcs)
- Latency and cost (blog and vendor figures, rough):
  - A rule-based FSM or behaviour tree runs in under 5 ms at negligible cost. A hybrid LLM agent takes about 100 to 800 ms and costs about $0.0005 to $0.01 per session. — [metavert](https://metavert.io/game-ai-vs-agent-npcs)
  - One early-access game targets under 500 ms total latency. It does so through streaming, smaller models for minor NPCs, and caching common responses. — [DEV Community post](https://dev.to/maximilian32541spec/how-we-built-dynamic-npc-dialogue-with-llms-lessons-from-early-access-4bfe)
  - Vendors claim sub-200 ms (Convai, Inworld). This is unverified.
- Cost tactics: cache the persona prefix, send only the top-k memories, use smaller models, and validate a fixed action schema so the LLM cannot change game state directly. — [iagodantasf NPC lesson](https://iagodantasf.github.io/tech-studies/roadmaps/skill-based/ai-agents/lessons/example-use-cases/npc-game-ai)

### Inferences
Proposed Nalanda pattern:

1. **Schedule layer (no LLM).** A data-driven timetable per role (bhikṣu, upādhyāya/teacher, śramaṇera/novice, visiting scholar, lay servant, gatekeeper paṇḍita). The day is cut into blocks: bathing, morning chanting, lecture halls, study, alms or meal, debate courtyard, evening recitation. It is driven by a simple clock plus utility scoring (needs: hunger, study, duty) or a behaviour tree. The timetable content should come from Yijing and Xuanzang (see section 4 and the companion historical notes).
2. **Ambient layer (cheap).** Crowd NPCs play canned animations and barks, pre-generated offline in batch by the LLM and reviewed by a human, then stored as JSON. There are no live calls.
3. **Named-agent layer (on demand).** About 5 to 15 named characters (Śīlabhadra, Xuanzang, a Yogācāra teacher, a Madhyamaka teacher, students). Each has a persona card, a memory stream and nightly reflection. Reflection is batched and asynchronous, so latency does not matter.
4. **Interaction layer (live LLM).** This layer runs only when the player talks to someone, attends a lecture or enters a debate. The LLM returns structured output, for example `{utterance, citations[], gesture, intent, next_move}`. The engine validates the result before applying it.
5. **GM / adjudicator.** A separate call or a rule engine scores debate moves and exam answers and updates world state. It follows the Concordia Game Master idea.

Off-screen agents should advance only through cheap schedule simulation. Spend LLM tokens only near the player. AI Town's idle-pause shows the same economy.

### Gaps
- I found no peer-reviewed benchmark quantifying the cost savings of this hybrid split. The figures above are blog or vendor claims.
- I did not fetch Mesa or NetLogo docs this session. They are mature Python and Logo ABM tools but are not real-time 3D runtimes. This is an unsourced judgment.

## 3. Grounding agents in sources: RAG, persona cards, anachronism, citation, sensitivity

### Takeaway
Retrieval grounding plus explicit temporal and persona constraints is the main defence against hallucination and anachronism, but it reduces errors without eliminating them. Museum experience shows a tension: tightly guarded bots are safe but can feel lifeless. Design for transparency, which means showing sources and framing the character as a reconstruction, rather than claiming perfect fidelity.

### Cited Findings
- A CEUR-WS paper proposes a **Historical Consistency Score** that combines factual, temporal and persona alignment. In a 52-person user study it reports high usability, engagement and perceived educational value. "Medium-sized models offer the best trade-off between generative quality and faithfulness to the sources." — [CEUR-WS Vol-4307 paper16](https://ceur-ws.org/Vol-4307/paper16.pdf) (the PDF text could not be extracted in this session, so details come from the search summary; verify before citing specifics)
- National Gallery of Denmark (Anne Marie Carl-Nielsen bot): guardrails gave the museum confidence that it "could not say anything that was not true". The authors argue the bot still failed to bring the artist to life. — [arXiv 2606.15565 "If These Walls Could Talk"](https://arxiv.org/pdf/2606.15565)
- Worker's Museum, Copenhagen (Wizard-of-Oz pilot, ages 13-15): the authors suggest emphasizing personal narratives and role play over historical facts. They also suggest deliberately exposing the chatbot's unreliability to prompt critical reflection. — [arXiv 2503.22345](https://arxiv.org/pdf/2503.22345)
- Persona chatbots with RAG in K-12 history classes target perspective-taking and critical thinking. — [ERIC ED677818](https://files.eric.ed.gov/fulltext/ED677818.pdf)
- RAG setups reduce hallucination but do not eliminate it (industry reporting). — [AI Weekly](https://aiweekly.co/alerts/museums-test-ai-chatbots-weigh-trust-and-hallucination-risk)
- **84000 (Tibetan canon translations)** publishes TEI files (CC BY-ND), RDF metadata (CC BY) and a translation memory on GitHub. Its terms restrict harvesting the RDF without referencing 84000. A 2023 position paper warns against "the proliferation of unedited, unsupervised machine translations". 84000 has also published a post on "AI: Authority, Transmission, and Ethical Concerns". — [84000 Terms of Use](https://www.84000.co/documentation/terms-of-use); [84000 position paper 2023](https://old-wp.84000.co/wp-content/uploads/84000-Position-Paper-AI-and-the-MT-of-Canonical-Literature-2023.pdf); [84000 and AI post](https://www.84000.co/post/84000-and-ai-authority-transmission-and-ethical-concerns)
- Primary sources: Beal's 1884 translation *Buddhist Records of the Western World* (Xuanzang's Si-yu-ki) and Beal's *Life of Hiuen-Tsiang* (Huili's biography) are public domain and online at archive.org and Wisdom Library. — [archive.org vol II text](https://archive.org/stream/in.ernet.dli.2015.84923/2015.84923.Buddhist-Records-Of-The-Western-World-Vol-Ii_djvu.txt); [Life of Hsuan Tsang (Huili) PDF](https://archive.org/download/LifeOfHsuanTsangHiuenTsiangCompiledByMonkHuiLiOCR/Life%20of%20Hsuan%20Tsang%20%28Hiuen%20Tsiang%29%20Compiled%20By%20Monk%20Hui%20Li%20OCR.pdf); [Wisdom Library](https://www.wisdomlib.org/south-asia/book/buddhist-records-of-the-western-world-xuanzang/d/doc220246.html)
- Source criticism: Max Deeg (2020) argues Xuanzang "streamlined" his account of Nalanda's foundation to fit the Tang imperial view. Wikipedia characterizes the travelogue as a mix of the implausible, hearsay and firsthand account. — [Hualin Intl. J. Buddhist Studies via Wisdom Library](https://www.wisdomlib.org/buddhism/journal/hualin-international-journal-of-buddhist-studies/d/doc1673845.html); [Wikipedia: Xuanzang](https://WWW.wikipedia.org/wiki/Xuanzang)
- The Claude API supports native **citations** on document blocks. Set `citations: {enabled: true}`, and responses return `cited_text` with character or page locations. Citations are incompatible with structured-output `output_config.format`. — Claude API skill reference (Anthropic SDK docs, cached 2026-11-03)

### Inferences
- **Corpus design.** Keep a curated, chunked corpus with metadata per chunk: `source`, `translator`, `date_of_text`, `license`, `reliability` (eyewitness, hearsay, later hagiography, modern scholarship) and `speaker_may_know` (a boolean per persona).
  - Xuanzang's Records and Huili's Life give the eyewitness 7th-century view.
  - Yijing's *Record of the Buddhist Religion* (Takakusu translation, 1896, public domain) is the main source for monastic routine and Vinaya practice.
  - Doctrinal texts the characters would have taught: Yogācāra works such as the Yogācārabhūmi (Xuanzang's motivation for going to India), Madhyamaka works, Abhidharma and pramāṇa (Dignāga). Only some of these are in 84000. Check licensing, and note that 84000 TEI is NoDerivatives.
- **Persona card fields** (cache as the stable system-prompt prefix):
  - name, dates and attested facts, each with a source ID
  - school and doctrinal commitments
  - languages
  - knowledge horizon (for example, "Xuanzang c. 637 CE does not know of events after his departure")
  - speech register
  - taboo list (anachronisms such as zero-as-numeral debates, "university" as a modern term, gunpowder, Islam-era events, the 1193 destruction)
  - uncertainty policy ("if not in sources, say teachers disagree or that you do not know")
- **Two-lane dialogue.** In-character speech goes in one lane. An out-of-character "scholar's footnote" panel shows the retrieved passages and citations. This avoids forcing citations into the speech, which breaks immersion, and keeps the experience transparent, as the museum lessons suggest. Because citations conflict with structured output, use one call with citations for the footnote, or a tool-call schema with a `citations` field that the server checks against the retrieved chunk IDs.
- **Anachronism guard.** Run a cheap post-generation check with a small model plus a regex or keyword list against a taboo lexicon and the persona's knowledge horizon. Regenerate or soften on failure.
- **Religious and cultural sensitivity:**
  - Do not have the model voice the Buddha or put new doctrinal claims in the mouths of revered teachers without source support.
  - Label invented dialogue as "reconstruction".
  - Avoid scoring doctrinal positions as "wrong" in a sectarian way. Frame debate outcomes as procedural (an unanswered consequence), not as the truth of a school.
  - Consult practitioners or scholars for review. 84000's published AI-ethics stance is a useful reference point.

### Gaps
- I could not extract the CEUR paper's text, so its exact metric formula, models and authors are unverified.
- I found no existing "talk to Xuanzang" chatbot project with a published evaluation.
- I did not confirm Yijing translation availability or Takakusu's wording in this session.

## 4. Simulating debate (tarka/vāda, Tibetan debate) and gatekeeper examinations as mechanics

### Takeaway
Debate maps well onto a turn-based state machine: challenger and defender roles, a thesis, consequences drawn from the defender's own commitments, and challenges to the reason or the pervasion. Pair it with an LLM that generates moves and a rule-based or GM judge that tracks commitments and detects contradiction. The Nalanda gate examination by a "dvārapaṇḍita" (gatekeeper scholar) is historically attested and makes a natural entry quest.

### Cited Findings
- Tibetan debate structure: a standing Challenger questions a seated Defender. Arguments are syllogisms (prayoga, sbyor ba) or consequences (prasaṅga, thal 'gyur). The respondent must challenge either the sign (liṅga, rtags, the minor premise) or the pervasion. — [Oxford Tibetan & Himalayan Studies Centre event page](https://thsc.web.ox.ac.uk/event/clap-logic-and-realization-tibetan-tradition-monastic-debate); [Asia Society](https://asiasociety.org/tibetan-buddhist-debate)
- Consequences are "not promises" but logical implications drawn from the Defender's statements. When the Defender contradicts an earlier claim, the Challenger shouts "Tsa!" ("Finished!"). If the contradiction touches the root thesis, the shout is repeated three times. The Challenger's clap punctuates the question, sometimes with a stomp. Sources differ on the clap's symbolism. — [Asia Society](https://asiasociety.org/tibetan-buddhist-debate); [Debate manuals (yig cha), UVA Mandala](https://texts.mandala.library.virginia.edu/book_pubreader/15776)
- The Nalanda gatekeeper is attested: "the keeper of the gate proposes some hard questions" and many withdraw. Seven or eight in ten fail, or only about three in ten are admitted, depending on the paraphrase. — [ThePrint excerpt (Asher)](https://theprint.in/pageturner/excerpt/nalanda-had-a-scholar-at-the-gate-to-screen-students-only-three-out-of-10-were-admitted/2482002); [Beal translation vol II text](https://archive.org/stream/in.ernet.dli.2015.84923/2015.84923.Buddhist-Records-Of-The-Western-World-Vol-Ii_djvu.txt)
- Xuanzang argued for the Mahāyāna position in debates in India, including a reported 18-day assembly at Harṣa's court. — [Britannica / EBSCO via search](https://ebsco.com/research-starters/biography/xuanzang)
- LLM debate engines: a 2026 "Heterogeneous Debate Engine" assigns LLM agents different ethical frameworks (Kant, Mill) for tutoring. It notes that simulated debates degrade into circular arguments or recursive agreement. — [arXiv 2603.27404](https://arxiv.org/pdf/2603.27404)
- Simulated debate partners let learners practise explanations and find gaps in their knowledge. — [arXiv 2511.06078 review](https://arxiv.org/pdf/2511.06078)
- The closest Buddhist AI deployment found is BuddhaBot Plus, an English Q&A chatbot piloted with Bhutan's Central Monastic Body. It answers questions and does not debate. — [AsiaNews](https://www.asianews.it/en/south-asia/bhutan/buddhabot-plus-artificial-intelligence-to-expand-buddhist-knowledge-in-bhutan)

### Inferences
- **Debate mechanic (state machine):**
  - **State:** `{thesis, subject, defender_commitments[], challenger_moves[], turn, defeated_flags}`.
  - **Challenger move (LLM, structured):** `{type: consequence|syllogism, subject, predicate, reason, cites_commitment_id}`.
  - **Defender response (player or LLM):** exactly one of `accept`, `reason_not_established`, `no_pervasion`, `distinguish`. This mirrors the respondent's limited reply set in the Tibetan format.
  - **Judge:** a rule engine checks whether the new commitment contradicts an earlier one (an LLM-as-judge call with the commitment list, or simple propositional tracking for authored topics). On contradiction, play "Tsa!" with the clap animation and score the round.
  - Using these closed answer types counters the "circular or recursive agreement" failure mode.
- **Historical framing caveat.** Formal Tibetan collected-topics (bsdus grwa) debate is a later Tibetan development that drew on Indian pramāṇa. Indian vāda/tarka at 7th-century Nalanda followed Nyāya and Buddhist logic manuals (Dignāga, Dharmakīrti was roughly contemporary). Present Tibetan-style clapping as a "descendant tradition", not as a documented 7th-century Nalanda custom, unless sources confirm it. This needs checking against the history researcher's notes.
- **Gate exam quest.** The player arrives as a visiting monk, and the dvārapaṇḍita asks 3 to 5 questions drawn from a curated bank tied to source passages. The LLM paraphrases and follows up. A rubric (GM call) grades the answers. Failure means "return after further study" (a soft fail with study hints), which also matches the attested roughly 70% rejection rate.
- **Curriculum.** Model it as a skill tree (grammar/śabdavidyā, logic/hetuvidyā, medicine, Abhidharma, Yogācāra, Madhyamaka) unlocked by attending lectures. Lectures are pre-generated, grounded scripts with live Q&A afterwards, and debates serve as level checks.

### Gaps
- I found no LLM system that specifically implements vāda, tarka or Nyāya debate.
- Exact Beal wording for the gatekeeper passage was not verified on-page.
- Whether Nalanda-era debate used a challenger/defender posture like the Tibetan one is unverified.

## 5. Educational and historical simulation precedents and evaluations

### Takeaway
Precedents (museum character bots, history persona chatbots, Bhutan's BuddhaBot) show engagement gains but thin evidence on learning. Studies are small (roughly 30 to 50 participants) and measure engagement more than factual accuracy. Plan a small evaluation of your own.

### Cited Findings
- Historical persona chatbots fostered "deeper inquiry, curiosity, and emotional engagement" but showed limitations (ACM 2025). — [ACM DOI 10.1145/3757534](https://api.crossref.org/works/10.1145%2F3757534)
- CEUR historical-consistency study: N=52, with high usability, engagement and perceived educational value. — [CEUR-WS](https://ceur-ws.org/Vol-4307/paper16.pdf)
- An earlier iConference paper studied conversational interaction with historical figures. — [UMD preprint](https://terpconnect.umd.edu/~xinq/iConf22_Conversation_with_Historical_Figures-preprint.pdf)
- Museum pilots: Copenhagen Worker's Museum and National Gallery of Denmark (see section 3). — [arXiv 2503.22345](https://arxiv.org/pdf/2503.22345); [arXiv 2606.15565](https://arxiv.org/pdf/2606.15565)
- BuddhaBot Plus: a six-month pilot with Bhutanese monastics, to expand if successful. — [AsiaNews](https://www.asianews.it/en/south-asia/bhutan/buddhabot-plus-artificial-intelligence-to-expand-buddhist-knowledge-in-bhutan)
- Survey context: reviews of LLM student simulation and of social simulation. — [arXiv 2511.06078](https://arxiv.org/pdf/2511.06078); [arXiv 2412.03563](https://arxiv.org/html/2412.03563v1)

### Inferences
- **Evaluation plan for the student project:**
  - A pre/post quiz on Nalanda facts.
  - A Historical-Consistency-style rubric (factual, temporal, persona) applied by expert review on a sample of transcripts.
  - An anachronism hit rate from the automatic guard.
  - Engagement metrics (session length, debates attempted).
  - A short perception survey. A sample of 20 to 50 users matches the published pilots.

### Gaps
- I found no randomized or controlled study showing learning gains from LLM historical characters versus conventional materials.

## 6. Cost and latency: Claude models, prompt caching, local models, web demo architecture

### Takeaway
Claude Haiku 5.5 is cheap enough for high-volume NPC chatter and guard checks. Sonnet 5.5 fits named-character dialogue and debate moves. Opus 5.5 fits offline authoring, reflection summaries and judging hard debates. Prompt caching of persona cards and corpus excerpts, plus batch processing for nightly reflection and pre-generated barks, are the main cost levers.

### Cited Findings (Anthropic API reference bundled with Claude Code, pricing cached 2026-11-03; verify against live pricing)
- Model IDs and list prices per million tokens (input / output):

  | Model | ID | Input | Output | Notes |
  |---|---|---|---|---|
  | Claude Opus 5.5 | `claude-opus-5-5` | $4 | $20 | cache reads $0.20 |
  | Claude Sonnet 5.5 | `claude-sonnet-5-5` | $2 | $10 | cache reads $0.10 |
  | Claude Haiku 5.5 | `claude-haiku-5-5` | $0.10 | $0.50 | rate for prompts up to 100K tokens; $0.50 / $2.50 beyond |

  All three have a 1M-token context.
- Prompt caching is prefix-based, rendered in the order tools, then system, then messages. Any byte change invalidates everything after it. A request allows at most 4 breakpoints. The minimum cacheable prefix is model-dependent, from 512 to 4,096 tokens. Check `usage.cache_read_input_tokens` to confirm hits.
- Mid-conversation `role: "system"` messages let you inject operator instructions, such as a world-state update, without invalidating the cached prefix. This is supported on Opus 5.5, Sonnet 5.5 and Haiku 5.5.
- The Message Batches API runs asynchronously at 50% cost.
- Opus 5.5 and Haiku 5.5 default to effort `medium`. Opus 5.5 cannot disable thinking, so use `low` effort for fast chat. Sonnet 5.5 can turn thinking off with `{type: "between_tools"}`. Structured outputs (`output_config.format`) and strict tools give validated JSON actions. Forced `tool_choice` returns a 400 on Opus 5.5 and Sonnet 5.5.
- Fast mode on Opus 5.5 costs $8 / $40 per MTok, with up to 2.5x output speed.
- AI Town's default local stack is Ollama (`llama3`) with `mxbai-embed-large` embeddings, and it supports any OpenAI-compatible endpoint. — [AI Town README](https://github.com/a16z-infra/AI-town)
- Medium-sized models gave the best quality and faithfulness trade-off for historical personas in one study. — [CEUR-WS](https://ceur-ws.org/Vol-4307/paper16.pdf)

### Inferences
- **Model routing:**
  - **Haiku 5.5:** ambient barks (batch), the anachronism and safety guard, memory importance scoring, and quick NPC replies.
  - **Sonnet 5.5:** live dialogue with named characters, debate challenger moves and gate-exam follow-ups.
  - **Opus 5.5:** offline authoring of persona cards and lecture scripts from sources (reviewed by a human), nightly reflections (batch, 50% off), and adjudicating contested debate rounds.
- **Back-of-envelope cost** (illustrative, not measured): suppose a named-character turn sends about 6K cached tokens (persona card plus corpus excerpts) plus about 1.5K fresh tokens, and produces about 250 output tokens on Sonnet 5.5.
  - Cached reads: 6K × $0.10/M ≈ $0.0006.
  - Fresh input: 1.5K × $2/M = $0.003.
  - Output: 250 × $10/M = $0.0025.
  - Total ≈ $0.006 per turn, so about $0.30 for a 50-turn session.
  - The same turn on Haiku 5.5 is about 20x cheaper.
  - The cache-write premium is not included, and the caching docs should be checked for it.
- **Web demo architecture:**
  - **Client:** three.js or R3F (or Godot/Unity WebGL) rendering the scene. Agents' positions and animations stream from the server over WebSocket.
  - **Server:** a Node or Python tick loop running schedules, utility AI and pathing (no LLM), with Postgres plus pgvector (or Convex, as in AI Town) for world state, memories and the source-chunk index.
  - **LLM gateway:** one service that holds the API key, applies caching breakpoints (persona card and retrieved sources first, the volatile player utterance last), enforces per-session token budgets and rate limits, streams tokens to the client, and falls back to scripted lines on timeout.
  - **Offline pipeline:** batch-generate barks, lecture scripts and nightly reflections, then human review.
  - **Keep the API key server-side.** Never call the API from the browser.
- **Local models.** A local 7-8B model via Ollama or llama.cpp suits ambient chatter and lets the demo run offline. Keep grounded dialogue with named teachers on a stronger hosted model, because faithfulness drops with smaller models (the CEUR finding).

### Gaps
- Cache-write pricing multipliers and Haiku 5.5's cache-read price were not in the cached reference I consulted. Check them at the live Anthropic pricing page.
- I have no measured latency figures for Claude 5.5-generation models in this use case. Measure time-to-first-token with streaming in your own deployment.
