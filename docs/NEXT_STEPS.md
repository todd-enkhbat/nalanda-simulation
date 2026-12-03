# Next steps — work plan for an implementing agent

Written 3 December 2026 at the end of a Claude Code session. Branch: `claude/realism-pass` (last commit `76fd66b`,
local; pushed up to `33c29bb`). Read `AGENTS.md` first; its rules override anything here. Every task below says
**what**, **why**, **where**, **how**, **done when** and **do not**. Do tasks on their own branches
(`codex/<topic>`), one topic per pull request.

---

## 0. Ground rules for every task

1. **Facts live in `content/`**, never in app code. If a task needs a historical number, date or name, add or reuse
   a claim (`content/claims/<subject>.<property>.<source-id>.json`) with an excerpt that has a page locator, and read
   it in code with `resolve(db.claimIndex, subject, property)` (see `apps/world/src/sim/routine.ts`,
   `apps/world/src/generate/structures.ts → lateUseOf()` for the pattern).
2. **Never invent citations, page numbers or quotes.** Open the source, find the page, copy or paraphrase. If you
   cannot reach the source, write `"access": {"status": "to-find"}` and stop; say so in the PR.
3. **Copyright**: public-domain sources (`license.allowed: "full-text"`) may be quoted; copyrighted ones
   (`"citation-and-paraphrase-only"`) are paraphrased only. Check `license` on the source before writing an excerpt.
4. **Certainty**: `attested` (seen / measured / eyewitness), `inferred` (reasoned from evidence), `analogy`
   (from elsewhere), `conjecture` (our guess). `status: "legend"` for tradition without evidence; `"disputed"` needs
   `alternatives`. Never upgrade certainty to make something look better.
5. **New claims are `review.state: "draft"`.** Only a human reviewer moves them to `checked` / `expert-reviewed`.
6. **Before every PR** run, from the repo root:
   ```bash
   npm run validate
   npm test
   npm run build
   ```
   and check the app in a browser (`npm run dev`, http://127.0.0.1:5199) with **no console errors on a fresh load**
   (errors marked "from an earlier page load" are hot-reload leftovers; reload and re-check).
7. **Dev hooks** (development builds only) for scripted checks in the browser console:
   `window.__store` (zustand state: `setYear`, `setHour`, `setFlying`, …), `window.__camera`, `window.__walk.scene`,
   `window.__people` (agents), `window.__live` (positions), `window.__overhangs()` (pieces resting on nothing),
   `window.__floating` (bounding-box support check).
8. **Private, untracked assets** live in `library/private/` (git-ignored). They are not on other machines; each task
   that needs one says how to regenerate it.

---

## P0 — before showing the site to Professor Kittay

### T1. Check the Raverty quotations against the page images
- **Why**: `content/excerpts/raverty-1881-tabakat.01.json` and `.02.json` were copied from the Internet Archive OCR
  of Raverty's 1881 translation and lightly corrected; diacritics and words may differ from print.
- **Where**: the scan `https://archive.org/details/in.ernet.dli.2015.23988` (vol. I), printed pages 551, 552, 553.
- **How**: open each page image in the archive.org reader (search inside for "fortified city of Bihar"); compare word
  by word with the excerpt `text`; fix differences; keep `…` for the cut between pp. 551 and 552; update `addedBy` to
  say "checked against page images".
- **Done when**: both quote excerpts match the printed page exactly (spelling and brackets as printed), and the two
  paraphrase excerpts (`.03`, `.04`) still say only what pp. 552–553 notes say.
- **Do not**: change the claims' wording to something the pages do not say.

### T2. Fix the one floating piece in Monastery 6

**Verified locally on 3 December 2026.** The five inner brick courses now end at the wall of the east sanctum. The final development-browser run of `window.__overhangs()` returned empty arrays for all 17 standing structures (12 monasteries and five temples). This is a geometric contact check. It skips roof, tile, paint and earth as subjects. [Matched view](media/monastery-6-support/comparison.jpg) · [Full before](media/monastery-6-support/before.jpg) · [Full after](media/monastery-6-support/after.jpg) · [Camera](media/monastery-6-support/view.json)

- **Why**: the raycast support check flags one brick piece resting on nothing.
- **How**: run `npm run dev`, open the app, in the console run `window.__overhangs("place:monastery-6")`. It returns
  `[{ i, kind, at: [x, y, z], free }]` in the building's own frame (the flagged piece was at about
  `[27.5, 3.81, 4.6]`, a brick part at the upper-floor level). Find which part this is in
  `apps/world/src/generate/structures.ts` (`monastery(...)`, look at what is placed at that local x and at
  `y ≈ L0 + storey height`). Either give it support (extend the wall/pier below it) or move it onto the face it
  belongs to.
