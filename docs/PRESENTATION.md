# Walk Nālandā | Demonstration edition

Build the local research checkout with `npm ci` and `npm run build`. Start the release with `npm run preview -w @nalanda/world` and open the local address in the terminal. In Research, open **Offline presentation** and save the edition before disconnecting. Keep that browser profile and address for the presentation. To develop the world, use `npm run dev`. The local development server and the production preview use different browser storage.

For a different presentation computer, run `python3 tools/package-presentation.py` after building. Extract the resulting edition ZIP, follow `START-HERE.txt`, and run its local web server with Python 3. The archive includes the complete world, source notes and credits. The server can run disconnected.

## Meet someone at Temple 3

The opening view and `/?visit=temple` place you at the north entrance at 12:37 in 680 CE. Watch a companion group pass, pause near a listener and select **Speak with the resident** or press **T**. Ask where they are going. **Keep this resident in sight** shows their live bearing as you walk. The resident’s schedule continues, and **Evidence for this encounter** identifies how the staged activity relates to the historical record. You can return here from the student’s journal.

Walk up the north stair to study the terrace and corner reliefs at eye level. The damaged height observed in the excavation, the successive enlargements and the proposed summit are different parts of the interpretation. The chosen roof and the placement of individual figures remain conjectural. The professor can compare the previous edition against this one from the forecourt and two points on the terrace. [Matched views](media/walk-comparison/index.html#temple) · [ASI excavation report, 1925–26, p. 103](https://archive.org/details/dli.ministry.09389) · [ASI conservation report, 1927–28, pp. 24–25 and plate VII](https://archive.org/details/dli.ministry.09386)

## Walk from the cell to the teaching seat

Open `/?visit=morning` on the running site, take the bathing cloth and choose **Walk to the bathing pool**. The first turn carries you through the original cell doorway. Follow the verandah around the stair, leave through the west gate, and take the avenue to the worn bathing track. The guided route measures 192 m to the modeled landing. At the water, open the contextual action to hear the bathing signal and read Yijing. Choose **Walk back to the lesson** for the 231 m return to the teaching seat in Monastery 4. Early arrivals can wait for the next teaching session. Movement and sound cues have keyboard and touch controls. Residents keep walking while you linger. The default season is spring and the walking clock advances in real time.

Open `/?visit=library` to start inside the manuscript room. Follow the low reading desks, select a bundle, turn the Met leaf and compare the Sanskrit reading. Open the catalogue to choose among four studies. At the translators’ table, align a Sanskrit word with Tibetan in *Bodhicaryāvatāra* 10.55, then trace the revisions described in the colophon. Seven desks and nine composite readers give the interpretation a human scale. **Return to campus** restores your previous position. The facsimile, edited sūtra passage and Hodgson witness have distinct provenance and dates. The modeled shelves, carpentry and room arrangement belong to an unlocated interpretation of the library tradition. [The Met, accession 2001.445c](https://www.metmuseum.org/art/collection/search/74903) · [Sastri, printed pp. 7–8](https://zenodo.org/records/3363927)

Open `/?visit=timeline` or select the year beside the project title. **See the whole campus** holds an aerial view while the slider changes the displayed buildings. **Visit a turning point** selects a documented question for that period. Open **Patrons and evidence** for the written sequence of foundations and additions, the witnesses and their disagreements. Return to the saved viewpoint to resume your visit. [The campus from one camera in 450, 850 and 1924 CE](media/walk-comparison/campus-eras.jpg)

The comparison viewer includes the latest shrine and reading-room pairs alongside the earlier student walk. Within each campus pair, position, angles, calendar day and hour match. The tower and terrace views approximate the angle of the submitted screen crop. The original crop did not include camera metadata. [Open the visual comparison](media/walk-comparison/index.html)

## A six-minute route

1. **Enter the day.** In Student’s journal choose Dawn, visit the cell and take the cloth. Continue to Early morning. Replay the bathing signal and open the evidence from Yijing. The bell recording and chosen bank are interpretive. Try muting the world.
2. **Follow an idea.** At Forenoon, strike the pot and offer an objection. Complete the meal, go to Afternoon and unfold the folio. Select the Sanskrit example and its project translation. Bring the passage back to the teacher and defend the reading. Try the answer about hearing first, then reconsider what the sound and pot have in common. The journal records the reasoning.
3. **Follow a place.** During the lesson, open Research and pin the viewpoint. Choose the brick paving 10 ft below the upper concrete in Monastery 4. The translucent plane illustrates a measured vertical interval extended over the modeled court. Inspect the original photograph of the drains, read the separate pavement measurements on printed p. 73, then return to the pinned year.
4. **Compare interpretations.** Set 510 CE and change the proposed construction-date endpoint. Inspect Monastery 1. The physically inhabited version has a full-height floor. Nearby structures can have different dating confidence.
5. **Inspect a witness.** Visit the manuscript room and turn the comparison leaf. The Met image and the Hodgson manuscript record represent different objects. Use the Research library to follow a publication back to its claims.
6. **Rehearse and resume.** Save named presentation stops, share a viewpoint or a claim link, and use Save visit in the journal to resume the day. Shared localhost URLs require access to the same host; a public deployment needs a separately published build.

![The lesson at the west verandah in the running application](media/nalanda-lesson.png)

## Questions to invite from the audience

- **Where does a date change the model?** Compare the two proposed construction dates at 510 CE. In the Temple 3 sequence, inspect which measurements describe a façade, foundation or paving interval. Some layers have only a relative order.
- **How certain is a room?** Open Campus coverage, select a footprint and inspect a generated cell. Its identifier, source-linked measurements and individual verification status are available together.
- **Where was the library?** The three-building Dharmagañja exhibit illustrates a later textual tradition. Its buildings have no registered campus position. The printed logic lesson, Hodgson manuscript record and Met comparison leaf each have their own source and date.
- **How would a correction reach a future edition?** Open Research library, inspect the sweeping or Plate IX(d) correction, then download the bibliography. The download includes the edition fingerprint, locators and the review state of each associated claim.

## Checks and limits

Run `npm run validate`, `npm test`, and `node_modules/.bin/tsc -p apps/world/tsconfig.json --noEmit` for the corpus, regressions and app types. The release build produces an edition manifest, model delivery copies and an offline service worker. With the production preview running and agent-browser installed, run `node tools/check-presentation-frame.mjs http://127.0.0.1:5298/` using the address of your preview. It waits for the detailed residents to load and samples the actual shrine image. This catches a character shading failure that left the controls working over a black canvas. A source catalogue record can be available offline while its external publication requires the internet or library access.

The evidence cards distinguish draft review, evidential confidence and alternative readings. Cell numbers identify generated rooms. They do not identify excavated room numbers or historical occupants. Local plate images selected in Research stay on the device. Modern sound recordings, composite residents, performance capacity and proposed grove placements are presentation decisions. See [reconstruction methods](RECONSTRUCTION_METHOD.md) and [asset attribution](../ATTRIBUTION.md).

## Extent of this edition

The authored student day represents one community around 680 CE. The campus has 17 modeled structures and its suburban relationships are unevenly documented. The present edition has building-level dating hypotheses, selected excavated phases and generated residential rooms. A fully verified inventory of individual rooms, a building-specific history of later occupation and conservation, and an expert-reviewed edition of the teaching dialogues remain open.

The grove workbench exports an editable model, three matched colour and depth views, and the camera parameters. It accepts a locally generated result for comparison. The modern laser survey requires a redistributable point cloud and registration metadata. The demonstrated grove and campus use authored geometry.

## Measured performance

Edition `00d50471d15cf4df` opens at the populated north entrance of Temple 3. In a fresh Chrome 158 profile on an Apple M5 Pro with hardware Metal, the first walkable frame arrived in 4.21 seconds after 13,586,421 bytes transferred. At medium quality and a 1280 × 633 viewport, six-second foreground samples recorded 60.0 animation frames per second standing and 60.0 walking 25.46 m. The 95th-percentile intervals were 16.8 and 16.7 ms respectively. Adaptive resolution reached 1472 × 727 during the samples. A separate image check confirmed that the optimized characters and masonry rendered in the shipped build.

The browser saved all 130 manifest files (53,178,336 bytes). After clearing its HTTP cache and restarting with networking disabled, the walkable frame arrived in 3.38 seconds with zero transferred bytes and zero failed requests. The visitor moved 4.16 m and the 14-waypoint bathing route initialized.

### Previous student-walk edition

Edition `2cb49d5c64a85bfe` was tested at medium quality in Chrome 158 on an Apple M5 Pro using hardware Metal. At 1280 × 633, DPR 1, the first walkable frame in a fresh profile took 3.85 s and transferred 13,607,706 bytes. Six-second foreground samples measured 49.9 fps standing and 50.4 fps walking 25.54 m on the approach. Both had a 95th-percentile frame interval of 33.4 ms. These figures describe one route and computer.

All 120 edition files (49,398,350 bytes) were cached. After clearing the HTTP cache, quitting Chrome and relaunching with networking disabled, the first walking frame took 3.84 s with zero transferred bytes and zero failed requests. The browser rebuilt the 14-waypoint bathing route and registered 4.11 m of movement. The ZIP also contains the keyboard-accessible photographic comparison and historical campus views.

### Archived comparison edition

Edition `efaefe710556e11d` was measured from the local production preview in a fresh Chrome 158 session on an Apple M5 Pro with hardware-accelerated Metal, at 1280 × 633, device pixel ratio 1 and medium quality. The first walkable frame arrived in 4.22 seconds after 14,014,132 transferred bytes. Six-second samples averaged 47.4 fps while stationary and 50.4 fps while walking. The 95th-percentile frame interval was 33.4 ms in both samples. The complete offline edition contains 90 assets totaling 44,558,147 bytes.

The samples characterize this route and machine. A different presentation laptop, viewport, thermal state or remote host can produce different results.

With network access disabled after saving the edition, the browser reached the walking frame in 4.10 seconds. It rebuilt the 14-waypoint bathing route, opened the lesson and source passage, and displayed the seventh Temple 3 phase. Returning from the section restored the original position with zero measured displacement and the same year, day and dating interpretation. The extracted ZIP also served the application, excavation photograph and manuscript using the Python server in its instructions.
