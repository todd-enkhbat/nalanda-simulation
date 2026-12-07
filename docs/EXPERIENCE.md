# Walk Nālandā — what you can do, and what it rests on

Run: `npm run dev` (from the repo root), open http://127.0.0.1:5199.

## Enter the student day

Open **Student’s journal** to take a bathing cloth, follow the signal to water, attend a lesson and return with a manuscript reading. At each stop, choose the walking directions or travel directly. **Research** opens the sources, dating alternatives, presentation stops and excavation comparison. For the complete rehearsal see [the professor demonstration](PRESENTATION.md).

## Controls
- **Click to walk**: WASD, Shift to run, Space to jump; **F** toggles flight (Space/C up/down); Esc frees the cursor.
- **V** switches first person / third person: in third person you are a novice monk (śrāmaṇera) in ochre robes, with
  the camera over your shoulder (pulled in when a wall is behind you).
- **M** opens the map, drawn on a palm leaf: buildings by their state in the chosen year, the tanks, everyone on
  campus, and you; click a building to walk there.
- **English / Sanskrit** changes labels that have a Sanskrit rendering. The demonstration and methods notes are in English. The manuscript lesson follows the Devanāgarī of its modern printed witness.
- **Room panel** (top left): where you are (cell, verandah, court, shrine, entrance, temple), what the space was for,
  what the excavators recorded there, what is happening now, and what was found there.
