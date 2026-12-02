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
(Amal Kumar); leafy_grass (Charlotte Baglioni); weathered_brown_planks (Dimitrios Savva, Rico Cilliers).
Files: apps/world/public/tex/*.jpg (1K maps).

## Elevation

AWS Terrain Tiles (Mapzen terrarium encoding; open data on the Registry of Open Data on AWS), derived from SRTM
and other public DEMs. Tiles z13 x6039–6041 y3504–3505 in apps/world/public/geo. Used only for the land outside the
precinct; SRTM records today's surface.

## People
- Rigged mannequin and walk/idle/talk/interact animations: **Universal Animation Library** by Quaternius,
  CC0 1.0 (https://quaternius.com/packs/universalanimationlibrary.html, via OpenGameArt). Dressed in robes, given a
  face, and extended with seated (cross-legged, low stool), teaching and añjali poses by
  `tools/blender/build_people.py` → `apps/world/public/people/people.glb`.

## Gaussian splats
- Splat rendering: **Spark** (`@sparkjsdev/spark`, MIT, World Labs). Tree and palm canopies near the precinct are
  generated as splats in code (atmosphere, not capture). A captured splat of today's ruins can be dropped into
  `apps/world/public/splats/` (see `scene/Splats.tsx`); none ships, as no openly licensed Nālandā capture exists.

## Animals and type
- Cattle (retinted as zebu), dog, eagle (as black kite), horse: **Farm Animals** and **Animal Pack Vol. 2** by
  Quaternius, CC0 1.0 (OpenGameArt); converted by `tools/blender/build_animals.py`.
- **Noto Sans Siddham**, © The Noto Project Authors, SIL Open Font License 1.1 (`apps/world/public/fonts`).
