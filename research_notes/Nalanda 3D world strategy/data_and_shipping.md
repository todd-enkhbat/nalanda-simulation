# Data structures, schemas, and shipping strategy for a web-based Nalanda 3D world + knowledge base + simulation (late 2026)

## 1. 3D asset formats and tooling: which to use when

### Takeaway
Use glTF 2.0 binary (.glb) as the single runtime format for modeled buildings, compressed with Meshopt (geometry) and KTX2/Basis (textures) using gltf-transform or gltfpack. Use Gaussian splats only for captured content: SOG/SPZ in 2026, with glTF `KHR_gaussian_splatting` arriving. 3D Tiles/Cesium is optional and only worth it if the project becomes a globe-scale geospatial viewer. OpenUSD is an authoring/interchange format, not a web runtime.

### Cited Findings
- gltf-transform is a modular Node.js CLI and library. It can "optimize everything all at once" (`optimize`) or build a custom pipeline. It supports meshopt, Draco, and KTX2 (UASTC / ETC1S) commands — [npm @gltf-transform/cli](https://www.npmjs.com/package/@gltf-transform/cli)
- gltfpack (part of meshoptimizer) "can automatically optimize glTF files to reduce the download size and improve loading and rendering speed". `-cc` emits EXT_meshopt_compression and `-tc` converts textures to KTX2 with BasisU supercompression — [meshoptimizer gltf README](https://raw.githubusercontent.com/zeux/meshoptimizer/master/gltf/README.md)
- Community benchmark on DamagedHelmet: 5.03 MB → 3.29 MB with Draco, → 3.4 MB with meshopt. Draco is slightly smaller, while meshopt decodes faster and is safe for animation (third-party, directional only) — [jvinhit blog](https://jvinhit.github.io/blog/threejs-16-gltf-compression-draco-meshopt-ktx2/)
- A Babylon.js forum user reported Draco problems on some iPhones — [Babylon.js forum](https://forum.babylonjs.com/t/about-the-gltf-transform-tool/49116)
- Khronos announced the `KHR_gaussian_splatting` glTF extension as a release candidate on 3 Feb 2026, developed with OGC. It represents splats as point primitives, so viewers without splat support still get a fallback. Early adopters include CesiumJS, Esri ArcGIS, Niantic Scaniverse, and XGRIDS — [CG Channel, Feb 2026](https://www.cgchannel.com/2026/02/3d-gaussian-splats-are-being-added-to-the-gltf-standard/); [OGC](https://www.ogc.org/blog-article/ogc-khronos-and-geospatial-leaders-add-3d-gaussian-splats-to-the-gltf-asset-standard/); [Architosh](https://architosh.com/2026/02/the-khronos-group-announces-gltf-gaussian-splatting-standard/)
- A companion SPZ compression extension exists, but its name and version differ between sources (luma.gl refers to `KHR_gaussian_splatting_compression_spz_2`, and PlayCanvas says a version is still a draft and unsupported) — [luma.gl formats](https://luma.gl/docs/api-reference/splats/formats-and-loaders); [PlayCanvas GLB splat page](https://developer.playcanvas.com/user-manual/gaussian-splatting/formats/glb/)
- PlayCanvas recommends SOG for production web delivery, Streamed SOG for very large scenes, loading SPZ directly when it comes from Scaniverse, and GLB when splats must pass through standard glTF tooling. PLY is the raw training output — [PlayCanvas Splat File Formats](https://developer.playcanvas.com/user-manual/gaussian-splatting/formats/)
- Cesium introduced 3D Gaussian splats with hierarchical LOD in 3D Tiles (Apr 2026) — [Cesium blog](https://cesium.com/blog/2026/04/27/3d-gaussian-splats-lod/)
- Cesium ion Community (free) plan: 5 GB storage, 15 GB/month streaming, personal/non-commercial only. Storage counts uploaded source bytes, and cached tiles do not consume streaming — [Cesium pricing](https://cesium.com/platform/cesium-ion/pricing/); [Cesium forum](https://community.cesium.com/t/understanding-the-basics/11151/4)

### Inferences
- Decision rule:
  - **Hand-modeled or procedural reconstructions** (viharas, temples, Sariputra stupa, Great Stupa phases): Blender → .glb → `gltf-transform optimize --compress meshopt --texture-compress ktx2`, loaded with three.js GLTFLoader + MeshoptDecoder + KTX2Loader.
  - **Photogrammetry or splat capture of today's ruins** (a "then vs now" toggle): SOG (PlayCanvas/SuperSplat tooling) or SPZ. Revisit `KHR_gaussian_splatting` once the extension is ratified and three.js loaders support it.
  - **3D Tiles**: only if streaming a large photogrammetry mesh of the whole 23 ha site. Otherwise a few GLBs with LOD are simpler.
  - **OpenUSD**: skip for the web. At most, use it as a Blender interchange format.
- Prefer Meshopt over Draco for the default pipeline: it decodes faster, avoids the reported iPhone issues, and works with animation. Keep one compression scheme per file.
- Keep source .blend files and uncompressed exports out of the deployed bundle. Only the optimized .glb or splat files ship.

### Gaps
- Final ratification status of `KHR_gaussian_splatting` and the exact name of the SPZ compression extension as of Nov 2026 were not confirmed. Check the Khronos glTF extension registry.
- Not verified: the claim that mixing gltfpack meshopt output with gltf-transform Draco output breaks files.

## 2. Geospatial: footprints, coordinates, aligning plans, terrain

### Takeaway
Store site footprints as GeoJSON (WGS84 lon/lat per RFC 7946). Georeference the ASI excavation plan in QGIS to trace building outlines. Then convert to a local metric East-North-Up frame centered near 25.136 N, 85.443 E for the three.js scene. Copernicus GLO-30 (30 m) is free for terrain, but because the site is nearly flat a simple ground plane plus local mounds is fine for the MVP.

### Cited Findings
- GeoJSON (RFC 7946) uses the WGS84 geographic coordinate reference system, with positions in longitude, latitude order — [RFC 7946](https://datatracker.ietf.org/doc/html/rfc7946)
- UNESCO WHS No. 1502 "Excavated Remains of Nalanda Mahavihara", inscribed 2016 under criteria (iv) and (vi). The property covers 23 ha with 11 viharas and 14 temples. It was excavated 1916–1938 and conserved in situ by the ASI — [UNESCO document](https://whc.unesco.org/document/152813); [UNESCO decisions](https://whc.unesco.org/en/decisions/6798)
- Copernicus DEM GLO-30 is free to the public under the Copernicus licence. OpenTopography serves version 2023_1 via a GUI, an API (free account key), and cloud-optimized GeoTIFFs. It is also available on AWS Open Data and Google Earth Engine. A small set of country tiles is restricted, and India is not named in the sources found — [OpenTopography](https://opentopography.org/node/3557); [AWS registry](https://registry.opendata.aws/copernicus-dem/); [GEE catalog](https://developers.google.com/earth-engine/datasets/catalog/COPERNICUS_DEM_GLO30)

### Inferences
- Workflow:
  1. In QGIS, use the Georeferencer to place a scanned ASI or UNESCO nomination site plan against satellite imagery, with ground control points at stupa or vihara corners visible in imagery.
  2. Digitize polygons into `data/geo/structures.geojson`, with one feature per structure and an `id` matching the knowledge-base entity ID (e.g. `site-3`, `monastery-1`).
  3. At build time, project lon/lat to local meters around an origin (an equirectangular approximation is fine at 23 ha, or use proj4 to UTM zone 45N, EPSG:32645), and extrude or place GLBs there.
- 30 m DEM resolution is too coarse for individual mounds. Use it only for the surrounding landscape and model site mounds by hand.
- Keep the geo origin constant in one config file (`data/geo/origin.json`) so every asset shares the same frame.

### Gaps
- No verified, openly licensed vector plan of Nalanda was found. Copyright status of ASI plan scans must be checked before redistribution in a public repo. Tracing geometry from them is likely acceptable, but this is not verified.
- The exact centroid coordinates were not independently verified here. Use the UNESCO nomination dossier's boundary coordinates.

## 3. Knowledge model: schemas, standards, and storage

### Takeaway
Do not implement CIDOC-CRM directly. Use a small project-specific JSON schema (Zod/JSON Schema) whose entities map loosely onto CIDOC-CRM and CRMarchaeo concepts and carry Wikidata QIDs. Expose an optional JSON-LD `@context` for interoperability. Store everything as JSON/YAML/MDX in git, validated at build time (Astro content collections or a Zod script). No database is needed for the MVP.

### Cited Findings
- Wikidata: Q216243 = "Nalanda Mahavihara" (ancient monastery). Q3523248 is the *modern* Nalanda University in Rajgir, and Q26847152 is Nava Nalanda Mahavihara (a modern deemed university). Avoid confusing these. Q139897192 is Mary L. Stewart's 2018 book *Nālandā Mahāvihāra: A Critical Analysis of the Archaeology...* — [Wikidata search](https://www.wikidata.org/w/index.php?search=Nalanda+Mahavihara&title=Special:Search&ns0=1)
- CRMarchaeo is a CIDOC-CRM extension for excavation processes and stratigraphy (classes such as A1 Excavation Process Unit, A9 Archaeological Excavation, A10 Excavation Interface). The latest listed version, 2.1, extends CRMbase — [CRMarchaeo v2.1](https://cidoc-crm.org/sites/default/files/CRMarchaeo_v2.1%28site%29.pdf); [v1.4.8](https://cidoc-crm.org/frbroo/sites/default/files/CRMarchaeo_v1.4.8.pdf); [RDA metadata catalog](https://rdamsc.bath.ac.uk/msc/m118)
- Astro content collections: defined in `src/content.config.ts` with Zod schemas. `file()` and `glob()` loaders read JSON/YAML/Markdown, and `reference('collection')` creates typed cross-collection links, resolved via `getEntry()`/`getEntries()`. glob IDs are slugified — [Astro Content Collections guide](https://docs.astro.build/en/guides/content-collections/); [API reference](https://docs.astro.build/en/reference/modules/astro-content)
- IIIF Presentation API 3.0 is the standard for image/manuscript manifests. Clover (a React component, also a web component) and Mirador both render 3.0 manifests — [IIIF Presentation 3.0](https://iiif.io/api/presentation/); [IIIF viewer matrix](https://iiif.io/api/cookbook/recipe/matrix); [Clover docs](https://samvera-labs.github.io/clover-iiif/docs/viewer)
- Wikimedia Commons does not natively expose IIIF manifests. That was a 2019 wishlist proposal, and third-party tools (wikipedia-to-iiif) generate them — [Meta wishlist](https://meta.wikimedia.org/wiki/Community_Wishlist_Survey_2019/Multimedia_and_Commons/Support_for_IIIF_Presentation_API_in_WikiCommons)

### Inferences
- **Minimal schema (one folder per collection in `/content`, one file per entity):**
  - `place` (Building/Structure/Area): `id`, `name`, `altNames[]`, `type` (vihara|temple|stupa|gate|tank|library), `wikidata?`, `geo` (GeoJSON feature ref), `model?` (path to .glb + LOD variants), `periods[]` (start/end years with certainty), `summary`, `claims[]`.
  - `person`: `id`, `name`, `wikidata?`, `roles[]` (abbot, pilgrim, scholar), `floruit`, `associatedPlaces[]`.
  - `text`: `id`, `title`, `author?`, `language`, `wikidata?`, `iiifManifest?`, `teiUrl?`.
  - `event`: `id`, `label`, `date` (EDTF-style `start`/`end` plus certainty), `participants[]`, `place`.
  - `source`: `id`, `citation` (CSL-JSON fields), `url`, `type` (primary|excavation report|secondary), `license`.
  - `claim` (the core): `id`, `subject` (ref), `property` (e.g. `height`, `numberOfStoreys`, `function`, `constructionPeriod`), `value`, `certainty` (`attested` | `inferred-from-evidence` | `analogy` | `conjecture`), `sources[]` (refs plus page numbers), `alternatives[]` (competing claims), `note`.
- 3D linkage: every mesh node in the GLB carries `extras.entityId` (glTF `extras` survive Blender export via custom properties), so a click resolves directly to `place/<id>` and its claims.
- CIDOC-CRM mapping, documented but not implemented: place ≈ E18 Physical Thing / E53 Place, event ≈ E5, person ≈ E21, text ≈ E33 Linguistic Object, claim ≈ E13 Attribute Assignment (CRMinf I2 Belief). Saying this in the README signals scholarly awareness without the cost of building it.
- JSON-LD: emit a schema.org `Place`/`LandmarksOrHistoricalBuildings` plus `sameAs` Wikidata block per page for SEO and linked data. It is cheap with Astro.
- TEI: only link to existing TEI editions (e.g. of Xuanzang or Yijing translations). Do not author TEI.
- Git JSON vs database: git JSON wins for a solo, public, review-by-teacher project. It is diffable, PR-reviewable, versioned, and free. Move to SQLite (build-time, e.g. via sql.js for client-side search) only beyond a few thousand entities. Supabase is only needed for user-generated content (comments, saved tours).

### Gaps
- No Wikidata QIDs were verified for individual Nalanda structures (e.g. Site 3 / Sariputra stupa), Xuanzang, or Yijing in this session. They should be looked up during data entry.
- Whether Astro's `reference()` works from JSON-file entries (not just frontmatter) was not confirmed by an explicit example. It is likely supported via the Zod schema.

## 4. Uncertainty, provenance (paradata), and versioning

### Takeaway
Follow the London Charter's "intellectual transparency" principle: every reconstructed element carries a certainty level and links to its sources. Make this visible in the 3D view (an evidence-level colour toggle). Use git history plus a `CHANGELOG` / semantic version tags for versioning the dataset.

### Cited Findings
- The London Charter treats communicating the nature and degree of factual uncertainty in hypothetical reconstructions as primary. Paradata detail varies by project — [Internet Archaeology review](https://intarch.ac.uk/journal/issue32/1/3.2.html); [London Charter intro](https://www.londoncharter.org/introduction.html)
- A 2026 Dublin Core paper proposes a workflow-based paradata framework for 3D virtual reconstruction built on the London Charter, the Seville Principles, Dublin Core, CIDOC-CRM, PROV-O, and FAIR. It uses a five-phase workflow record, a phase-based paradata decision log, and a C1–C4 evidence classification. The authors argue that blurring evidence-based and inferred elements produces "unwarranted certainty" — [DCMI 2026 paper](https://dcpapers.dublincore.org/article/952627904)
- The Seville Principles sit alongside the London Charter and the Nara Document as frameworks for archaeological 3D reconstruction. The literature discusses visualizing uncertainty by assigning each element a level — [Springer 2023 chapter](https://link.springer.com/chapter/10.1007/978-3-031-53946-6_4)

### Inferences
- Implement a 4-level scale mirroring the C1–C4 idea: (1) survives or excavated, (2) inferred from excavated evidence, (3) by analogy with comparable sites (e.g. Paharpur, Vikramashila), (4) conjecture or artistic. Store it on `claim.certainty` and per-mesh `extras.certainty`. Add a shader or material toggle ("Evidence view") that tints meshes by level, which is a strong teacher-demo feature.
- Paradata log: a `content/paradata/<place-id>.md` per structure, recording decisions ("roof form assumed from Pala-period terracotta plaques, see source X").
- Versioning: tag releases (`v0.1-demo`), and include `dataVersion` in the app footer. Git commits are the provenance trail for edits.

### Gaps
- The Seville Principles' exact text on colour coding was not retrieved, and no standard colour palette was confirmed.

## 5. Shipping: hosting, large assets, rendering APIs, performance, secrets, analytics, licensing

### Takeaway
Host the static app on Cloudflare Pages (or GitHub Pages), put large GLB/splat files in Cloudflare R2 (10 GB free storage, zero egress fees) behind a custom domain or CDN, and proxy any LLM calls through a Cloudflare Worker that holds the API key as a secret. Target WebGL2 as baseline with three.js's WebGPURenderer as an optional path. Avoid Git LFS for deploy assets.

### Cited Findings
**Hosting limits (free tiers)**
- GitHub Pages: published sites may be no larger than 1 GB, with a recommended 1 GB source repo and a soft bandwidth limit of 100 GB/month — [GitHub Pages limits](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)
- Git LFS on GitHub Free: 10 GiB storage + 10 GiB bandwidth (current billing docs; older docs said 1 GB). LFS downloads count against the repo owner's bandwidth — [GitHub Git LFS billing](https://docs.github.com/en/billing/concepts/product-billing/git-lfs); [About storage and bandwidth](https://docs.github.com/enterprise-cloud@latest/repositories/working-with-files/managing-large-files/about-storage-and-bandwidth-usage)
- Cloudflare Pages Free: 25 MiB max per file, 20,000 files per site, 500 builds/month, 100 custom domains per project — [Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/)
- Cloudflare R2 free tier: 10 GB-month storage, 1M Class A + 10M Class B operations/month, no egress charges. Overage is $0.015/GB-month — [R2 pricing](https://developers.cloudflare.com/r2/pricing)
- Vercel Hobby: 100 GB Fast Data Transfer, ~1M function invocations, 10 GB Fast Origin Transfer, non-commercial personal use only. Exceeding limits can pause features for up to 30 days — [Vercel limits](https://vercel.com/docs/limits/overview); [Vercel Hobby](https://vercel.com/docs/accounts/plans/hobby)
- Netlify Free (credit-based): 300 credits/month with a hard limit, after which projects pause until the next cycle. Bandwidth costs 20 credits/GB per current docs (≈15 GB), versus 10 credits/GB in the 2025 launch changelog — [Netlify credit plans](https://docs.netlify.com/manage/accounts-and-billing/billing/billing-for-credit-based-plans/credit-based-pricing-plans/); [Netlify changelog](https://www.netlify.com/changelog/netlify-pricing-update-introducing-credit-based-plans/)

**LLM key safety**
- Cloudflare Workers Free: 100,000 requests/day (Error 1027 beyond that), 10 ms CPU per invocation, 64 variables/secrets per Worker. Use `wrangler secret`, never `vars`, for sensitive values, and `.dev.vars` for local dev — [Workers limits](https://developers.cloudflare.com/workers/platform/limits); [Workers secrets](https://developers.cloudflare.com/workers/configuration/secrets/index.md)

**Rendering APIs**
- WebGPU is supported across Chrome, Edge, Firefox, and Safari as of a Nov 2025 web.dev post. Safari 26 brought it to macOS/iOS/iPadOS/visionOS. Firefox has it on Windows (141+) and Apple-silicon macOS (145+), while Linux, Android, and Intel Mac are still in progress — [web.dev](https://web.dev/blog/webgpu-supported-major-browsers)
- three.js WebGPURenderer falls back to a WebGL2 backend when WebGPU is unavailable. Native-only features (e.g. compute) won't work on the fallback path. R3F v9 supports it via `three/webgpu` imports and an async `gl` factory, and three.js still labels WebGPU experimental — [R3F v9 migration guide](https://r3f.docs.pmnd.rs/tutorials/v9-migration-guide); [three.js forum](https://discourse.threejs.org/t/r3f-webgpu-webgl2-fallback-tree-shaking/87188); [Remotion docs](https://www.remotion.dev/docs/three-webgpu-canvas); [three.js manual](https://threejs.org/manual/en/webgpurenderer)

### Inferences
- **Recommended stack:**
  - Cloudflare Pages for the site, connected to the public GitHub repo with auto-deploy and preview URLs per branch.
  - R2 bucket `nalanda-assets` with a public custom domain (avoid the rate-limited `r2.dev` dev URL for the demo) for GLB/SOG files. Set CORS for the site origin and `Cache-Control: public, max-age=31536000, immutable` on content-hashed filenames.
  - A Pages Function or Worker at `/api/ask` for the LLM, with this hardening:
    - the key stored as a secret
    - an origin check
    - per-IP rate limiting (KV or Durable Object, or Cloudflare's rate-limiting rules)
    - a max-tokens cap
    - a system prompt grounded in the `/content` corpus (retrieval over the JSON claims, so answers cite sources)
    - a provider-side spend cap
- GitHub Pages is acceptable if total assets stay under ~1 GB and no serverless function is needed (it has no functions, so the LLM proxy would need a separate Worker anyway).
- Avoid Git LFS for deployable assets: the 10 GiB bandwidth gets consumed by every clone and CI checkout. Keep raw sources (.blend, scans) in LFS or outside the repo, and upload optimized outputs to R2 via a `scripts/upload-assets` step (wrangler r2 or rclone).
- **Mobile budget (rule of thumb, not sourced):**
  - initial download under ~10–15 MB
  - under ~300–500k triangles visible
  - textures 1K–2K KTX2
  - under ~100–200 draw calls (merge or instance repeated cells, pillars, and bricks)
  - DPR capped at 1.5–2
- Use drei `<Detailed>` for LOD, `<Suspense>` + `useProgress` for a branded loading screen, and lazy-load interior or detail GLBs only when the camera approaches (distance trigger) or the user enters a structure. Use `<PerformanceMonitor>` to drop quality on weak devices.
- WebGL2 should remain the guaranteed baseline because Firefox Android/Linux lacks WebGPU. Use WebGPURenderer only if you need TSL or compute, and test the fallback path.
- **Analytics and feedback:** cookieless options include Cloudflare Web Analytics (free) and Vercel Web Analytics. For feedback, a GitHub Issues link or giscus (GitHub Discussions) fits a public repo with no backend. (Pricing not verified this session.)
- **Licensing:** dual-license the repo, with MIT (or Apache-2.0) for `/app` and `/scripts` code and CC BY 4.0 for original `/content` and models. Add a `LICENSES.md` / `ATTRIBUTION.md` listing third-party data: Copernicus DEM ("Contains modified Copernicus data"), Wikidata (CC0), Wikimedia Commons images (per-file licences), and ASI/UNESCO plans (check rights; likely not redistributable as scans). Mark per-asset licences in `source.license`.

### Gaps
- Not verified in this session: R2 public-bucket `r2.dev` rate limits, Cloudflare Web Analytics free terms, giscus.
- Mobile performance budgets are practitioner heuristics. No authoritative 2026 source was retrieved.
- Current WebGPU global usage share (caniuse percentage) was not retrieved.

## 6. Project structure and phased roadmap

### Takeaway
A single repo with a Vite + React Three Fiber app (or Astro with an R3F island if the knowledge base is page-heavy), plus `/content` (validated JSON/MDX), `/data/geo`, and an `/assets-src` → optimized → R2 pipeline. Ship an MVP of 1–2 well-sourced structures with the evidence toggle before expanding.

### Cited Findings
- Astro content collections provide typed, Zod-validated JSON/YAML/MD collections with cross-references, suitable for the knowledge-base half — [Astro docs](https://docs.astro.build/en/guides/content-collections/)
- R3F v9 + three.js support both WebGL2 and WebGPU renderers — [R3F v9 migration guide](https://r3f.docs.pmnd.rs/tutorials/v9-migration-guide)
- Cloudflare Pages (static, 25 MiB/file) + R2 (large assets) + Workers (secrets) cover hosting, assets, and the LLM proxy on free tiers — [Pages limits](https://developers.cloudflare.com/pages/platform/limits/); [R2 pricing](https://developers.cloudflare.com/r2/pricing); [Workers limits](https://developers.cloudflare.com/workers/platform/limits)

### Inferences
- Suggested layout:
```
nalanda-simulation/
  app/                 # Vite + React + R3F (or Astro site with R3F island)
    src/scene/         # Canvas, camera rigs, LOD, evidence-view material
    src/ui/            # info panels, timeline, search, loading screen
    src/sim/           # daily-life simulation (agents, schedule) – data-driven
  content/             # git-tracked knowledge base (CC BY 4.0)
    places/*.json  people/*.json  texts/*.json  events/*.json
    sources/*.json claims/*.json  paradata/*.md  tours/*.mdx
  data/
    geo/origin.json  geo/structures.geojson  terrain/ (small derived heightmap)
    schema/          # Zod or JSON Schema + jsonld context.jsonld
  assets-src/          # .blend, raw scans (gitignored or LFS; not deployed)
  scripts/             # optimize-models (gltf-transform), validate-content,
                       # build-search-index, upload-r2, geojson->local coords
  worker/              # Cloudflare Worker: /api/ask LLM proxy, rate limit
  research_notes/
  LICENSE (MIT)  LICENSE-content (CC BY 4.0)  ATTRIBUTION.md
  .github/workflows/   # validate content + build on PR
```
- Roadmap:
  - **Phase 0 (1–2 wks):**
    - schema plus validation CI
    - georeferenced footprint GeoJSON for the main row of monasteries and temples
    - an extruded-block "massing model" from GeoJSON (no hand modeling yet)
    - click a block to see its claims and sources
  - **Phase 1 (MVP demo for teacher):**
    - one detailed hero structure (e.g. Site 3 stupa or Monastery 1) as an optimized GLB
    - the evidence-level toggle
    - a guided tour (MDX steps driving the camera)
    - a loading screen
    - deployed on Cloudflare Pages + R2
  - **Phase 2:** more structures with LOD, a timeline slider (construction phases by period), Xuanzang/Yijing text excerpts linked via IIIF/TEI where available, and a sourced "Ask Nalanda" LLM via the Worker proxy (answers must cite `source` IDs).
  - **Phase 3:**
    - simulation layer: monk agents following a data-defined daily schedule from Yijing's account, with a certainty label
    - a splat or photogrammetry "today" layer for comparison
    - optional JSON-LD export
- Keep the simulation data-driven (`content/schedules/*.json` with sources) so the simulation also falls under the claim and certainty discipline.

### Gaps
- Whether Astro or plain Vite is better depends on how page-heavy the knowledge base will be. That is a product decision, not a research finding.
- No existing open Nalanda 3D datasets or prior reconstruction projects were surveyed in this scope.
