# Walk Nālandā (nalanda-simulation)

A walkable browser reconstruction of Nālandā Mahāvihāra. Follow a pupil through a day around 680 CE, study an argument, and return to the same viewpoint during excavation. The research workspace connects reconstructed buildings, activities and teaching materials to their sources.

Unofficial student project.

## Status

First visits open with a skippable walk from the tank. Shared views and reduced motion bypass it. Replay the opening from Settings or visit `/?visit=opening`. The temple entrance remains available at `/?visit=temple`. Approach a resident, press **T** to speak and follow their round up to the shrine. In Dharmagañja, the translators’ table lets you compare a Sanskrit verse with its Tibetan reading and trace the account of its revision.

[Study rooms](docs/LIVING_MAHAVIHARA.md) connect 12 guided stops with an interactive costume, museum scans, photographs, source records and a directory of residential cells. Open **Study** from the walk or visit `/?visit=study`. An optional film screening follows the same route in six shots.

Walk from your cell to the western pool and on to the teaching verandah, enter the Dharmagañja manuscript room, or open the historical date to explore nine dated campus views. The demonstration also includes a six-stop student day and a stratigraphic comparison at Monastery 4. The site model uses local metres, excavated dimensions where available, and mapped ruin outlines. Building identification, room layouts and dating vary in confidence. Open **Research → Campus coverage** to inspect an individual structure.

![A pupil and teacher in the west verandah of Monastery 4, rendered in the walkable 680 CE scene.](docs/media/nalanda-lesson.png)

## Run it

```bash
npm install
npm run dev        # http://127.0.0.1:5199
npm run validate   # check content/ against the schema
npm test           # unit tests
```

## Docs

- [Nālandā · An imagined morning](docs/CINEMATIC.md) with the 30-second film workflow and shot list
- [Matched before-and-after photographs of the walk and masonry](docs/media/walk-comparison/index.html)
- [Professor demonstration](docs/PRESENTATION.md) with launch instructions, a six-minute route and offline rehearsal
- [Reconstruction methods](docs/RECONSTRUCTION_METHOD.md) with archaeological, textual and material decisions
- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) with the evidence model, time system, rendering and population
- [docs/EVIDENCE_LIBRARY.md](docs/EVIDENCE_LIBRARY.md) — how sources become claims; reading list for CLIO
- [docs/STACK.md](docs/STACK.md) — what to install and download
- [packages/schema/src/index.ts](packages/schema/src/index.ts) — the content schema (Zod)
- [reports/](reports/) — strategy research

## Layout

See [docs/ARCHITECTURE.md §8](docs/ARCHITECTURE.md#8-repository-layout).
