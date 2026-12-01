# What to install and download

Nothing here is installed yet; this is the list to confirm before the build starts.

## 1. Apps on your Mac

| Tool | Why | Status on this Mac (2026-11-30) | Install |
|---|---|---|---|
| Node.js | Runs the dev server and tooling | ✅ v26.5.0 | — |
| Git | Version control | ✅ 2.50.1 | — |
| npm workspaces | Monorepo (used instead of pnpm, so nothing global is needed) | ✅ | — |
| Blender | Modelling + headless bpy generator | ✅ 5.3.0 (2026-12-01) | `brew install --cask blender`; CLI: `blender -b -P script.py` |
| QGIS | Georeference ASI plans, trace footprints → GeoJSON | ✅ 4.4.0 (2026-12-01) | `brew install --cask qgis`; CLI: `/Applications/QGIS-final-4_4_0.app/Contents/MacOS/qgis_process` (prints a harmless `proj.db` warning outside the app) |
| Cloudflare account + `wrangler` | Hosting, R2 storage, LLM proxy | later | `pnpm add -D wrangler` in `apps/edge` |
| Anthropic API key | Named characters | later (Stage 4) | console.anthropic.com; stored only as a Worker secret |

Optional: VS Code, a Chromium browser with WebGPU for testing, an older laptop for performance testing.

## 2. Libraries (npm)

### World client (`apps/world`)
| Package | Role |
|---|---|
| `three` | Renderer (WebGPURenderer with WebGL2 fallback, TSL shaders and post-processing) |
| `@react-three/fiber` v9 | React renderer for three.js, WebGPU-capable |
| `@react-three/drei` | Helpers: loaders, controls, environment, instancing, text |
| `@react-three/rapier` | Physics: walking, stairs, collisions |
| `three-mesh-bvh` | Fast raycasting for clicks and ground checks |
| `recast-navigation` | Navmesh generation + pathfinding for NPCs |
| `miniplex` | Entity-component system for the crowd |
| `zustand` | App state (year, mode, selection) |
| `@sparkjsdev/spark` | Gaussian splats (ruins-today layer, labelled atmosphere) — later |
| `leva` | Dev-only tuning panel |
| `vite`, `react`, `typescript` | Build and UI |

### Shared packages
| Package | Role |
|---|---|
| `zod` | The content schema and validation |
| `vitest` | Tests for timeline, geo and sim |

### Pipeline (`tools/`)
| Package | Role |
|---|---|
| `@gltf-transform/cli` | `optimize` GLBs: Meshopt geometry, KTX2 textures, dedupe, instancing |
| Blender Python (`bpy`) | Parametric vihāra generator, run as `blender -b -P tools/blender/generate.py` |

### Edge (`apps/edge`)
| Package | Role |
|---|---|
| `wrangler` | Cloudflare Worker dev/deploy |
| `@anthropic-ai/sdk` | Claude API (Haiku-class guards, Sonnet-class dialogue, Opus-class offline authoring) |

## 3. Free asset sources (check the license of each item; record it as a `source`)

| What | Where | License |
|---|---|---|
| HDRI skies | Poly Haven | CC0 |
| PBR materials (brick, plaster, earth, timber) | Poly Haven, ambientCG | CC0 |
| Human base meshes | MPFB (MakeHuman for Blender) | CC0 output |
| Body animations | Mixamo | Free with Adobe account; review terms |
| Terrain | Copernicus GLO-30 via OpenTopography | Free with attribution |
| Satellite imagery for tracing | QGIS basemap plugins | For tracing only; do not redistribute tiles |
| Ambient sound | Freesound, own recordings | Per-item CC; avoid NC if the project may be shared widely |

## 4. Not using (and why)

- **Unreal / Unity / Godot** — no practical browser delivery for this (see report).
- **AI world generators for architecture** — invent generic "ancient monastery" forms; allowed only for clearly labelled atmosphere.
- **Git LFS for deploy assets** — bandwidth quota burns on every clone; assets live in R2.

## Architectural kit (Blender)

Detailed reusable pieces (plinth and cornice runs, pilaster, image niche, cell door, verandah column,
votive stupa, tower crown, curved śikhara) are modelled by script, so they can be regenerated and reviewed:

    /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/blender/build_kit.py

This writes `apps/world/public/kit/nalanda-kit.glb`. Each piece records the evidence it is modelled on
(`EVIDENCE` in the script, also stored as glTF extras). The generator places and certainty-tags them.
