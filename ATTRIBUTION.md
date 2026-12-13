# Attribution

## Map data

Building footprints in `data/geo/osm-nalanda-ruins.geojson`, and the positions derived from them in
`data/layout/site-local.json`, come from **© OpenStreetMap contributors**, available under the
[Open Database License (ODbL) 1.0](https://opendatacommons.org/licenses/odbl/). Retrieved 2026-12-01
via the Overpass API. Derived layout data is shared under the same licence.

## Historical sources

Every fact in `content/` cites its source in `content/sources/`. Archaeological Survey of India
reports and plates (1915–1938) and the 19th-century translations of Xuanzang, Huili and Yijing are
public domain (ASI volumes after 1926: public domain in India; US status unverified). Scans of
copyrighted works are kept out of this repository.

## Photo-scanned materials (CC0)

From Poly Haven (polyhaven.com), CC0 — no attribution required, credited with thanks:
medieval_red_brick (Rob Tuytel); worn_brick_floor, patterned_clay_plaster, clay_plaster, clay_roof_tiles_02
(Amal Kumar); leafy_grass and dirt (Charlotte Baglioni); dry_ground_01 (Rob Tuytel); weathered_brown_planks
(Dimitrios Savva, Rico Cilliers).
Files: apps/world/public/tex/*.jpg (1K maps).

## Elevation

AWS Terrain Tiles (Mapzen terrarium encoding; open data on the Registry of Open Data on AWS), derived from SRTM
and other public DEMs. Tiles z13 x6039–6041 y3504–3505 in apps/world/public/geo. Used only for the land outside the
precinct; SRTM records today's surface.

## People
- Bodies, faces, skin textures (young/middle-aged dark-skinned male, young Asian male), eyes, eyebrows and short
  hair: **MakeHuman** base mesh and system assets, CC0 1.0 (Data Collection AB, Joel Palmius, Jonas Hauquier;
  https://static.makehumancommunity.org/assets/assetpacks/makehuman_system_assets.html), generated with **MPFB2**
  2.0.18 (MakeHuman plugin for Blender, GPL-3.0 tool, extensions.blender.org; its output is CC0) and the
  game-engine skeleton.
- Walk/idle/talk/interact/kneel/crouch animations: **Universal Animation Library** by Quaternius, CC0 1.0
  (https://quaternius.com/packs/universalanimationlibrary.html, via OpenGameArt), extended with seated, teaching,
  añjali and daily-life poses on its mannequin by `tools/blender/build_people.py`, then retargeted onto the
  MakeHuman bodies, dressed in robes and given props by `tools/blender/build_humans.py` →
  `apps/world/public/people/people.glb`.

## Buddha images (museum scans, CC0)
The images in the niches are 3D scans released CC0 by the [Cleveland Museum of Art Open Access](https://openaccess-api.clevelandart.org/), reduced for the web by `tools/blender/build_images.py` → `apps/world/public/sculpture/images.glb`:
- seated: *Buddha Calling on Earth to Witness*, Northeastern India, Bihar, Tetravan, Pāla period, 800s, chloritic schist — accession 1935.146 ([object page](https://clevelandart.org/art/1935.146));
- standing: *Standing Buddha*, India, Kashmir, c. 900, brass — accession 1966.30 ([object page](https://clevelandart.org/art/1966.30)).
Neither comes from Nālandā itself. They stand in, by analogy, for the stucco and stone images recorded in its niches; in façade niches they are finished as lime stucco, keeping the scanned carving.

## Trees and garden vegetation

Nearby broadleaf trees use Daniel Greenheck’s [EZ-Tree](https://github.com/dgreenheck/ez-tree) (MIT), with locally adjusted crown forms, branch habit and seasonal colours. The mango leaf card is an original drawing based on the narrow, oblong-lanceolate shape in [Kew’s botanical description](https://powo.science.kew.org/taxon/urn%3Alsid%3Aipni.org%3Anames%3A69913-1/general-information). Other leaf cards use illustrative library shapes. The wet-bank grass clumps and blue water-lily flower and leaf meshes are original procedural geometry. Banyan root columns connect sampled spreading branches to local ground heights. Planting density, exact beds and seasonal colour transitions are reconstructions. For the historical description of the groves, see `excerpt:beal-1911-life.11` and its dated landscape claim.

## Survey capture

[Spark](https://sparkjs.dev/) by World Labs (MIT) displays an optional, dated survey capture. A local registration file at `public/splats/ruins-today.json` must give its asset URL relative to the app, integer `surveyYear`, `source` and `license`. Optional position in metres, rotationY in degrees and uniform scale align it with the scene. Display is restricted to the survey year in Reconstruction view. The Temple 3 derivative is licensed [CC BY-SA 4.0](https://creativecommons.org/licenses/by-sa/4.0/). Its [90 photographic credits](apps/world/public/splats/temple3-today.credits.json) identify the individual creators, licences and Commons files. Changes comprise photogrammetric registration, Gaussian training, pruning, rotation and compression. Earlier BY-SA licences permit later versions with the same licence elements under [2.0 §4b](https://creativecommons.org/licenses/by-sa/2.0/legalcode.en), [2.5 §4b](https://creativecommons.org/licenses/by-sa/2.5/legalcode.en) and [3.0 §4b](https://creativecommons.org/licenses/by-sa/3.0/legalcode.en).

## Production derivatives

The asset build retains source GLBs and texture plates in the project. It uses [glTF Transform](https://gltf-transform.dev/) and [meshoptimizer](https://github.com/zeux/meshoptimizer) to compress the delivery copy of the student and crowd rig and checks its animation, node, material and joint names after decoding. Production JPEG derivatives use [sharp](https://sharp.pixelplumbing.com/). [Recast Navigation](https://github.com/isaac-mason/recast-navigation-js) supplies the WebAssembly navigation pilot on the western bathing track.

## Animals and type
- Interface type: **EB Garamond** (Georg Duffner and Octavio Pardo, SIL Open Font License 1.1; `apps/world/public/fonts/OFL-EBGaramond.txt`).
- Cattle (retinted as zebu), dog, eagle (as black kite), horse: **Farm Animals** and **Animal Pack Vol. 2** by
  Quaternius, CC0 1.0 (OpenGameArt); converted by `tools/blender/build_animals.py`.
- **Noto Sans Siddham**, © The Noto Project Authors, SIL Open Font License 1.1 (`apps/world/public/fonts`).

## Sound recordings (Wikimedia Commons; converted to MP3, some excerpted: `apps/world/public/audio`)
- `night-monsoon.mp3` — 2013-07-24 00-19-04hrs Chiang Mai Chang Khien rain animal sounds night time.ogg — Takeaway — CC BY-SA 3.0 — https://commons.wikimedia.org/wiki/File%3A2013-07-24_00-19-04hrs_Chiang_Mai_Chang_Khien_rain_animal_sounds_night_time.ogg
- `myna.mp3` — Acridotheres tristis - Common Myna XC508591.mp3 — James Ray — CC BY-SA 4.0 — https://commons.wikimedia.org/wiki/File%3AAcridotheres_tristis_-_Common_Myna_XC508591.mp3
- `chant-patimokkha.mp3 (excerpt)` — Bhikkhu Pāṭimokkha Pali.ogg — พระวินัยธร — CC BY 3.0 — https://commons.wikimedia.org/wiki/File%3ABhikkhu_P%C4%81%E1%B9%ADimokkha_Pali.ogg
- `koel.mp3` — Eudynamys scolopaceus - Asian Koel XC476378.mp3 — Manoj Karingamadathil — CC BY-SA 4.0 — https://commons.wikimedia.org/wiki/File%3AEudynamys_scolopaceus_-_Asian_Koel_XC476378.mp3
- `(not used)` — Field cricket unedited.ogg — Thatcher — CC BY-SA 3.0 — https://commons.wikimedia.org/wiki/File%3AField_cricket_unedited.ogg
- `chant-piritha.mp3 (excerpt)` — Maha Piritha (Buddhist chant).ogg — Freemen2342 — CC BY-SA 4.0 — https://commons.wikimedia.org/wiki/File%3AMaha_Piritha_%28Buddhist_chant%29.ogg
- `peafowl.mp3` — Pavo cristatus (call).ogg — Ke4roh — Public domain — https://commons.wikimedia.org/wiki/File%3APavo_cristatus_%28call%29.ogg
- `rain.mp3` — Rain on leaves (Gravity Sound).wav — Gravity Sound — CC BY 4.0 — https://commons.wikimedia.org/wiki/File%3ARain_on_leaves_%28Gravity_Sound%29.wav
- `crickets.mp3` — Ringing cricket winding down.ogg — Jidanni — CC BY-SA 4.0 — https://commons.wikimedia.org/wiki/File%3ARinging_cricket_winding_down.ogg
- `birds-leaves.mp3` — Singing birds, thunder and rustling leaves.oga — Malenki — CC BY-SA 3.0 — https://commons.wikimedia.org/wiki/File%3ASinging_birds%2C_thunder_and_rustling_leaves.oga
- `bell.mp3` — Tibetan Singing Bowl hit 11inch.flac — דג בלי מלח — CC BY-SA 4.0 — https://commons.wikimedia.org/wiki/File%3ATibetan_Singing_Bowl_hit_11inch.flac
- `chant-dharani.mp3` — Usnidha Sitatapatra dharani, Siddham chant and Buddhist Sanskrit mantra chant 420 590.ogg — Ven Chan Master Hsuan Hua — CC BY-SA 3.0 — https://commons.wikimedia.org/wiki/File%3AUsnidha_Sitatapatra_dharani%2C_Siddham_chant_and_Buddhist_Sanskrit_mantra_chant_420_590.ogg

### Monastery 4 excavation photograph

The excavation viewer reproduces the lower-right panel of Plate IX in the *Annual Report of the Archaeological Survey of India, 1923–24*, edited by John Marshall (Government of India, Calcutta, 1926). The crop retains the original caption beneath the photograph and is encoded as WebP. It comes from the public Internet Archive scan, item `dli.ministry.09383`, PDF leaf 270. The 1926 government publication is in the public domain in India and the US. [Original plate](https://archive.org/download/dli.ministry.09383/15274.21752.pdf#page=270) · [India, government works term](https://copyright.gov.in/Copyright_Act_1957/chapter_v.html)

### Pāla manuscript comparison

The manuscript room uses both full-leaf views of Met object 74903, images DP156752 and DP156753. The local WebP copies are resized from the museum photographs. The small tabletop image is a crop of DP156752. The image named 36bR2_61E in the museum record is an enlarged painting detail. All three museum images are public domain. The study room’s limewash texture derives from the credited Poly Haven clay plaster, lightened and converted to WebP. The shelving, bundles and geometry are project-authored interpretations. [Official object metadata and image list](https://collectionapi.metmuseum.org/public/collection/v1/objects/74903)

The manuscript viewer uses the Metropolitan Museum of Art’s public-domain photograph of *Leaves from an Ashtasahasrika Prajnaparamita Sutra*, Mahavihara Master, early twelfth century, West Bengal or Bangladesh, accession 2001.445c. Purchase, Lila Acheson Wallace Gift, 2001. The local JPEG is the original image supplied by the Met Collection API. The viewer uses it as a regional comparison. [Collection record](https://www.metmuseum.org/art/collection/search/74903) · [Official object metadata](https://collectionapi.metmuseum.org/public/collection/v1/objects/74903)

### Landscape and museum studies

The tank and residential boundaries derive from OpenStreetMap contributors (ODbL 1.0, snapshots in data/geo). The building traces in data/geo/plates derive from ASI Annual Report 1922–23, plate XVIII. The regional cross-check used modified Copernicus Sentinel data (2024), Sentinel-2B observation S2B_45RUH_20240216_0_L2A, 16 February 2024. The satellite image is not distributed with the world.

Cleveland Museum of Art, John L. Severance Fund. [Miniature Votive Stupa, 1982.132](https://www.clevelandart.org/art/1982.132) and [Portable Buddhist Temple, 1971.167](https://www.clevelandart.org/art/1971.167). Photographs and 3D scans are CC0. Rebuild the centred, reduced inspection models with tools/blender/build_museum_studies.py. The distant residents use reduced posed geometry from the credited MakeHuman character and animation assets above.

Additional survey reference for the campus footprint observations: Archaeological Survey of India, Annual Report 1930–31 to 1933–34, part II, plate LXXI. The edition contains our traced coordinates and links to the published plate.

## Study photographs and models

The [machine-readable image catalogue](apps/world/src/study/collection.json) lists the title, creator or museum credit, source page, image URL and licence link for every comparison. Each photograph carries its own terms. The optional local copies are resized, orientation-corrected WebP derivatives distributed under each image's listed licence. Photographs marked CC BY-SA retain that same licence. The credits accompany each enlarged image in Study. Wikimedia Commons and the Cleveland Museum of Art host the originals. The scan links lead to the museum’s 3D viewers.

The detailed sculpture study uses the existing source models of [1935.146](https://www.clevelandart.org/art/1935.146) and [1966.30](https://www.clevelandart.org/art/1966.30), Cleveland Museum of Art, CC0. Textures on the modeled folios use the public-domain Met 2001.445c image credited above. The study photographs are visual comparisons and are excluded from the rendered film.

### Walk cycles in the manuscript journey and the nearby crowd

The data used in this project was obtained from mocap.cs.cmu.edu. The database was created with funding from NSF EIA-0196217.

The [CMU Graphics Lab Motion Capture Database](https://mocap.cs.cmu.edu/) supplied subject 07, walking takes 01 and 02. The application uses reduced cycle curves for leg animation. It does not bundle the source recordings. These modern performances are animation references only. The photographed manuscript is credited above under Met accession 2001.445c.
