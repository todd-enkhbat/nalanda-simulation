# Walk Nālandā (nalanda-simulation)

A time-scrubbable, walkable, populated reconstruction of Nālandā Mahāvihāra in the browser, where every wall, person and line of dialogue is generated from a single evidence database and shows how certain it is.

Unofficial student project.

## Status

First playable build: a walkable site generated from the evidence database, with a year slider (380 CE → today), real sun position, Reconstruction / Evidence / Plan views and a source card for every structure. Building dimensions come from the excavation reports; building **positions are placeholders** until the ASI plans are traced.

## Run it

```bash
npm install
npm run dev        # http://127.0.0.1:5199
npm run validate   # check content/ against the schema
npm test           # unit tests
```

## Docs

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — the system design: evidence model, time system, rendering, NPCs, pipeline, shipping
- [docs/EVIDENCE_LIBRARY.md](docs/EVIDENCE_LIBRARY.md) — how sources become claims; reading list for CLIO
- [docs/STACK.md](docs/STACK.md) — what to install and download
- [packages/schema/src/index.ts](packages/schema/src/index.ts) — the content schema (Zod)
- [reports/](reports/) — strategy research

## Layout

See [docs/ARCHITECTURE.md §8](docs/ARCHITECTURE.md#8-repository-layout).
