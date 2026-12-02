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

## Gaussian splats
- Splat rendering: **Spark** (`@sparkjsdev/spark`, MIT, World Labs). Tree and palm canopies near the precinct are
  generated as splats in code (atmosphere, not capture). A captured splat of today's ruins can be dropped into
  `apps/world/public/splats/` (see `scene/Splats.tsx`); none ships, as no openly licensed Nālandā capture exists.

## Animals and type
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
