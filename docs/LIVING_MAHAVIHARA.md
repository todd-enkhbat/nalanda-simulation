# Walk Nālandā · The grove and study rooms

## First walk

Open the site without a query or saved view on a first visit. A 14-second camera move starts at a dew-covered lotus, follows a walking pupil and passes beside him. The visitor takes control on the same path. Use **Skip opening**, Escape, Enter, Space or a movement key. A shared view, reduced motion or an earlier visit bypasses automatic playback. Settings includes **Replay opening**.

| Link from the site root | What opens |
| --- | --- |
| `/?visit=opening` | Replay the walk, subject to reduced motion |
| `/?visit=study` | The monastic cell and reference photographs |
| `/?visit=film` | The six-shot film if staged, otherwise the study rooms |
| `/?visit=temple` | The existing temple approach |

In **Study**, use the directory to choose a room. **Enter scene** places the visitor in the world. **Examine** opens a related model. **Next room** follows the route. **Return to walk** restores the original camera and clock. Use **E** while looking at an object, or click it to read its note and see the supporting record. Escape closes the study dialog. Drag an object to turn it or use its rotation buttons. Pinch or scroll to zoom.

## What to try

| Stop | Interaction |
| --- | --- |
| The monastic cell | Turn the draped figure, step through its walk and sit it down. Open **Browse all 724 cells** for both floors of every range. |
| The manuscript room | Compare the pierced leaf with a tied stack and inspect the writing surface. |
| The translators’ table | Read the existing bilingual exercise, select a word and check the meaning. |
| Water in the court | Use **Draw water** to lower the suspended jar and bring it back filled. |
| The teaching verandah | Compare the teacher’s position with a listener’s view. |
| The debate court | Find the vessel and trace the example through the excerpt. |
| A pilgrim’s journey | Look through the gate, then read the account attached to the stop. |
| The sculptor’s study | Turn two Cleveland Museum of Art scans and examine their side profiles. |
| The shape of a tower | Compare the silhouettes of the two miniature models. |
| The archaeologist’s view | Compare the modeled ruins with the same angle in **Photo survey** when the existing local capture is installed. The capture has incomplete coverage. |
| A history of Nālandā | Look down from the gallery and read the building claims. |
| The evening shrine | Examine the lamp-lit offerings and switch back to a daytime sculpture. |

In **Images**, filter the 300 entries, pin a photograph for side-by-side comparison or save one to this browser. The collection includes 100 site images, 60 sculptures, 40 manuscript images, 35 drapery references and 65 material or plant studies. There are 26 links to museum 3D viewers. Four sculpture and miniature models can be examined locally. **Sources** searches the project bibliography. A source record, a comparison image and a claim serve different purposes. Each featured claim keeps its evidence, review state and certainty.

## Interpretation

The garment is staged. Its diagonal weight, hand clearance and seated return were developed against [walking figures](https://commons.wikimedia.org/wiki/File:Monkswalking_in_Ruwanweliseya_Dagoba.jpg), [a second walking group](https://commons.wikimedia.org/wiki/File:Luang_Prabang_Monks_Alm_Dawn_01.jpg) and [seated figures at Bodhgaya](https://commons.wikimedia.org/wiki/File:Buddhist_monks_sitting_besides_Mahabodhi_temple_at_Bodhgaya_in_Bihar_01.jpg). These modern images are silhouette references. The [dress claim](../content/claims/bhiksu.dress-in-monastery.takakusu-1896-yijing.json) describes the scope of the historical analogy.

The browser and film use a shared [shoulder pattern](../apps/world/src/scene/wrap.json). The close film costume uses a spring response, anatomical supports, open edges and keyed surface deformation. The browser uses joint positions, a pose-specific seated panel, a light hem simulation and optional interpolation of a settled film stride. Both are approximations. The knee test covers the specified band in the close film shot. It does not certify every gesture in the walk.

The well profile draws on a [photograph of the remains](https://commons.wikimedia.org/wiki/File:Ancient_well_inside_the_Nalanda_Mahavihara.jpg). The depth, timber support, rigging and motion are conjectures. Compare [surviving reliefs](https://commons.wikimedia.org/wiki/File:Temple_3_-_Sariputta_Stupa_-_Stucco_Works_-_Nalanda_Mahavihara_(11).jpg) with the placed sculptures. The [painted leaf](https://www.metmuseum.org/art/collection/search/74903) and museum scans are comparisons from other settings. See [attribution](../ATTRIBUTION.md).

The [cell plan](../apps/world/src/study/cells.ts) assigns a code to every generated doorway on each floor. Fourteen arrangements recur with different positions, materials and orientations. The rooms have no invented occupants or documented uses attributed to them. A preview uses the current year when the selected range stands under earliest dating, otherwise the directory offers the 850 CE model. In the default 680 CE model, 416 of the 724 cell positions are in standing buildings.

Some rectangular approximations overlapped at a corner. The display moves the model for 1A by about 1.15 m and 1B by about 4.54 m. The catalogue reports the adjustments. The traced footprints, historical claims, review fields and underlying source coordinates remain unchanged. The cinematic uses a fixed export made before the browser alignment adjustments. The walk has additional inspectable furnishings and interactive controls.

## Build an edition

Run these commands from the repository root after `npm install`.

```sh
npm run validate
npm test
npm run study:audit
npm run build
npm run dev
```

The default build can show the source photographs online and uses the existing reduced sculpture models. The following options are independent. Rebuild or restart Vite after adding any of them.

- Run `npm run study:cache` for offline images. The script checks the chosen downloaded bytes and WebP derivatives against the catalogue. Existing cached derivatives are checked before reuse. `--discover` is an editorial maintenance option that rebuilds the index from Wikimedia Commons and the [Cleveland Museum of Art API](https://www.clevelandart.org/open-access-api). Check the results and credits before replacing a published selection.
- For the detailed seated and standing sculptures, place the museum originals `1935.146.glb` and `1966.30.glb` in `library/private/cma/` and run the first command below.
- For the settled walking cycle and screening, render the [film](CINEMATIC.md) and use the remaining commands. The player includes captions, shot navigation and links to the matching study. It downloads the web movie on demand. A deliberate offline installation includes the full edition.

```sh
blender -b --factory-startup --python-exit-code 1 -P tools/blender/build_images.py -- library/private/cma apps/world/public/sculpture/study.glb --study
blender -b assets/dist/film/shot-3.blend --python-exit-code 1 -P tools/blender/verify_stride.py
blender -b assets/dist/film/shot-3.blend --python-exit-code 1 -P tools/blender/export_stride.py
npm run study:film
npm run build
```

## Review before release

1. **Costume.** Inspect the walk at 9–14 seconds and the seated figures at 14–23 seconds. Review a complete step from the side and rear in the object viewer.
2. **Access.** Run `npm run study:audit`. Read `assets/dist/rooms.json` for the doorway, floor, ceiling, back-wall and adjacent-range checks. The script tests the complete directory cycle and all twelve study views. These checks cover modeled geometry. An art review of every individual cell is separate.
3. **Evidence.** Review the relevant claims with the human reviewers. Check the comparison images, attributions, current licences and representative objects with an appropriate specialist before treating the staging as a historical interpretation for publication.
4. **Playback.** Check the poster, captions, shot jumps, cached seeking, return from each study and shared camera links. Check keyboard access, touch controls, reduced motion and narrow screens.
5. **Performance.** Use `npm run perf` on the same scenes and devices. Auto mode responds to sustained pressure, limits recovery on small screens and preserves manual graphics settings. Check actual phones and a second laptop before making performance claims. Keep generated images, binary caches, frame sequences and Blender files out of Git.
