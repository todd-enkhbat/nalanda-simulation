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

## Presentation graphics benchmark

Light is the initial preset. The working threshold was 45 FPS at each of the three stops. Balanced was retested after reducing its detailed-tree radius from 220 to 175 m and its leaf-detail factor from 0.70 to 0.55.

Measured in headless Chrome 158 on Apple M5 Pro using ANGLE Metal, with a 1440 × 900 viewport, DPR 1 and adaptive resolution enabled. Each stationary stop used 680 CE, February, 09:00, four seconds to settle after the quality change, then ten seconds of animation-frame intervals. GPU values are median sampled WebGL elapsed-query intervals spanning rendering from the first clear. These are offscreen measurements on one machine.

| Stop | Preset | FPS | Mean frame (ms) | p95 frame (ms) | GPU (ms) | Drawing buffer (px) |
|---|---|---:|---:|---:|---:|---|
| Court | Light | 57.3 | 17.45 | 16.8 | 16.06 | 1224x765 |
| Court | Balanced | 40.3 | 24.79 | 33.4 | 19.90 | 1440x900 |
| Court | Finest | 31.9 | 31.35 | 33.4 | 25.26 | 1224x765, 1007x630 |
| Stair | Light | 53.7 | 18.62 | 33.3 | 15.92 | 1224x765 |
| Stair | Balanced | 51.6 | 19.37 | 33.3 | 14.20 | 1440x900 |
| Stair | Finest | 30.8 | 32.52 | 50.0 | 30.32 | 1440x900 |
| Orchard | Light | 53.4 | 18.72 | 33.4 | 17.97 | 1224x765 |
| Orchard | Balanced | 37.8 | 26.47 | 33.4 | 23.05 | 1440x900 |
| Orchard | Finest | 30.2 | 33.06 | 50.0 | 32.53 | 1440x900 |
| Court | Balanced (tuned) | 43.0 | 23.24 | 33.4 | 19.47 | 1440x900 |
| Stair | Balanced (tuned) | 40.1 | 24.92 | 33.4 | 21.04 | 1440x900 |
| Orchard | Balanced (tuned) | 42.3 | 23.62 | 33.4 | 21.70 | 1440x900 |

Camera locations and orientations in world coordinates (pitch and yaw in radians): Court [48, 2.1, -39], [0.03, 1.3]. Stair [-74.55, 1.6, -49.05], [0.077, 3.085]. Orchard [-215.94779454325507, 3.330477184820673, -63.854838581290835], [0, 1.25].

Moving-grass regression: two ten-second runs per edition, alternating original/revised/revised/original. The walker backed away from the western pool for 5.3 seconds and walked forward for the remainder. Balanced rendered at 1224 × 765 throughout. The frame-weighted mean changed from 27.02 to 26.84 ms (−0.67%). [Recorded trials](media/bathing-path-grass/frame-times.json).

### Cached sky (December 2026)

The cloud dome evaluated domain-warped seven-octave noise three times for every sky pixel, every frame, and the Milky Way pass drew the whole sky by day only to add black. The clouds are now baked into a hemispherical texture (1536², 1024² at Light) a strip per frame, and the dome cross-fades between the two latest complete bakes, so they keep drifting continuously. Sun colour, brightness and rain darkening are still applied every frame. The Milky Way is skipped when night or cloud makes it invisible. Side-by-side screenshots at 09:00, 10:00, 17:18, 22:00 and dawn matched the previous edition; fine wisps are slightly softer.

Back-to-back runs, previous edition then this one, same machine and settings as above. GPU time is the comparable figure; headless frame rates at these loads swing by several FPS between identical runs.

| Stop | Preset | GPU before (ms) | GPU after (ms) | Draw calls | FPS before | FPS after |
|---|---|---:|---:|---|---:|---:|
| Court | Light | 7.45 | 6.28 | 381 / 381 | 50.9 | 55.6 |
| Court | Balanced | 12.79 | 8.25 | 482 / 481 | 51.1 | 49.2 |
| Court | Finest | 20.37 | 15.39 | 483 / 482 | 43.6 | 57.2 |
| Stair | Light | 5.28 | 4.56 | 274 / 274 | 51.8 | 55.4 |
| Stair | Balanced | 15.26 | 8.45 | 315 / 314 | 40.4 | 49.6 |
| Stair | Finest | 17.29 | 18.63 | 330 / 329 | 40.6 | 42.5 |
| Orchard | Light | 8.8 | 4.69 | 170 / 170 | 46.5 | 56.1 |
| Orchard | Balanced | 15.47 | 7.39 | 190 / 189 | 46 | 46.3 |
| Orchard | Finest | 19.83 | 15.49 | 189 / 188 | 48.4 | 43 |

Four 30-second walks each at Light counted 26–63 frames over 50 ms before and 28–49 after, within run-to-run variation. [Recorded runs](media/perf/sky-cache/frame-times.json).

