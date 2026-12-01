# 3D Worldbuilding Technology for Heritage Reconstruction (Nalanda), late 2026

Research date: 2026-11-30. Scope: tools and approaches for a solo student building a web-delivered, explorable reconstruction of Nalanda Mahavihara. Search budget was limited (~16 calls), so several sub-topics are flagged as gaps. Many 2026 figures come from secondary or vendor-adjacent sources; these are marked.

## Web 3D frameworks and Gaussian splat viewers

### Takeaway
three.js remains the safest base for a solo web project. In 2026 it gained a native Gaussian splat renderer (r186, Sept 2026), and World Labs' open-source Spark library adds LoD and streaming for large splat worlds. Babylon.js 9 and PlayCanvas (with SuperSplat) are strong all-in-one alternatives, each with mature splat support and WebGPU paths. Needle Engine, React Three Fiber/drei, gsplat.js and Luma's web viewer could not be verified for 2026 in this pass.

### Cited Findings
- three.js r186 added a built-in `GaussianSplat` class and shipped on 8 Sept 2026 as npm `three@0.186.0`. — [Radiancefields](https://radiancefields.com/three.js-ships-its-native-gaussian-splat-renderer-and-splat-raycasting-in-r186); [three.js docs](https://threejs.org/docs/pages/GaussianSplat.html)
- The r186 splat renderer supports GPU depth sorting, raycasting, per-mesh frustum culling and spherical harmonics. It has loaders for PLY, SPZ, .splat, .ksplat and glTF `KHR_gaussian_splatting`. — [Radiancefields](https://radiancefields.com/three.js-merges-a-native-gaussian-splat-renderer-for-webgpu-in-r186); [Oflight guide](https://www.oflight.co.jp/en/columns/threejs-r186-native-gaussian-splatting-guide-2026)
- Sources conflict on the backend. Radiancefields says the TSL implementation targets both WebGL and WebGPU. Oflight says it requires WebGPURenderer, with a WebGL2 fallback that sorts in JS. — [Radiancefields](https://radiancefields.com/three.js-merges-a-native-gaussian-splat-renderer-for-webgpu-in-r186); contradicted by [Oflight](https://www.oflight.co.jp/en/columns/threejs-r186-native-gaussian-splatting-guide-2026)
- The native r186 renderer has no LoD and no chunked streaming. Large scans need Spark or GaussianSplats3D. — [Oflight](https://www.oflight.co.jp/en/columns/threejs-r186-native-gaussian-splatting-guide-2026)
- Spark (by World Labs, open source) renders `SplatMesh` objects alongside normal three.js meshes in the standard render call. It is on npm as `@sparkjsdev/spark` and needs three.js r180+. — [Spark GitHub](https://github.com/sparkjsdev/spark); [sparkjs.dev](https://sparkjs.dev/docs/overview/)
- Spark reads PLY (including compressed), SPZ, SPLAT, KSPLAT and SOG. — [Spark GitHub](https://github.com/sparkjsdev/spark)
- Spark 2.0 added LoD and streaming for "huge 3D Gaussian worlds", with a fixed splat-rendering budget. The LoD docs are marked work in progress. — [World Labs blog](https://www.worldlabs.ai/blog/spark-2.0); [Spark LoD docs](https://sparkjs.dev/docs/new-spark-renderer/)
- "Spark Radix" brings WebGPU splat rendering to three.js. — [Radiancefields](https://radiancefields.com/spark-radix-brings-webgpu-splat-rendering-to-threejs)
- Babylon.js 9.0 shipped 26 March 2026. It can create, modify and download splat data, and splats can cast shadows (with transparency shadows enabled). — [Windows Developer Blog](https://blogs.windows.com/windowsdeveloper/2026/03/26/announcing-babylon-js-9-0); [Radiancefields](https://radiancefields.com/babylon.js-v9.0-3dgs-gets-shadows-sogs-and-triangle-splatting-support-announced)
- Babylon.js 9.23.0 added budget-driven, multi-camera splat LoD. — [gamedev.net](https://gamedev.net/news/5369-babylonjs-9230-released/)
- PlayCanvas Engine 2.19 (June 2026) added a compute-based WebGPU splat renderer that falls back to WebGL 2. One report says WebGPU reaches about 85% of users. — [PlayCanvas blog](https://blog.playcanvas.com/new-in-supersplat-webgpu-and-streaming-bring-huge-performance-wins); [CGWorld](https://cgworld.jp/flashnews/01-202606-SuperSplat.html)
- SuperSplat Editor 3.0 (Sept 2026), a free browser splat editor from PlayCanvas, was rebuilt on WebGPU. — [CG Channel](https://www.cgchannel.com/2026/09/playcanvas-releases-supersplat-editor-3-0/)
- A 2026 research system, WebSplatter, targets efficient cross-device splatting in browsers via WebGPU. — [arXiv 2602.03207](https://arxiv.org/html/2602.03207)

### Inferences
- For a student who needs both clean architectural meshes (GLB) and possibly splats, three.js with Spark is the most flexible pairing: one render loop, the largest ecosystem, and direct compatibility with World Labs exports. React Three Fiber plus drei is a common wrapper if the student already knows React, but its 2026 state was not verified here.
- Babylon.js is a reasonable "batteries-included" alternative (built-in inspector, physics, GUI) for someone who doesn't want to assemble a three.js stack.
- SuperSplat is useful as a free cleanup tool for any splat (AI-generated or captured) before web delivery, whichever engine is chosen.
- WebGPU coverage is good but not universal, so a WebGL2 fallback still matters for a teacher's school laptop or iPad.

### Gaps
- Needle Engine (Unity/Blender-to-web exporter): no 2026 results returned; licensing and status unverified.
- React Three Fiber / drei: 2026 version status not checked.
- gsplat.js (Hugging Face) and Luma's web viewer: current maintenance status not verified. They may be superseded by Spark and native three.js splats, but this is unconfirmed.
- No neutral cross-framework performance benchmark for 2026 was found.

## Game engines (Unreal Engine 5, Unity, Godot) for web delivery

### Takeaway
None of the big game engines gives a lightweight, link-and-play web build of high visual quality.
- **Unreal Engine 5** has no web export. Pixel Streaming means paying for cloud GPUs per concurrent viewer.
- **Unity 6** web builds work, but WebGPU is still experimental and realtime GI is unsupported.
- **Godot 4** web export is limited to the WebGL2 Compatibility renderer, and C# projects can't be exported.

For a teacher-facing web deliverable, an engine is justified mainly if the student already knows it.

### Cited Findings
- Epic removed HTML5 support in UE 4.24 and never added it to UE5. Community forks target only UE4. — [Summer Engine (vendor, possibly biased)](https://www.summerengine.com/make-great-games/unreal-engine-html5-export)
- Pixel Streaming is Epic's browser route for UE5 and uses WebRTC. Pixel Streaming 2 is compatible with the existing infrastructure. — [Epic docs](https://dev.epicgames.com/documentation/en-us/unreal-engine/pixel-streaming-in-unreal-engine); [Pixel Streaming 2 overview](https://dev.epicgames.com/documentation/unreal-engine/pixel-streaming-2-overview-in-unreal-engine)
- Pixel Streaming cost scales with concurrent users, because each needs a cloud GPU instance. One forum reply suggests 2–4 app instances per VM at 720p/30fps. An unverified forum figure is about $1/hour per instance. — [Unreal forums: scaling](https://forums.unrealengine.com/t/pixel-streaming-scaling-solutions/2173188); [Unreal forums: cost](https://forums.unrealengine.com/t/pixel-streaming-cost/660659)
- Unity 6.6 docs label WebGPU as "experimental and not recommended for production". Some texture formats are missing on Safari and Firefox. — [Unity WebGPU limitations](https://docs.unity3d.com/Manual/WebGPU-limitations.html)
- Unity Web supports only baked global illumination, not realtime GI. C# runs single-threaded on web. — [Unity web technical overview](https://docs.unity3d.com/Manual/webgl-technical-overview.html)
- Godot 4 web exports use the Compatibility (WebGL2) renderer even if Forward+ is selected. — [Godot forum](https://forum.godotengine.org/t/godot-4-web-export-issues/49346)
- The Godot web docs (4.3 era) say C# projects in Godot 4 cannot be exported to web. They also say Safari has WebGL 2 issues. — [Godot 4.5 docs source](https://docs.godotengine.org/fr/4.5/_sources/tutorials/export/exporting_for_web.rst.txt); [Godot 4.3 docs](https://notabug.org/godotengine/godot-docs/src/4.3/tutorials/export/exporting_for_web.rst)
- Godot 4.3+ supports single-threaded web export, which avoids cross-origin isolation header problems. — [Godot docs source](https://docs.godotengine.org/fr/4.5/_sources/tutorials/export/exporting_for_web.rst.txt)

### Inferences
- **UE5 (Nanite/Lumen)** gives the best visual fidelity for pre-rendered video or a desktop build. Delivered "on the web" it means Pixel Streaming infrastructure and ongoing GPU cost, which suits a school project poorly. A rendered flythrough video plus a lighter web explorer is a pragmatic hybrid.
- **Unity** is viable if the student already knows it. Bake lighting and target WebGL2 for compatibility. Unity licensing changes after 2023 were not re-verified here.
- **Godot** is free (MIT) and light, but web visuals are capped by the Compatibility renderer. Use GDScript, not C#.

### Gaps
- No official 2026 Pixel Streaming pricing; costs depend on the cloud provider.
- The Godot 4.5/4.6 official web limitations page was not fetched directly. Whether Godot has added WebGPU in 2026 is unverified.
- Unity's 2026 license and pricing terms were not checked.

## Procedural generation from footprint plans (Blender Geometry Nodes, Houdini, CityEngine)

### Takeaway
The best route for a solo student is Blender: free, with Geometry Nodes or Python (bpy) extruding the excavated vihara and temple footprints into walls, cells, courtyards and stupas, then exporting GLB. AI agents can now drive Blender via MCP, but node-graph generation is brittle, so scripted bpy is more reliable.

CityEngine's CGA rules fit footprint-to-building work conceptually. However, it is now subscription-only through ArcGIS Professional / Professional Plus, which is likely overkill and costly. Houdini was not researched in depth.

### Cited Findings
- Esri stopped selling perpetual CityEngine licenses in June 2025. CityEngine is now available only through ArcGIS Professional and Professional Plus subscriptions. — [CG Channel 2025](https://www.cgchannel.com/?p=168074); [Esri support notice](https://support.esri.com/en-us/knowledge-base/product-sales-update-arcgis-cityengine-000035055)
- Esri publishes no list price for CityEngine ("contact Esri"). — [Capterra](https://www.capterra.com/p/145353/CityEngine/)
- CityEngine 2026.0 was released in July 2026, aimed at architects and urban planners. — [CG Channel](https://www.cgchannel.com/2026/07/esri-releases-cityengine-2026/); [Esri blog](https://www.esri.com/arcgis-blog/products/city-engine/3d-gis/whats-new-in-arcgis-cityengine-2026-0)
- The open-source Blender MCP server lets AI assistants such as Claude build and modify Blender assets. It includes geometry-nodes templates and a procedural mesh tool for architecture. — [blender-mcp GitHub](https://github.com/emeryporter/blender-mcp)
- A commercial BlenderMCP Pro can add, link and set individual Geometry Nodes. It says the original project's geometry nodes access was read-only. — [Superhive market](https://superhivemarket.com/products/blendermcp-pro?search_id=50346226); [BlenderArtists](https://blenderartists.org/t/blender-mcp-pro-100-tool-mcp-server-for-controlling-blender-from-ai-assistants/1633350)
- Practitioners report that AI-driven Geometry Nodes is "brittle", because the API changes between Blender versions, and that node networks need heavy human correction. — [MindStudio](https://www.mindstudio.ai/blog/claude-blender-mcp-real-world-performance); [Atomic Object](https://spin.atomicobject.com/blender-scripting-with-ai/)
- A 2026 paper proposes a Planner–Actor–Critic agent framework for agent-augmented 3D modeling. — [arXiv 2601.05016](https://arxiv.org/html/2601.05016v1)

### Inferences
- Nalanda's excavated plan is highly regular and modular: rows of quadrangular viharas with cells around a courtyard, plus chaitya/temple sites such as Sariputra's Stupa (Temple 3). That makes it well suited to a parametric "vihara generator": inputs of footprint polygon, cell count, wall thickness, storey count and courtyard well/shrine position. This can be written as a bpy script, possibly AI-assisted, more reliably than as an AI-generated node graph.
- Blender's glTF exporter gives a clean path to three.js. Use Draco/meshopt compression and baked lighting for web performance.
- Houdini (with a free Apprentice tier and paid Indie tier, per general knowledge; terms unverified here) is the most powerful procedural tool. Its learning curve is steep for a weeks-long MVP.

### Gaps
- Houdini 2026 pricing and licensing were not verified.
- No CGA rule packs for South Asian monastic architecture were found. Ready-made Geometry Nodes "monastery" assets were not searched.
- No source was found on georeferenced Nalanda excavation plans (e.g., ASI plans) suitable as procedural input; this is likely covered by another researcher.

## AI world and 3D generation tools (2025–2026)

### Takeaway
AI tools are now practical for **background and context** (terrain, vegetation, generic props, atmospheric "mood" worlds) and for fast prototyping. They are **not** trustworthy for historically accurate architecture, which should be modelled from excavation evidence.

World Labs Marble is the most export-friendly world generator: free PLY/SPZ splat export, GLB mesh export at about $2.80 per HQ export, and commercial rights on the Pro plan. Google's Genie 3 / Project Genie produces interactive but non-exportable, 60-second sessions behind a $250/month subscription, so it is unsuitable as a deliverable.

For objects (statues, pots, manuscripts, lamps), Meshy, Tripo, Rodin, Hunyuan3D and the open-weights TRELLIS 2 all export GLB. Licensing varies: watch for non-commercial free tiers and regional exclusions in Tencent licenses.

### Cited Findings
- World Labs Marble: PLY splat export is free. An HQ GLB mesh export costs 3,500 credits ($2.80). Cached re-exports are free. — [World Labs API pricing](https://docs.worldlabs.ai/api/pricing)
- World Labs API credits cost $1.00 per 1,250 credits, with a $5 minimum. — [World Labs API pricing](https://docs.worldlabs.ai/api/pricing)
- The Marble Free plan can generate but not export. HQ textured mesh export and commercial rights come with Pro. Third-party trackers list Standard at $20, Pro at $35 and Max at $95 per month. Free-tier allowances conflict between sources. — [World Labs export docs](https://docs.worldlabs.ai/guides/export-options/options); [Orb pricing atlas](https://www.withorb.com/pricing-atlas/worldlabs); [Sacra](https://sacra.com/c/world-labs/)
- Marble 1.1 added auto-expanding world generation. — [NYU Shanghai RITS](https://rits.shanghai.nyu.edu/ai/world-labs-releases-marble-1-1-auto-expanding-3d-world-generation)
- A practitioner write-up covers using Marble splats in production. — [Maverick Frame](https://maverickframe.com/blog/world-labs-marble-splats/)
- Google Project Genie (built on Genie 3, Nano Banana Pro and Gemini) opened on 29 Jan 2026 to US Google AI Ultra subscribers only ($250/month). Generations are limited to 60 seconds, and it is framed as a research prototype. — [Google blog](https://blog.google/innovation-and-ai/models-and-research/google-deepmind/project-genie/); [Gizmodo](https://gizmodo.com/googles-project-genie-is-not-for-you-2000716070); [TechCrunch](https://techcrunch.com/2026/01/29/i-built-marshmallow-castles-in-googles-new-ai-world-generator-project-genie)
- Tencent open-sourced HY World 2.0, a multimodal 3D world model, in 2026. — [NYU Shanghai RITS](https://rits.shanghai.nyu.edu/ai/tencent-open-sources-hy-world-2-0-a-multi-modal-3d-world-model/)
- HunyuanWorld 1.0 uses a community license that allows commercial use outside the EU, UK and South Korea below 1M MAU, and it exports GLB/USDZ. — [CGWORLD](https://cgworld.jp/flashnews/01-202508-HunyuanWorld.html); [Hugging Face HunyuanWorld-1](https://huggingface.co/tencent/HunyuanWorld-1)
- The Hunyuan3D 2.0 license excludes the EU, UK and South Korea. Some code copies carry a "non-commercial" header, which conflicts with this. — [Hunyuan3D-2 LICENSE](https://huggingface.co/tencent/Hunyuan3D-2/blob/main/LICENSE)
- Tencent launched a global Hunyuan 3D engine (3.0) for creators. — [Tencent](https://www.tencent.com/en-us/articles/2202235.html); [Notebookcheck](https://www.notebookcheck.net/Tencent-s-new-Hunyuan-3D-3-0-brings-realistic-AI-model-generation-to-developers-and-creators.1116964.0.html)
- TRELLIS 2 (Microsoft) has open weights. Its core is reportedly MIT-licensed, but commercial use may also need an nvdiffrast license (claim from competitor Meshy's page). Self-hosting needs a Linux machine with a roughly 24 GB GPU, and fal.ai offers it as a hosted endpoint. — [Meshy vs TRELLIS 2 (vendor)](https://www.meshy.ai/ja/compare/meshy-vs-trellis-2); [dev.to review](https://dev.to/shisan_hua_b8097e577bfdc5/trellis-2-ai-vs-meshy-vs-rodin-vs-luma-ai-vs-3dfy-which-ai-3d-model-generator-is-best-in-2026-4nb8)
- Meshy's free tier is reportedly 100 credits/month, non-commercial. Tripo's free tier is reportedly 200 credits/month under CC BY 4.0. Rodin offers a watermarked 40-credit trial and is pay-per-generation after that. These figures come from secondary or partly promotional reviews. — [dev.to review](https://dev.to/shisan_hua_b8097e577bfdc5/trellis-2-ai-vs-meshy-vs-rodin-vs-luma-ai-vs-3dfy-which-ai-3d-model-generator-is-best-in-2026-4nb8); [3DAI Studio price comparison (checked 1 Nov 2026)](https://www.3daistudio.com/3d-generator-ai-comparison-alternatives-guide/ai-3d-generator-pricing-compared)
- One 2026 roundup ranks Tripo first overall, then Meshy, Rodin, Hunyuan3D and TRELLIS 2. — [Medium roundup](https://medium.com/ideas-with-wings/best-ai-3d-model-generators-in-2026-tripo-ai-vs-meshy-rodin-kaedim-and-more-7eea7b05eb11)
- The Spark renderer is built by World Labs, so Marble splats load directly into three.js via Spark. — [Spark GitHub](https://github.com/sparkjsdev/spark)

### Inferences
- **Fidelity risk:** AI generators produce plausible but invented geometry, trained largely on modern and Western-dominant imagery. A generated "ancient Indian monastery" will likely mix Hindu temple, Tibetan or generic fantasy motifs instead of Nalanda's Gupta–Pala brick architecture. Any AI output in the scene should be labelled as speculative or atmospheric in the uncertainty scheme.
- **Better use of image-to-world:** feed a carefully made concept image (e.g., a painted-over render of the accurate Blender blockout) into Marble to get an atmospheric splat backdrop or a quick 360° "establishing" view. Keep the navigable, labelled core as hand-built mesh.
- **Splats vs meshes:** splats look photoreal but are hard to edit, collide with or annotate. Meshes are better for clickable hotspots and citations. A hybrid (mesh core plus splat or skybox surroundings) suits this project.
- Genie 3 is useful only for inspiration or video capture, not as a deliverable.

### Gaps
- No official 2026 price sheets were fetched for Meshy, Tripo, Rodin (Hyper3D) or Luma. Luma's 2026 3D/splat offering (Genie/capture) is unverified.
- Hunyuan3D 3.0 / HY World 2.0 license text was not read directly.
- No source tests the historical accuracy of AI generators on South Asian heritage. The risk above is an inference.

## Digital heritage precedents, uncertainty visualization and in-experience citation

### Takeaway
Credible heritage reconstructions follow the **London Charter** (transparency of sources and decisions) and the **Seville Principles** (their archaeology-specific application: scientific transparency, and authenticity as evidence-based accuracy rather than photorealism).

The useful precedents show three patterns:
- **Virtual Angkor** frames reconstructions as plural and "elastic", with uncertainty built in.
- **Assassin's Creed Discovery Tour** adds guided narration and explicitly flags where it deviated from history.
- **Rome Reborn** treats the model as an evolving "journal-like" scholarly object, but faces conflict-of-interest and labour critiques.

For Nalanda, the minimum viable equivalent is: per-building confidence levels shown visually, clickable source panels, and an "evidence vs. conjecture" toggle.

### Cited Findings
- The Seville Principles adopt the London Charter as their theoretical framework and apply it to archaeology. They aim to set measurable quality criteria for virtual archaeology. — [Seville Principles (Indiana Univ.)](https://vwhl.luddy.indiana.edu/sevillePrinciples/index.html); [López-Menchero & Grande, CIPA](https://www.cipaheritagedocumentation.org/wp-content/uploads/2018/12/López-Menchero-Grande-The-principles-of-the-Seville-Charter.pdf)
- London Charter practice favours making the credibility of each element transparent instead of asserting certainty. Researcher decisions make uncertainty intrinsic to digital visualisation. — [Internet Archaeology 72](https://intarch.ac.uk/journal/issue72/13/full-text.html)
- Authenticity should mean evidence-based historical accuracy, not photorealism or level of detail. Cazzaro proposes presenting alternative reconstructions, each tagged with an uncertainty level. — [Cazzaro dissertation, Bologna](https://amsdottorato.unibo.it/id/eprint/10817/1/irene_cazzaro_digital_3d_reconstructions.pdf)
- Foschi, Fallavollita & Apollonio (Heritage, 2024) propose a user-independent method that computes a single average-uncertainty value for a reconstruction, based on uncertainty scales. — [Apollonio et al. 2024](https://cris.unibo.it/retrieve/3dd63964-1196-4ebc-98c1-e20fa5cc13da/2024_ApollonioEtAl_QuantifyingUncertainty.pdf)
- A shared terminology for uncertainty in 3D reconstruction has been proposed (IUAV, 2023). — [IUAV paper](https://air.iuav.it/retrieve/bc4686df-115f-411e-b1ce-1a23001d55d7/23.2023_1%20a%20shared%20terminology.pdf)
- Virtual Angkor (Monash SensiLab) is an online simulation with educational modules, built by historians, archaeologists and virtual-history specialists. It won the AHA's 2018 Roy Rosenzweig Prize. — [Monash SensiLab](https://sensilab.monash.edu/research/virtual-angkor/)
- Virtual Angkor drew on bas-reliefs, Zhou Daguan's eyewitness account, and archaeological mapping by the Greater Angkor Project and EFEO. It treats the visualisation as an "elastic and plural continuum" of uncertainty, and the team cites the Seville Charter for transparency. — [Monash](https://www.monash.edu/it/research/social-good-projects/modelling-a-medieval-cambodian-metropolis); [core.ac.uk paper](https://core.ac.uk/download/334994445.pdf); [Angkor Database: Temple Models and Simulated Context](https://angkordatabase.asia/publications/temple-models-and-simulated-context-in-a-virtual-angkor)
- The Assassin's Creed Discovery Tour is a combat-free guided tour with narration, timelines and text. The Origins tour explicitly pointed out where the game deviated from real history (e.g., mixed-gender classrooms). — [Vice](https://www.vice.com/en/article/assassins-creed-discovery-tour-history-museum-mode); [CinemaBlend](https://www.cinemablend.com/games/1753080/assassins-creed-origins-discovery-tour-will-point-out-what-the-game-got-wrong)
- In one classroom test, 55% of students passed a follow-up quiz after normal class vs. 42% after the Discovery Tour (single source). — [Engadget](https://www.engadget.com/2018-02-13-assassins-creed-origins-discovery-tour.html)
- Ubisoft (April 2026) describes partnering with historians and museums to build "plausible" worlds. — [Ubisoft News](https://news.ubisoft.com/en-us/article/3jsMF7A3sNwJQIZnAR3zkA/games-as-historical-immersion-and-preservation-creating-fun-and-plausible-worlds-for-players)
- Rome Reborn models Rome in the age of Constantine. Frischer describes it as open-ended, like a scholarly journal, and is also CEO of Flyover Zone, the commercial distributor (a potential conflict of interest). A 2019 allegation by Sarah Bond raised labour-exploitation concerns. — [Wikipedia (flagged article)](https://wikipedia.com/wiki/Rome_Reborn); [UPenn Discentes](https://web.sas.upenn.edu/discentes/2023/04/02/virtual-rome-and-rome-reborn-the-latest-developments-in-the-architectural-documentation-of-rome)

### Inferences
- Concrete Nalanda design patterns that follow from these sources:
  - (a) colour or material coding by confidence: excavated remains (solid brick texture), inferred from excavation (lighter or neutral), conjectural upper storeys and decoration (translucent or wireframe);
  - (b) an info panel per structure citing ASI excavation reports, Xuanzang and Yijing's accounts, and Yasovarmapura/Pala inscriptions;
  - (c) a toggle between "ruins today" and "reconstruction c. 7th century";
  - (d) a short methodology page listing the London Charter/Seville principles followed.
- The Discovery Tour quiz result suggests immersion alone doesn't teach. Guided narration and explicit learning prompts matter for the teacher audience.
- Pilgrim accounts (Xuanzang's "multi-storeyed" towers, etc.) are the Nalanda counterpart to Zhou Daguan at Angkor: vivid but not architecturally precise sources. They should be cited and flagged as textual, not physical, evidence.

### Gaps
- CyArk, the Notre-Dame digital twin, Ayutthaya reconstructions and Smarthistory were not researched, because the search budget was exhausted.
- The full Seville Principles text, with its specific uncertainty provisions, was not read.
- No independent scholarly accuracy review of Rome Reborn was found.
- How Virtual Angkor shows citations or uncertainty on screen was not documented in the sources found.

## Recommended solo-dev MVP pipeline (weeks, not months)

### Takeaway
A hybrid web pipeline gives the best ratio of effort to credibility:
1. Procedurally model the evidence-based core in Blender from the excavation plan (bpy scripts, optionally AI-assisted via Blender MCP).
2. Export compressed GLB.
3. Present it in three.js (or R3F), with clickable source and confidence annotations.
4. Optionally surround it with an AI-generated or captured Gaussian-splat or skybox backdrop (World Labs Marble → Spark), clearly labelled as atmospheric.
5. Host it as a static site.

Game engines, CityEngine and Genie are poor fits for this deliverable.

### Cited Findings
- Spark renders splats and meshes together in one three.js scene. Spark 2.0 adds LoD and streaming for large worlds. — [Spark GitHub](https://github.com/sparkjsdev/spark); [World Labs Spark 2.0](https://www.worldlabs.ai/blog/spark-2.0)
- Marble exports PLY/SPZ splats free and HQ GLB for about $2.80 each, with commercial rights on Pro. — [World Labs pricing](https://docs.worldlabs.ai/api/pricing)
- three.js r186 natively loads splats (PLY/SPZ/glTF) but without LoD, which is fine for small backdrops. — [Oflight](https://www.oflight.co.jp/en/columns/threejs-r186-native-gaussian-splatting-guide-2026)
- AI-driven Geometry Nodes is brittle; scripting is more dependable. — [MindStudio](https://www.mindstudio.ai/blog/claude-blender-mcp-real-world-performance)
- UE5 has no web export and Pixel Streaming needs per-user cloud GPUs. Unity's WebGPU is experimental. — [Epic docs](https://dev.epicgames.com/documentation/en-us/unreal-engine/pixel-streaming-in-unreal-engine); [Unity docs](https://docs.unity3d.com/Manual/WebGPU-limitations.html)

### Inferences
- **Suggested 4–6 week plan:**
  - Week 1: gather the plan and sources; define a building schema (JSON: id, footprint, height range, confidence, citations).
  - Week 2: write a Blender bpy vihara/temple generator driven by that JSON; block out the site.
  - Week 3: materials (brick, plaster), baked lighting, GLB export (Draco/meshopt), and a three.js scene with first-person/orbit controls.
  - Week 4: an annotation layer (hotspots reading the same JSON, a confidence toggle, a "today vs. reconstruction" switch).
  - Week 5: optional atmosphere (Marble splat or HDRI sky, AI-generated props via Meshy/Tripo/TRELLIS, all labelled); performance pass.
  - Week 6: teacher-facing guided tour mode, methodology page, deploy to GitHub Pages, Vercel or Netlify (free tiers).
- **Effort, cost and learning curve, roughly:**
  - three.js + Blender: $0 software, moderate learning curve, highest control.
  - Babylon.js / PlayCanvas: $0, similar curve, more built-ins.
  - Unity / Godot: $0 to start, but web-build friction.
  - UE5: highest visuals, worst web delivery.
  - Marble Pro: about $35/month for one month of exports.
  - AI object generators: free tiers usually prohibit commercial use, which is fine for coursework but worth noting.
- The single JSON "source of truth" for buildings, used by both the generator and the annotation UI, is what makes uncertainty and citations cheap to maintain. It applies the London Charter's transparency principle directly.

### Gaps
- No benchmark was found for how many draw calls or triangles a school Chromebook or iPad handles in a three.js heritage scene. The student should test on the teacher's actual device early.
- Specific Nalanda dimensional data (vihara sizes, wall thicknesses, storey evidence) were outside this scope.
