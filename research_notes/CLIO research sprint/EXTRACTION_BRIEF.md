# Extraction brief (shared by all research agents)

Repo: /Users/kintekente-mac/Documents/GitHub/nalanda-simulation
Schema (read it first): packages/schema/src/index.ts — Source, Excerpt, Claim shapes.
Example files: content/sources/*.json, content/claims/nalanda-site.population-c650.json

## What to produce
1. `content/sources/<slug>.json` — one per volume/book you use (Source schema). Set `access.status` to "extracted".
2. `content/excerpts/<source-slug>.<nn>.json` — page-located excerpts (Excerpt schema).
   - Locator = printed page number (and Part/plate if relevant). If only OCR position is known, write "OCR pos ~N" and flag.
   - Prefer short quotes (≤ 60 words) plus paraphrase. Never paste whole pages.
3. `content/claims/<subject-slug>.<property>.<source-slug>.json` — one claim per fact per source (Claim schema).
   - `review.state` = "draft". `evidence` = the excerpt ids.
   - `certainty`: measured/excavated in the report = "attested"; excavator's interpretation = "inferred"; comparisons = "analogy".
   - `status`: "accepted" unless the text itself or later scholarship disputes it ("disputed" needs alternatives).
   - `valid` = the period the fact refers to (if known), not the publication year.
   - Units: convert nothing; record values in original units (ft., in.) with `unit`, and add metres in `note`.

## Canonical place ids (reference these; do NOT create place files)
place:nalanda-site, place:monastery-1, place:monastery-1a, place:monastery-1b, place:monastery-4 … place:monastery-11 (use the ASI number), place:temple-2, place:temple-3 (Site 3 / main stupa), place:temple-12, place:temple-13, place:temple-14, place:sarai-mound.
If the reports use other designations ("Site No. 3", "Monastery Site 1"), map them and record the mapping in your notes. Need a place not listed? Use `place:<slug>` and list it in your notes.

## Property vocabulary (camelCase; add new ones only if needed, and list them in your notes)
excavationSeason, excavator, footprintLength, footprintWidth, courtyardLength, courtyardWidth, wallThickness,
cellsPerLevel, cellLength, cellWidth, storeys, verandahWidth, stairLocation, shrineLocation, entranceFacing,
drainLocation, wellCount, ovenCount, constructionPhases, phaseLevelHeight, buildingMaterial, brickSize,
height, baseDimensions, findsInscription, findsSeal, findsSculpture, burnLayer, dating, residentMonks, functionInterpretation

## Notes file
Write your notes to research_notes/CLIO research sprint/<your-topic>.md: what you read, place-id mappings,
new properties, contradictions between volumes, and a list of plans/plates worth photographing.

## Rules
- Public-domain text: archive.org OCR (`https://archive.org/metadata/<id>` lists files; the `_djvu.txt` is the OCR). You may curl these into your scratchpad (never into the repo).
- Don't invent page numbers or values. If the OCR is garbled, say so.
- Don't touch files other agents own (stay within your source slugs).
- Validate your JSON parses (`python3 -I -c "import json,sys;[json.load(open(f)) for f in sys.argv[1:]]" files…`).