- **Done when**: `window.__overhangs()` returns an empty list for every structure, and the building still looks
  right from the ground and from above.

### T3. Make the foreground grass look real
- **Why**: close to the camera the grass is flat green blades (`apps/world/src/scene/Landscape.tsx`, grass section,
  and `Groundcover.tsx` tufts). It is the weakest visual left.
- **How** (pick one, keep performance): (a) replace the blade geometry with alpha-cut grass cards using a CC0
  texture (Poly Haven or ambientCG "grass" atlases; download with `curl`, credit in `ATTRIBUTION.md`, put in
  `apps/world/public/tex/`), coloured by the existing dry-season tint; or (b) keep blades but curve them (3 segments),
  vary width and colour per blade, and add a darker base / lighter tip gradient in the shader. Keep the existing wind
  shader and the path-avoidance (`pathEdge`) logic.
- **Done when**: a screenshot at eye height (1.6 m) facing open ground at 09:00 in February reads as dry grass, and
  the frame time does not rise by more than ~10% (measure as in T4).

### T4. Measure performance and set sensible defaults
- **Why**: never measured in a visible window. Heavy items: `people.glb` 6.6 MB with 40 detailed people,
  EZ-Tree near trees (~2.2 M leaf triangles at "medium"), 700+ instanced Buddha scans, 4096 shadow map on "high".
- **How**: run the production build (`npm run build && npx vite preview --port 5199` in `apps/world`), open it in a
  visible Chrome window at 1440×900, record with the Performance panel for 10 s at three spots (Monastery 1 court
  09:00, Temple 3 north stair, open orchard west of the tank). Note FPS and GPU time per quality level
  (Light / Balanced / Finest in Settings).
- **Then**: if "Balanced" is under 45 FPS on the presenter's laptop, lower `nearR` in
  `apps/world/src/scene/Vegetation.tsx` (grown-tree radius, currently 150/220/300 m) and the leaf `count` factor in
  `apps/world/src/scene/Trees.tsx → growSpecies(detail)`; consider halving `SLOTS` (40) in `Crowd.tsx`.
- **Done when**: a short table of FPS per spot and quality is added to `docs/STACK.md`, and the default quality gives
  ≥ 45 FPS on the target laptop.

### T5. Put a demo online — needs the user's decision first
- **Why**: the professor needs a link. `docs/ARCHITECTURE.md` §11 lists Cloudflare as the hosting choice to confirm.
- **Ask the user**: (1) Cloudflare Pages, GitHub Pages or Vercel? (2) public or unlisted? Do not create accounts or
  deploy without the user's go-ahead.
- **Then**: build `apps/world` (`npm run build`), deploy `apps/world/dist`. Check that asset paths work under a
  sub-path if GitHub Pages is chosen (`import.meta.env.BASE_URL` is used for most assets; check `fonts/` and `ui/`
  URLs in `apps/world/src/ui.css` and `styles.css`, which are written as absolute `/fonts/...`; make them relative or
  base-aware).

---

## P1 — closer to history and sources (learning outcomes)

