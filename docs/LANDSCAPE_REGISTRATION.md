# Registering the landscape

The shared origin is the centre of the mapped Monastery 1A, stored in data/layout/site-local.json. For WGS84 longitude λ and latitude φ in degrees, x = (λ − λ₀) × 111320 × cos(φ₀ × π/180) and z = −(φ − φ₀) × 111320. Both axes are metres. Positive x is east and positive z is south. The projection serves this local campus.

Five mapped tanks supply the water surfaces, excavated basins, wet margins and access points. Their modern perimeters are conjectural in inhabited years. ASI locates a pool west of Temple 3 without recording its exact bank. The student walk retains an interpreted basin there.

Baragaon and Kapatia use modern residential ways 115310950 and 115311018. Houses fit inside both the mapped outline and a working core scaled by √0.40 about an interior point, giving 40% of the modern area. This extent, the choice of core and the household arrangement are conjectural. The paths use the same core locations. Other settlements retain their point-based placement.

## Excavation trace

Plate XVIII in the ASI Annual Report 1922–23 records the southern excavations. The trace file records every picked corner in a 541 × 850 working frame. The layout generator restores original pixel centres, applies all six world-file coefficients, and measures the offset between the plan and OSM enclosing-rectangle centres. That offset measures disagreement between datasets. The registration itself uses 1A and 1B as controls. Monastery 4 is a partial exposure. Other buildings have explicit coverage gaps.

The modern imagery check used the 10 m true-colour band of Copernicus Sentinel-2B, 16 February 2024, observation S2B_45RUH_20240216_0_L2A. The crop spans 85.4405–85.446° E and 25.1335–25.141° N. The two rows and surrounding green space are visible. Individual masonry edges are below its resolving power. The OpenAerialMap catalogue returned no covering survey. Plate-based outlines and their comparison to OSM can be inspected under Research → Survey overlay.

## Campus-wide survey

Plate LXXI in ASI Annual Report 1930–31 to 1933–34, part II, extends the map northwards. The digital picks in asi-campus-survey.json use a 1600 × 1182 frame. A least-squares similarity transform registers the plan to the earlier 1A and 1B positions and the mapped Temple 12 centre. It gives 0.395 metres per pixel. Each identification records the distance between the traced body centre and the corresponding OSM enclosing rectangle where available. Those centres can differ even on a perfect registration because the mapped envelopes include entrance steps.

Site 5 occupies the east side of Site 4's bay. The plate gives separate footprints for them, places Site 2 east of the monastery row, and locates Site 11 inside the last mapped bay. It outlines Sites 9–11 schematically. Sites 13 and 14 are mounds on this plan and their modelled footprints still rely on modern mapping. The position of unexcavated Site 12 in the monastery row is conjectural. In Plan view, gold marks the ASI survey and white marks OSM.

[ASI survey, plate LXXI](https://ignca.gov.in/Asi_data/21780.pdf#page=192)

## Verification for the public edition

Edition 92f4f917c3c18b5c passed content validation, TypeScript and all 73 tests. The support check returned zero unsupported parts across all 17 standing models and their ruin states. The navigation check accepted the 680 CE western bathing route with 12 waypoints. In that year, 14 gallery residents reached their upper floors. Across 588 samples taken during their stair journeys, the sampled foot height matched the modelled tread surface.

A fresh offscreen Chrome session opened the public morning walk and followed the lesson to its text references. Both Cleveland Museum scans loaded from the public site and responded to keyboard rotation. The research panel fit 390 px and 1280 px viewports. All 137 public edition files matched the build checksums.

The gallery schedules and cloth behaviour are interpretive. The distant figure uses 498 triangles with seated, standing and blended stride poses baked from the local MakeHuman character. Rebuild the museum delivery copies with the Blender script in tools/blender/build_museum_studies.py followed by tools/compact-museum.ts. The accession records and image rights are in ATTRIBUTION.md.
