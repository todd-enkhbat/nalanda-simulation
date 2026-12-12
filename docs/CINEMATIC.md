# Nālandā · An imagined morning

A 30-second film made from the student walk. The edit follows a pupil from water level to a teaching bay, then rises above the precinct. The optional [study screening](LIVING_MAHAVIHARA.md) opens on demand. The live opening uses its own camera in the walk.

| Time | Camera | What to check |
| --- | --- | --- |
| 0–4 s | Macro above the tank | A bead rolls off a leaf and sets off rings in the water. |
| 4–9 s | Pull focus and rise | Flowers give way to the reflection and the face of Temple 3. |
| 9–14 s | Track behind a pupil | The camera follows a section of the return route through the grove. |
| 14–19 s | Through the shade | Eaves frame the courtyard, a well and groups of seated residents. |
| 19–23 s | Close on the lesson | Cut from the bound leaves to the teacher across the pupil’s shoulder. |
| 23–30 s | Crane above the trees | The paths, tanks and roofs become one landscape. The end title identifies the reconstruction. |

## Render locally

Run from the repository root. Install the project dependencies with `npm install`. The production setup used Node 26, Blender 5.3 with Cycles and its bundled NumPy, FFmpeg 9 with libx264 and AAC, ffprobe, and HarfBuzz’s `hb-view` with PNG support. Put the command-line programs on PATH or set `BLENDER` to the executable. The title uses the local EB Garamond fonts.

```sh
node --import tsx tools/render-film.ts preview 680
node --import tsx tools/render-film.ts master 680
```

The preview works independently. It samples every sixth frame on CPU and holds each for six frames. Use it to check framing, timing and sound. The master renders **720 individual 3840 × 2160 frames** at 24 fps. Cycles uses Metal on supported Macs and otherwise defaults to CPU. Allow for shader compilation on the first run and reserve at least 15 GB for images, scene files and encodes. Runtime depends on the device. The year selects a state of the walk. The staging depends on the teaching pair and route in the 680 CE scenario.

All output stays under `assets/dist/film/` and is ignored by Git.

- `Animatic.mp4` is the 512 × 288 timing preview.
- `delivery/Nalanda-4K.mp4` is the graded H.264 master. `delivery/Nalanda-1080p.mp4` is a Lanczos downsample for X and the project site. Both have fast-start metadata, BT.709 video and stereo AAC at 48 kHz.
- `delivery/Nalanda-4K-clean.mp4` carries the same edit without titles. `delivery/Grove-walk.mp4` isolates the five seconds of walking for a costume check.
- `delivery/Still-1.png` through `Still-12.png` are full-size graded stills without titles. `Panorama.jpg` is a separate 7680 × 3216 render from the crane with a wider sensor. `Poster.jpg` puts the title over the tank for a cover image.
- `delivery/Morning.wav` is the original stereo mix before loudness normalization. `Credits.txt` and `Evidence.json` accompany the film.
- `shot-1.blend` through `shot-6.blend` are editable master scenes. Keep the project textures available when opening them. Treat these as local outputs. Make lasting changes in the scripts.

Run one render job per checkout. Rerunning the same command resumes partial shots. Only complete frames are renamed into place. A hash protects the cache from changes to scene data, artwork, the Blender scene scripts or shot settings. Move the previous `master/` or `animatic/` frame folder aside before intentionally rebuilding a changed shot list or scene. Save any previous delivery you want to keep before re-encoding. Audio and grading changes reuse the cached frames.

For a single camera proof, first export the scene, then pass a shot number and local frame numbers to Blender.

```sh
node --import tsx tools/export-film.ts 680
blender -b --factory-startup --python-exit-code 1 -P tools/blender/film/render.py -- 3 --width 960 --frames 1,60,120 --cpu
```

The images land in `assets/dist/film/proof/`. To regrade an existing complete master with its current audio, run `node --import tsx tools/finish-film.ts`.

## What the images mean

The export loads the walk’s own Vite modules, build states, site transforms, paths, seasonal water level, terrain and routine. `campus.glb` carries place, material kind and certainty on each mesh node. The scene manifest `film.json` includes chronology, positions, source records and tracks. `terrain.f32` and `fields.f32` share the same grid. The saved frame set keeps a copy of the manifest to guard against later changes to the selected year.

The film is an unofficial student interpretation. A building appearing in a shot does not establish its date, height or finish. The model uses analogies and conjecture where the evidence is thin. The index preserves the selected claims’ review status, time spans and excerpt locators. Some activities belong to the wider modeled day. Some buildings have no direct dimension claims. For geometry and dating decisions see [Reconstruction methods](RECONSTRUCTION_METHOD.md).

The [landscape account](../content/claims/nalanda-site.landscape.beal-1911-life.json) concerns an earlier visit. It informs the lotus and mango imagery without establishing the planting in 680. The [mango form](../content/claims/nalanda-site.mango-form.kew-powo-mangifera-indica.json) is a botanical reference. Bank outlines, planting density, weather, sun direction, props, individual performances and timing are artistic decisions. No dialogue or historical music is attributed to the people depicted. The soundtrack synthesizes water, air, birds, footsteps, bells, bowed tones and plucked strings. See [attribution](../ATTRIBUTION.md) for the existing assets.

## Checks for the real-time version

1. **Start at the tank.** Match the waterline view with a still from the real-time scene. Test the warm key and cooler fill, contact shadows and distance haze while keeping the evidence overlay readable.
2. **Add depth in layers.** Reuse the existing exclusions for paths, structures and water. Instance bank reeds and foliage near the viewer, simplify the middle distance and use canopy silhouettes at the horizon. Keep individual tree positions interpretive.
3. **Spend detail near the pupil.** Test the walking robe against the existing stride clips. Bake a small set of folds for nearby residents and preserve the cheaper crowd meshes. Compare the teaching bay and court from the same camera heights.
4. **Measure each pass.** Use `npm run perf` against the same route and device before and after each change. Check walkability, the historical scrubber, keyboard controls, narrow screens and reduced motion. Keep any site screening opt-in with a static poster, controls and a text description. Serve the 1080p film on demand outside the initial world bundle.