### T6. Temple 3 "ruins today" from the Gaussian splat
- **What exists**: a splat of Temple 3 as it stands today, trained from 90 Wikimedia Commons photographs.
  - Private files (not in git): `library/private/splat/temple3/` → `images/` (188 photos), `credits.json`
    (author/licence/URL for each), `colmap/sparse/0` (the 90-image model; `colmap/txt0/images.txt` lists which images
    were used), `out/temple3_15000.ply` (184 MB raw), `out/temple3_web.ply` (50 MB, pruned and turned right way up),
    `out/temple3_web.spz` (14.5 MB, packed).
  - Scripts in git: `tools/splat/fetch_commons.py`, `tools/splat/prune_ply.py`, `tools/splat/ply_to_spz.py`,
    `tools/splat/inspect_ply.py`.
  - The app already loads a registered survey splat: `apps/world/src/scene/RuinsCapture.tsx` reads
    `apps/world/public/splats/ruins-today.json` (currently `null`) with
    `{ surveyYear, source, license, url, position?: [x,y,z], rotationY?, scale? }` and shows it only when the year
    equals `surveyYear` and mode is Reconstruction.
- **To regenerate on another machine**: `python3 tools/splat/fetch_commons.py "Stupa of Sariputta"
  library/private/splat/temple3`; COLMAP (`colmap feature_extractor` / `exhaustive_matcher` / `mapper`, CPU options);
  train with Brush v0.3.0 (`brush_app <dataset> --total-steps 15000 --max-resolution 1280 --sh-degree 2`, dataset =
  folder with `images/` and `sparse/0/`); then `prune_ply.py <in> <out> 2.7 -1 7 14 0.04` and `ply_to_spz.py`.
