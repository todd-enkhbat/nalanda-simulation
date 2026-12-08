# AGENTS.md — working in Walk Nālandā

Instructions for AI coding agents (Codex, Claude Code, etc.) working in this repo. Read this first, then [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md).

## What this project is

A walkable, time-scrubbable browser reconstruction of Nālandā Mahāvihāra. Every wall, person and line of dialogue is generated from the evidence database in `content/`. It is an unofficial student project.

## The rules that matter most

1. **Claims are the unit of truth.** Historical facts live in `content/` as claims with sources. Do not hard-code historical facts (dimensions, dates, names, dialogue) in app code.
2. **Every claim needs a source.** A claim cites excerpts, and excerpts point to sources in `content/sources/`. Do not invent citations, page numbers or quotes. If you cannot verify it, mark it `conjecture` or leave it out and say so.
3. **Be honest about certainty.** Use the certainty scale: `attested`, `inferred`, `analogy`, `conjecture`. Use status `legend` for traditions without evidence. Never upgrade a certainty level to make something look better supported.
4. **AI never reviews.** Only people in `content/reviewers.json` may move a claim, question or narration past `draft`. Agents never run `npm run review -- mark`, never edit a `review` field to anything but `draft`, and never add themselves to the roster. See [docs/REVIEWING.md](docs/REVIEWING.md).
5. **AI never authors the past.** Do not generate architecture, doctrine or historical content with a model and present it as fact.
6. **Copyright.** The public repo holds citations and our own paraphrases for copyrighted works. Full text only for public-domain sources.
7. **Branch and review.** Do not commit to `main`. Work on a branch named `codex/<topic>` (or `claude/<topic>`), and open a pull request for review.

## Repository layout

```
apps/world/        Vite + React + react-three-fiber client (the experience)
packages/schema/   Zod schema for all content — the contract (src/index.ts)
packages/timeline/ fuzzy time math, worldAt(), period queries
content/           THE EVIDENCE DATABASE (JSON)
  sources/ excerpts/ claims/ places/ people/ texts/ events/
  periods/ roles/ schedules/ personas/ questions/ narration/
  terms/ subjects/ relations/
  reviewers.json   who may mark records past draft
data/geo/          traced footprints (GeoJSON)
tools/
  blender/         bpy generators (Python)
  validate-content.ts  content validator
docs/              ARCHITECTURE, EVIDENCE_LIBRARY, EXPERIENCE, STACK
research_notes/ reports/   strategy research, not shipped
```

`docs/ARCHITECTURE.md` opens with a table of what is built. Folders it describes but marks as not built (such as `apps/edge`, `packages/sim`, `packages/geo`) do not exist; check before assuming anything is there.

## Content rules

- Files are JSON, one entity per file, validated against `packages/schema/src/index.ts`.
- File names follow the pattern already used in `content/claims/`, for example `<subject>.<property>.<source-id>.json`.
- IDs use `kind:slug` (for example `place:temple-3`, `person:xuanzang`, `source:beal-1884-vol2`). External IDs such as Wikidata or BDRC are attributes, not primary keys.
- Time spans are fuzzy: `{ start: {earliest, latest}, end: {earliest, latest} }` in years CE.
- Site anchor is Wikidata Q216243 (the ancient monastery), not Q3523248 (the modern university).

## Commands

Run these before opening a pull request:

```bash
npm install          # once, or after dependency changes
npm run validate     # checks content/ against the schema and cross-references
npm test             # vitest unit tests
npm run build        # validate + build the world app
npm run dev          # local dev server at http://127.0.0.1:5199
```

A change is not ready unless `npm run validate` and `npm test` both pass.

## Working-tree hygiene

- The working tree may contain uncommitted changes from someone else (for example `tools/blender/build_people.py`). Do not revert, overwrite or commit changes you did not make. Leave them alone, or ask.
- Keep each pull request to one topic. Do not reformat unrelated files.
- Do not commit secrets, `.env` files, or large generated binaries. `.blend` files and built assets are outputs of scripts, not sources of truth.

## Style

- TypeScript throughout the app and packages. Python only in `tools/blender/`.
- Match the code and naming already present in the file you are editing.
- Prefer small, reviewable changes. In the pull request description, list the sources you used for any new claims.

## When unsure

Ask before adding a new kind of entity, changing the schema, changing the certainty scale, or deciding which people may speak in the app. These are design decisions listed in `docs/ARCHITECTURE.md` §11.