- **Artifacts**: replicas of excavated finds on timber stands at their find spots, in the years they existed (the
  Mahāvihāra seal; from the 9th century Devapāla's copper plate, a metal stūpa and bronzes; a Gāhaḍavāla gold coin).
  E or click opens the find report with its source.
- **Quality**: Low / Medium / High, and resolution drops automatically if frames fall.
- **Click / E** on a building → its card: every claim, its evidence, build dates and their basis, "Go there".
- **Click / E** on a person → who they are, what they are doing now, and the source for that activity.
- **Year slider** follows proposed construction intervals, a simplified transition through ruin and burial, and each recorded excavation season. ICOMOS describes a reduced community into later centuries. Its summary leaves the occupied buildings unidentified.
- **Time**: play/pause and speed (1 min/s → 1 h/s); the day follows Yijing's order (below).
- **Season**, **Weather** (auto from the climate model, or override), **Sound**, **Labels**, **Guide**,
  **Reconstruction / Evidence / Plan** views. Evidence view colours every part by certainty.

## The day (Yijing c. 675–685; Xuanzang/Huili)
Last night-watch meditation → dawn gate drum → the ghaṇṭī calls 100–1,000 monks to bathe in the great pools →
forenoon lectures at ~100 pulpits, bathing the Buddha image, Vinaya examination, circumambulation → the meal on low
rattan chairs before the noon drum and conch → study → afternoon lectures across the campus and debate in Temple 3's
forecourt → the precentor's chanting round hall to hall with children carrying incense → evening chanting → first watch
by lamplight → sleep. Water-clock hours are sounded by drum and conch.

Around that frame, the chores and habits the sources describe (each person's card gives the evidence):
- before dawn the lay servants sweep the verandahs; at first light everyone chews **tooth-wood** (Yijing ch. VIII);
  novices sweep "the apartment and the yard" for their teachers before bathing (ch. XXV);
- servants cook at the long brick **hearths** in the courts (ASI) and draw water at the **court well** ("a fine well
  … in a corner of the court" of every larger monastery, ASI), straining it for insects (Yijing), and carry it round
  the cells in pots on their heads;
- **porters from Baragaon** bring head-loads of rice, ghee and oil along the village track in the morning and
  afternoon (Huili: householders bring rice, butter and milk daily);
- after the meal some study at their doors, some **copy palm-leaf manuscripts**, novices **wash robes** at the tank
  steps; in the forenoon and late afternoon monks **walk up and down** on the quiet paths behind the monasteries or
  along the corridors ("they avoid noisy places", Yijing ch. XXIII);
- servants work the **kitchen gardens** behind the monasteries in the afternoon and light the lamps at dusk;
- pilgrims stop at the foot of Temple 3's great stair to **bow** with joined palms.
Most cells hold two: a monk and the pupil who lives with and serves him (Yijing). About 400 people are drawn.

## People as NPCs
The ~40 people nearest you are rigged, animated human bodies made from the CC0 MakeHuman model: real faces with
eyes and brows, hands with fingers, skin with its own detail tinted to each person's colour, and seven builds —
young, adult, old, heavier, a labourer's, an East Asian face for some of the pilgrims from China, and a boy's for
the lay pupils (all men: the monastery and its servants). Each wears the lower robe to the shins and, unless a
working servant, the upper robe over the left shoulder. They are (walking, standing, talking, greeting with joined
palms, sitting cross-legged at lectures and in meditation, on low stools at the meal); everyone further off is a
lighter figure. Their work shows in the body: bent low over a short broom, a pot on the head steadied with one
hand, a palm-leaf book held at the chest on the way to a lecture or open on the lap while listening, a twig of
tooth-wood at the mouth, a stylus and leaf when copying, kneeling at a hearth, the tank steps or a garden bed,
squatting by the well, a clay lamp carried at dusk, bowing at a shrine; elders walk and stand with a stoop, and
lay people have hair where monks and novices are shaven. Build the characters with MPFB2 and the MakeHuman
system assets installed in a private Blender resource folder (`library/private/mpfb/bres`):
`BLENDER_USER_RESOURCES=library/private/mpfb/bres Blender -b -P tools/blender/build_humans.py -- <UAL Godot .glb> apps/world/public/people/people.glb [preview_dir]`
(it runs `build_people.py` first to author the poses on the mannequin, then retargets them).
People keep to the schedule above, and react to you: they turn their heads when you come within ~8 m, greet you
with joined palms and *svāgatam* ("welcome", the greeting Yijing records), step aside instead of being walked
through, face one another when standing together, and gesture while talking. Speech bubbles over the nearest
speakers quote the curriculum (Nāgārjuna, Dignāga, Vasubandhu, the sūtras), the chants Yijing names, or are marked
as lines written for the model; click a person to see the source of what they are saying.

## Land and sky
Near the precinct the ground is levelled round the buildings and swells gently beyond; tanks have the low
embankments of their own dug earth; outside, field parcels with bunds (February crops: analogy). Beyond ~1 km the
land comes from real elevation tiles (SRTM, z11) out to 22 km, so the Rajgir hills stand on the south-west horizon.
Clouds are drawn from the weather model; their shapes are atmosphere.

## What is evidence and what is not
- Buildings: positions from mapped ruin outlines; dimensions from the ASI reports; forms from the ASI plans
  (EC 1919-20 Pl. I–II) and photographs (AR 1926-27 Pl. VI–VII). Each part carries a certainty
  (attested / inferred / analogy / conjecture), visible in Evidence view.
- People: activities and their timing are attested or inferred from Yijing and Xuanzang/Huili; numbers, faces, robes'
  exact colours, and who stands where are illustrative. No named individual is impersonated.
- Subjects at pulpits: the curriculum is attested; which pulpit taught what is illustrative. There were no departments
  by building.
- Weather, trees, ponds other than the one west of Temple 3, grass, sounds: atmosphere.

## Sound
Built the way film and game worlds are (Avatar's soundscape, open-world games): **layered beds** of recorded nature
that cross-fade with the hour, season and weather (dawn chorus, mynas, crickets, monsoon night, rain, wind); **spot
sources placed in 3D** (HRTF) — the evening chanting comes from the court of the nearest monastery where people are
actually chanting, the morning recitation from where they are reciting; **one-shots** at random from the groves
(koel in spring, peafowl at dawn and dusk); a **reverb send** that opens up between walls and closes in the fields;
and a **mix** you control (♪ next to Sound): all, chant & music, nature, and signals (gate drum, conch, the ghaṇṭī
bell at the hours Yijing gives). The music bed is a recorded Sanskrit dhāraṇī in the Siddham chanting tradition.
Recordings are from Wikimedia Commons under free licences (ATTRIBUTION.md).

## Folios
Nineteen palm-leaf folios lie on reading desks across the campus (entrance halls, courts, verandahs, by the temples);
E picks one up, J opens the journal. Each carries a passage from Xuanzang, Huili, Yijing or the excavation reports,
or a line from a text taught here, with its source.

## Surroundings
The tanks and villages round the site come from OpenStreetMap and the satellite map: the long tank west of the temple
row, large tanks north-east and south, and the villages (Baragaon, Bhagwanpur, Kapatia, Nona, Saril Chak and more)
as clusters of mud-walled thatched houses in their groves, with tree lines across the plain to the horizon. Xuanzang
says about 100 villages, Yijing more than 200, supported the monastery; the villages' sites are today's.

## Paths and ground
The ways people walk are drawn as worn earth, and the people walk on them: the avenue between the monastery row and
the temple row, a spur from every entrance and shrine, tracks round the buildings down to the bathing steps of the
tanks and out to Baragaon and Kapatia, and short walking-paths behind the monasteries. Tracks are routed round the
buildings (A* on a 3 m grid) and wander a little where the ground is open. In February the grass is drying in drifts,
with bare earth showing; the tank margins are cracked mud where the water has drawn back. Along walls and paths grow
oleander, jasmine and ākanda; coarse kuśa grass stands in clumps; palāśa trees by the tanks are leafless and in full
orange-red flower (Huili's "kanaka flowers of deep red colour", Butea); mango orchards are planted in rows, and
palmyras line the tank embankments. Water-pots and sandals stand at the cell doors and robes dry on lines in the courts.

## Temple 3
The north stair leads from the paved forecourt to the berm used for circumambulation. The 1926–27 excavation report records modeled images on its stepped side walls. The southeast corner tower preserves the evidence for tiers of figures made in stucco over clay. The repeated niches, their individual carvings, exposed brick colour and reconstructed heights are interpretations. [ASI 1926–27, p. 128](../content/excerpts/asi-ar-1926-27.17.json) · [ASI 1925–26, p. 103](../content/excerpts/asi-ar-1925-26.15.json)

Excavators recorded the foundations of a summit sanctuary with a northern vestibule and a rear image pedestal. The walk completes it with a conjectural low roof. The precise seventh-century summit and its association with Bālāditya’s great vihāra remain open. [ASI 1925–26, pp. 102–103](../content/excerpts/asi-ar-1925-26.13.json) · [Bālāditya attribution](../content/claims/baladitya-great-vihara.height.beal-1884-siyuki-vol2.json)

## Animals
Zebu cattle grazing in the fields, pariah dogs on the avenue, black kites wheeling overhead (CC0 models, atmosphere).

## Light and air
A single atmosphere shader (`scene/AtmosphereEffect.ts`) adds ground mist with a real height profile (thick at
winter dawns, a breath of hearth smoke at dusk), glow toward the sun through haze, light shafts between pillars and
trees, and a grade that cools shadows at dawn and night and warms highlights at the golden hours. GPU particles add
dust motes that glint against the sun, incense smoke before every shrine image (incense offered to the images and
carried in the evening round: Yijing), thicker at the forenoon worship and evening service, and fireflies on
warm-season nights. All of this is atmosphere, driven by the clock and the weather model.

## Canopies and survey captures

Nearby trees have grown branch meshes and alpha-tested leaf sprays. Distant trees use instanced low-detail crowns. Huili describes shaded āmra groves. Individual planting positions and the representation of a flowering palāśa remain interpretive.

A licensed capture can be registered with `apps/world/public/splats/ruins-today.json`. Record the actual acquisition year, source and license alongside its app-relative asset URL. The optional transform aligns the capture to the local site coordinate system. Spark loads the capture in Reconstruction view only for its survey year. See [Attribution](../ATTRIBUTION.md#survey-capture) for the manifest fields.

## Why the reconstruction itself is not splats or a world model
Splats capture what exists today (the ruins) and need on-site photography; world models invent plausible detail with
no link to evidence. Both are useful for the **ruins today** end of the slider (a future step: a phone or drone capture
of the site), but the reconstruction itself has to stay traceable to sources, so it is generated from the claims.

## Depth-guided grove trial

In Research, open **Grove reconstruction trial**. The workbench is a bounded 104 × 78 m planting study with an editable path. Its original blockout is an atmospheric reconstruction. The campus and the modern survey have separate renderers and inputs.

1. Adjust the authored tree height. Use the three fixed viewpoints and **Walk to the edge** to inspect canopy depth and the field boundary.
2. **Export depth-guided input** downloads a ZIP with an editable GLB, a camera manifest and three matched 640 × 360 colour/depth pairs. The PNG depth guides use white for near and black for far. The 16-bit big-endian PGM stores axial camera depth in metres as sample × 110 / 65535. A value of 65535 includes the background. The camera matrices are column-major and the scene uses metres, Y up.
3. To run an external world-generation trial, supply the original blockout and its matched guides to a provider that accepts them, following that provider’s camera and depth conventions. Record the provider, version, prompt, input archive and transformation used. The workbench runs locally. External generation requires a separately configured provider.
4. Register the resulting local SPZ in the workbench. Align scale, rotation and origin with the editable ground, then switch between **Authored grove** and **Generated variant** from each viewpoint. Check motion parallax, crowns extending across the boundary, the footpath clearance, and performance on the presentation laptop. The ground and path remain authored metric geometry. Registration lasts for the open study session.

The viewer uses Spark's local byte loader. [Spark SplatMesh documentation](https://sparkjs.dev/docs/splat-mesh/)