- **Steps**:
  1. **Level it.** COLMAP has no gravity. Fit the ground plane (RANSAC on splat centres below the median height, or
     the mean of the cameras' up vectors from `images.txt`), rotate so the plane is horizontal. Write
     `tools/splat/level_ply.py`.
  2. **Scale and place it.** In the splat and in the model, pick at least three matching points (the foot of the
     north stair's centre line, two corner-tower centres). Model points: Temple 3 in
     `apps/world/src/generate/structures.ts` (temple3 builder; stair and corner towers) plus the structure's `x, z,
     rot` from `data/layout/site-local.json`. Solve a similarity transform (Umeyama) restricted to rotation about Y,
     uniform scale and translation. Write `tools/splat/align.py` that prints `position`, `rotationY`, `scale`.
  3. **Licence and credits.** Only the 90 registered images count. From `colmap/txt0/images.txt` take their file
     names, look them up in `credits.json`, and write `apps/world/public/splats/temple3-today.credits.json` (title,
     author, licence, Commons page URL). The inputs are CC BY and CC BY-SA (2.0–4.0) and one public-domain image, so
     the splat is a derivative licensed **CC BY-SA 4.0**; confirm that BY-SA 2.0/2.5/3.0 permit relicensing under 4.0
     (they allow "a later version" with the same elements) and say so in `ATTRIBUTION.md` under "Survey capture".
  4. **Where the file lives.** `AGENTS.md` says no large generated binaries in git. Ask the user: Git LFS, a GitHub
     release asset, or the hosting bucket. Point `url` in `ruins-today.json` at it.
  5. **Manifest.** Write `ruins-today.json`: `surveyYear` = the median year of the photographs (from Commons upload
     dates), `source` = "Wikimedia Commons photographs (90), Gaussian splat by this project", `license` = "CC BY-SA
     4.0", plus the aligned transform.
- **Done when**: setting the year to the survey year shows the real ruin in place, overlapping the model's ruin
  outline within about 1 m; credits are reachable from the app (a link in the Temple 3 card or Research).
- **Do not**: use Google 3D Tiles or any imagery whose terms forbid this use; ship the 184 MB raw file.

### T7. "Then and now" comparison at Temple 3
- **What**: a control in the Temple 3 card (`apps/world/src/ui/Card.tsx`) or Research: a slider or toggle that fades
  between the reconstruction (650 CE) and the splat (survey year) from the same viewpoint, with one line saying
  what is measured, what is reconstructed and what is today's state.
- **Depends on**: T6.
- **Done when**: a student standing at the north stair can toggle and see exactly which parts survive.

### T8. Compare translations of the Nālandā passage (Beal and Watters)
- **Why**: students should see that a "source" reaches them through a translator.
- **Sources**: Beal 1884 is in the repo (`content/sources/beal-1884-siyuki-vol2.json`, bk. IX pp. 167–176). Add
  Thomas Watters, *On Yuan Chwang's Travels in India, 629–645 A.D.*, vol. II (London: Royal Asiatic Society, 1905),
  public domain — find it on archive.org, **locate the Nālandā section and its exact pages yourself**.
- **Steps**: add `content/sources/watters-1905-yuan-chwang-vol2.json`; add excerpts for 3–4 matching passages (the
  name's origin, the founding kings, the height of the buildings, the number of monks) from both translations with
  exact pages; add a Research section `TranslationCompare.tsx` showing them side by side with a note on what differs.
- **Done when**: four passages, both translations, exact pages, validate passes.

### T9. Monastery 1's nine levels as phases
- **Why**: the model shows one form per building; the excavators found nine superimposed levels in Monastery 1
  (`content/claims/monastery-1.dating.asi-ar-1922-23.json`, `…burn-layer-devapala…`, `…dating-devapala…`). Showing
  rebuilding is the strongest archaeological lesson.
- **Steps**: use the schema `Phase` (`packages/schema/src/index.ts`); `tools/validate-content.ts` already reads a
  `content/phases/` folder (`DIR_TO_KIND` maps `phases → phase`), so create it. Collect from the ASI reports already in `content/sources/`
  (1921–22 to 1927–28) every level height and date for Monastery 1; make one claim per level with its page. In the
  app, a Monastery 1 card section "Nine levels" with a cut-away (like `TempleSection.tsx` for Temple 3) that raises
  and lowers the floor level by phase.
- **Done when**: each level shown has a claim with a page; levels without evidence are not drawn.

### T10. What was studied: texts as entities
- **Why**: the curriculum is the heart of Nālandā for a course on Buddhist thought; there is no `content/texts/`.
- **Sources**: Yijing tr. Takakusu 1896 (in repo: `takakusu-1896-yijing`) — find the chapters on study (grammar,
  logic, Abhidharma, Vinaya) and their pages; Xuanzang's study under Śīlabhadra in Huili's Life (`beal-1911-life`,
  in repo); editions already cited: GRETIL, DSBC, 84000 (`content/sources/`).
- **Steps**: check the `Text` schema; add `content/texts/*.json` for each text a source of the 7th century says was
  studied at Nālandā (only those); link each to a readable edition (`url`) and to the claim that it was studied.
  Show them in the Student's journal at the lesson stop.
- **Do not**: add texts that only later tradition associates with Nālandā without `status: "legend"`.

### T11. Later teachers and the road to Tibet — with honest certainty
- **Why**: likely close to Professor Kittay's interests; currently 8 people, all 7th century.
- **Candidates**: Śāntarakṣita, Kamalaśīla, Dharmakīrti, Nāropa, Atiśa, Śāntideva. For each, find what a source
  says about Nālandā specifically. Many links are later tradition (e.g. the "Seventeen Paṇḍitas of Nālandā", a 20th-
  century Tibetan grouping) — mark those `legend`.
- **Done when**: each person has a `content/people/*.json` and at least one claim about their Nālandā connection with
  a page, and the UI labels legend links as such.

### T12. Learning objectives, assignments and a field notebook — needs the user
- **Ask the user** for Professor Kittay's 3–4 learning objectives (or draft them and ask for approval). Example:
  "explain how we know what monastic life was like", "weigh competing accounts of the decline".
- **Then**: a Field notebook: as the student opens claims and answers the inquiry questions, record them; at the end
  export a one-page PDF/Markdown with the student's short argument and the claims cited (author, page). Existing
  pieces: `apps/world/src/ui/TeacherQuestions.tsx`, `StudentDay.tsx` journal, `DeclineInquiry.tsx` questions.

### T13. Expert review in the app
- **What**: on every claim in the cards, a "Suggest a correction" action that opens a prefilled GitHub issue
  (`https://github.com/todd-enkhbat/nalanda-simulation/issues/new?title=…&body=…` with the claim id, value, excerpt
  and page). No backend, no accounts.
- **Done when**: clicking opens a correct prefilled issue; the claim's `review.state` is shown on the card.

### T14. Extend the decline inquiry (follow-ups)
- `apps/world/src/ui/DeclineInquiry.tsx` and the claims `content/claims/nalanda-site.*.{raverty-1881-tabakat,
  roerich-1959-dharmasvamin, chimpa-1970-taranatha}.json`, event `content/events/turkic-raids-in-magadha.json`
  (`sensitive: true` — keep the wording sober, no imagery of violence).
- Add: (a) a translation of the Mahīpāla inscription from its first publication (Sastri p. 107 n. cites
  *J. A. S. B.* (N.S.) vol. IV, p. 106 and plate VI — find it, add as source and excerpt); (b) a scholarly secondary
  view on the identification of "Bihar" with Odantapurī (find a peer-reviewed or standard work; give the page); (c) a
  timeline strip (SVG) placing each claim's `valid` window from 800 to 1450.

---

## P2 — landscape data from OpenStreetMap

### T15. Real pond outlines instead of rectangles
- **What exists**: `data/geo/osm-nalanda-water.geojson` (37 water polygons, ODbL, retrieved 2 Dec 2026). The app's
  ponds are rectangles: `PONDS` in `apps/world/src/scene/terrain.ts` (`{ x, z, w, d, certainty, note }`), used through
  `pondAt`, `pondDist` and direct `w/d` reads in 8 files (`grep -rn "PONDS\|pondAt\|pondDist" apps/world/src`).
- **Steps**:
  1. Convert OSM lon/lat to local metres exactly as `apps/world/src/content.ts → toLocal()` does
     (`kx = 111320·cos(lat0)`, `x = (lon − lon0)·kx`, `z = −(lat − lat0)·111320`, origin from
     `data/layout/site-local.json`).
  2. Add `outline?: [number, number][]` to `Pond`; keep `x, z, w, d` as the bounding box so existing code keeps
     working; make `pondDist` return a signed distance to the polygon when `outline` exists.
  3. Match each rectangle to the OSM polygon it stands for (nearest centroid); keep the ASI-attested pond west of
     Temple 3 (`PONDS[0]`) as its own entry if no OSM polygon matches.
  4. Update the terrain carving (`terrain()` / ground mesh in `Landscape.tsx`), ghats/steps, palmyra rings
     (`Vegetation.tsx → scatter`, which uses `±w/2`), bathing routes (`sim/shore.ts`) to follow the outline.
- **Done when**: from the air the tanks match the OSM shapes; bathers still walk to the water's edge
  (`npm test` covers `bathingRoute`); certainty stays `conjecture` for modern tanks.

### T16. Villages on today's village outlines
- **What exists**: `data/geo/osm-nalanda-villages.geojson` (21 residential polygons). `VILLAGES` in
  `apps/world/src/scene/terrain.ts` are centre points with a size; `apps/world/src/scene/Villages.tsx` scatters
  houses round them.
- **Steps**: place houses inside the matching polygon (scaled down: the medieval village is not today's town; use
  e.g. 40% of the area round the oldest core, documented as conjecture); do not carry modern roads into the past.
- **Done when**: Baragaon and Kapatia sit on their real footprints; `PersonCard` villager homes still resolve.

### T17. Re-trace the ruin footprints
- **Why**: building positions come from OSM ways whose `source` is a Wikipedia layout drawing
  (`data/geo/osm-nalanda-ruins.geojson`), not a survey.
- **Steps**: start from the georeferenced ASI plan already in the repo (`data/geo/plates/ar-1922-23_p336.jgw`, a
  world file for the site plan on p. 336 of the 1922–23 report; the image itself must be found or re-scanned), and the
  plate in `apps/world/public/plates/`; check them against imagery whose licence allows tracing (in OSM's iD editor, Esri World Imagery
  and Bing are permitted for OSM edits). Preferred route: improve the OSM ways themselves in iD (ODbL, attribution
  kept), then re-download with Overpass into `data/geo/osm-nalanda-ruins.geojson` and re-run the layout fit.
  Record the residual offset per building in `data/layout/site-local.json → identification.reasoning`.
- **Do not**: trace from Google Maps / Google Earth (their terms forbid it).

---

## P3 — visual polish (after P0–P1)

- **T18. Robes as cloth**: the lower robe has procedural folds (`tools/blender/build_humans.py → lower_robe`); a
  Blender cloth run crumpled it (needs much higher compression stiffness, more frames, a ground plane). Optional.
  Rebuild: `BLENDER_USER_RESOURCES=library/private/mpfb/bres /Applications/Blender.app/Contents/MacOS/Blender -b -P
  tools/blender/build_humans.py -- "library/private/ual/ual1/Animation Library[Standard]/Godot/AnimationLibrary_Godot_Standard.glb"
  apps/world/public/people/people.glb <preview_dir>` (needs MPFB 2.0.18 + MakeHuman system assets installed in
  `library/private/mpfb/bres`, see `ATTRIBUTION.md`).
- **T19. Far figures**: people beyond ~45 m are simple instanced shapes (`apps/world/src/scene/People.tsx`); give
  them a low-poly version of the MakeHuman bodies (impostor or 500-triangle mesh) in robe colours.
- **T20. Upper floors**: nobody lives on monastery upper floors; add residents using the gallery stairs
  (`apps/world/src/sim/galleryPath.ts`).
- **T21. Buddha images**: niche images are CC0 museum scans (`apps/world/public/sculpture/images.glb`, built by
  `tools/blender/build_images.py` from `library/private/cma/1935.146.glb` and `1966.30.glb`, downloaded from
  `https://3d.clevelandart.org/<accession>/mobile/<accession>.glb`, sha256 published in the CMA open-access API).
  The CMA also has CC0 scans of a Pāla votive stūpa from Bihar (1982.132) and a portable shrine model of a
  Mahābodhi-type temple (1971.167): add them as museum objects in the Research section (they are evidence for the
  spire form used at Temple 3), with their accession numbers.

---

## Decisions only the user can make (ask, do not assume)

1. Push `claude/realism-pass` and open a PR into `main` (AGENTS.md: no direct commits to `main`).
2. Hosting provider and visibility (T5).
3. Where the 14.5 MB splat lives (T6 step 4).
4. Learning objectives with Professor Kittay (T12).

## State of the branch (for orientation)

- Recent commits on `claude/realism-pass`: decline inquiry (`c0721bb`), post-raid community (`76fd66b`), museum-scan
  Buddhas + lacquer interface + settings pop-out (`89b3449`), realism pass (`33c29bb`), MakeHuman people (`f5cd925`).
- Interface design system: `apps/world/src/ui.css` (loaded last). Use its tokens (`--surface`, `--hair`, `--gold`,
  `--vermilion`, `--t-*` type roles) and classes (`.seg`, `.chip`, `.icon-btn`, `.field-sheet`, `.card`) for any
  new UI; do not reintroduce native `<select>` in panels.
- Known noise: "createRoot() on a container that has already been passed" and "removeChild" errors appear only
  after hot reloads in dev; a fresh load is clean.
