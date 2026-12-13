# A more convincing walk through Nālandā

## What changed in this edition

[Open the moving corridor on the project Mac](http://127.0.0.1:5401/?live=1#y=680&t=09:00&d=46&at=67.3,2.6,-40&look=-10.3,-22.9). A shared viewpoint normally freezes the clock for study. Add `?live=1` before its hash to start at walking speed. Press **V** for an over-the-shoulder view. Walk with **W** and hold **Shift** to move faster.

In the original walk the clock published time once per simulated second. People waited between updates, then jumped. During each wait the animation mixer could leave the last head pose untouched, so each glance compounded the previous one. The revised clock samples resident routes every frame. The rig restores the original pose before the next animation sample. That also protects the feet and spine.

In two local browser runs at the same corridor, the median walker advanced on 4 of 114 sampled frame intervals before and 114 of 114 after. Among five tracked walkers the largest single-frame local head change went from about 176° to 1.84°. The numbers describe these runs. Different frame rates and crowds will produce different values. Camera motion, body turns and the local rotation of the head are separate measurements.

The live walk has shorter slow steps, softer changes of direction, different attention for listeners and load carriers, and contact shading for nearby residents. Third-person travel is slower so the feet can keep up. The original first-person and flight travel speeds are preserved. The separate [offline cinematic](CINEMATIC.md) is unchanged.

## Follow the manuscript

[Start the journey on the project Mac](http://127.0.0.1:5401/?visit=journey) or choose **Follow the monk** in the campus header. The 74-second shot goes from the tree-lined avenue to the teaching verandah. The original short opening and the separately rendered film are still available.

| Action | Control |
| --- | --- |
| Pause or replay | Space or the playback button |
| Seek | Drag the time track or focus it and use the arrow keys |
| Choose a viewpoint | Walk freely or use WASD, then Rejoin monk |
| Hide playback controls | H during playback. Press H again to restore |
| Compare the leaf with both sides of the museum photograph | E or Examine leaf |
| Resume the campus clock | Exit or Escape |
| Start at a particular time | Append `&at=30&pause` to the journey URL |

Visitors who prefer reduced motion start paused. Playback starts in the same reconstruction and morning as the scheduled class. The shot replaces the fellow pupil at that seat and pauses normal time controls until Exit. The resident clock advances with the shot. Returning from Study leaves the player paused. Body poses, weather, in-between motion and sound are illustrative. The reference for the exposed page is [The Met 2001.445c](https://www.metmuseum.org/art/collection/search/74903). It is a later comparison. The walk, decoration, binding, desk and event are staged. No historical claims or review states changed.

### Production and checks

- Run `npx tsx tools/audit-journey.ts` to load the generated campus through the offline tool, sample the camera subject’s path at 60 Hz, check both ends of the class schedule and verify that every external step is crossed. This checks the path, not how every skinned vertex deforms.
- For the optional motion rebuild, obtain subject 07’s skeleton and takes 01 and 02 from the [CMU Graphics Lab](https://mocap.cs.cmu.edu/). Keep the original files local in `assets/dist/mocap/`. Run `blender -b --factory-startup --python-exit-code 1 -P tools/blender/capture_walk.py -- assets/dist/mocap`. The code needs only the resulting cycle curves at runtime. See [credits](../ATTRIBUTION.md).
- For a separate video, capture the shot with controls hidden at 24 fps. Run `npx tsx tools/finish-journey.ts capture.mp4 output.mp4 0.26` with the actual lead-in in seconds. The encoder creates a 1080p H.264 version with a synthesized stereo score. Live audio uses the website's existing sound controls.
- Inspect at 4 seconds for wrist contact, 31 for the water carriers, 39 for the stairs, 52 for the teacher, 60 for the seated transition, 65 for the binding and 72 for clearance above the leaf. Check these moments in continuous playback as well as after seeking. The browser uses procedural cloth and grip targets. Minor intersections remain possible. This edition does not certify a 3 cm planted-foot error or a frame-rate floor across physical devices.

## Design goals and further work

The original design goals below include stretch targets. The implementation above covers the manuscript route and shared improvements to movement, materials, sound and Study. Per-actor captured performances, full doorway and well reservations, baked arcade lighting and a physical-device test matrix remain open.

### 1. Follow one manuscript through a morning

Begin beside a pupil in the grove. Let the visitor follow him through the gateway, wait while another resident passes through a narrow door, sit near the teacher, and examine a leaf. The pupil should keep his identity, pace, clothing and bundle throughout. If the visitor wanders, the scene continues. Rejoin from a nearby doorway or return through Study.

Give the leaf a persistent identity. A reader should see the same binding holes, painted panel and damaged edge when it moves from the pupil's arm to the desk. In Study, compare the object to the museum reference and show where the analogy ends. Show the staged sequence as an interpretation. Only use existing eligible dialogue and cited records.

**Acceptance test** — Follow the entire route at walking height without a camera cut. Pause, change the hour, undo the change and switch views. Check for disappearing possessions, sudden posture changes, hands passing through the cover and two residents occupying one seat.

### 2. Give people physical contact and intent

- Record or license a small motion library with starts, stops, turns, stair ascents, floor sitting, rising and handing over an object. Retarget onto the current rig and clean foot and hand contacts in Blender. Capture a second take of each common task.
- Lock the supporting foot to the actual floor through stance. Bend the knee and shift the pelvis on uneven steps. Fit the cloth after the final pose. Test the inside as well as the outside of the hem.
- Give doorways, well edges and teaching seats reservable space. Let walkers wait, overtake and make room for people leaving. Use staggered arrivals and shorten a queue when its destination fills.
- In close views, let the eyes lead a head turn, add short blinks and give listeners natural pauses. Use sight lines so a visitor behind a wall cannot draw attention.

**Acceptance test** — Record the well queue, a narrow stair, the teaching verandah and two crossing walkers from front, side and rear. Check sliding soles, robe intersections, grip on objects and continuity across detail levels. Target less than 3 cm of drift during a planted step on level ground.

### 3. Give each courtyard its own atmosphere

Start with one courtyard under direct sun, deep shade, rain and lamplight. Bake indirect light for the arcade and add local reflections from wet stone. Make a material library of documented brick courses, lime, timber, plaster and worn thresholds. Reserve the highest resolution for surfaces within reach. Use architectural edges and drainage to place wear. Keep the excavation geometry and conjectural finishes separately switchable.

Build a matching acoustic scene. Tie footsteps to contact and floor material, soften voices behind masonry, let the well sound change with depth, and place the sound of a stylus at the desk. Label reconstructed sound and provide text cues and independent mute controls.

**Acceptance test** — Cross the courtyard at noon and dusk. The nearest face, the step edges and the path ahead should stay readable. Listen from both sides of a closed wall. Check with sound off.

### 4. Make the evidence part of discovery

Offer short, optional questions at the well, in a cell and by a relief. Let the visitor inspect the object before opening an aligned photograph, a scan or a cited passage. Mark missing survey coverage. Give every inferred or conjectural detail an explanation the visitor can find in one interaction. Keep modern comparison material distinct from site evidence. Require human review for any new claim.

### 5. Make the improvements survive the trip across campus

Use the same saved views for each release. Measure crowd animation time, draw calls, frame-time spikes and memory during a long walk on a high-end laptop, an ordinary laptop and physical phones. Prioritize the resident the visitor is interacting with, then visible neighbors. Budget distant figures as animated instances. On constrained devices reduce distant foliage and shadow updates first.

Re-run `npm run validate`, `npm test`, `npm run study:audit` and `npm run build`. Repeat the [study route](LIVING_MAHAVIHARA.md) with keyboard, touch and reduced motion. Verify hard reload and seeking with the local server stopped after installing the offline edition. Keep a short comparison recording for every change to locomotion.
