# Overlay: ASI AR 1922-23 Plate XVIII on OpenStreetMap outlines (2026-12-01)

Goal: decide which OSM ruin outlines at the south end are Monastery 1A, 1B and Temple 3.

## Control points (plate pixels on the 1764 × 2770 archive.org scan, x right / y down)

Picked by eye on a 20-px grid drawn over the scan; estimated pick error ±15 px (~±1 m).

| Feature | Plate px (centre) | Plate extent | Mapped (OSM) outline |
|---|---|---|---|
| Monastery 1A | (852, 2188) | ~500 × 613 px, long axis N-S, entrance on north | way/76585091, 46 × 51 m, long axis N-S |
| Monastery 1B | (462, 2075) | ~281 × 425 px, long axis N-S, entrance stair on north; west of 1A, ~113 px north | way/76585094, 20 × 32 m, long axis N-S; west-north-west of 1A |
| Monastery 1 (check only) | (1270, 1525) — least certain pick: several strata drawn with dashed outlines | ~670 × 680 px | way/76585105 |

## Fit (similarity transform from 1A and 1B)

- Scale 0.0757 m/px (≈ 4.0 px per foot). At this scale 1A ≈ 38 × 46 m and 1B ≈ 21 × 32 m — consistent with the outlines.
- Rotation: the plan's "up" points **8.2° east of true north**. The plate's printed north arrow tilts by about the same amount — an independent check, and the same ~7.5° "twist" seen in every mapped monastery.
- **Independent check**: Monastery 1 predicted 11.6 m from its mapped centre. Likely mostly pick error on Monastery 1 (dashed multi-stratum outline), but it bounds the precision: treat positions from this overlay as ±10 m.
- The plate's printed scale bar (labels read "10 5 0 10 … 60 feet", ≈5.3 px/ft) disagrees with the fitted 4.0 px/ft; the bar's labels are hard to read in the scan, so it was not used.

## Conclusions

1. way/76585091 = **Monastery 1A** (previously guessed as Temple 3). Shape, size, orientation and position all agree.
2. way/76585094 = **Monastery 1B**.
3. **Temple 3 is not mapped in OSM.** The plate's "MAIN STUPA LINE" runs west of 1B, putting the main stupa ~45 m west of 1B's centre (x ≈ −73 m). Extending the mapped west row of temples (12, 13, 14) south gives x ≈ −81.5 m. Used the mean (−77.3, −4.7); certainty stays *conjecture*.
4. Monastery 1A's north-east corner overlaps Monastery 1's south-west corner by ~5 × 10 m in the model; the plate shows them touching. Within the ±4 m tracing error of the OSM outlines plus the ASI-vs-outline size difference; not resolved.

## Files

- World file: `data/geo/plates/ar-1922-23_p336.jgw` (EPSG:4326). Put it next to the scan (`library/private/plates/ar-1922-23_p336.jpg`, already done locally) and QGIS opens the plan in place over the map.
- Layout: `tools/geo/build_layout.py` → `data/layout/site-local.json`.

## To improve

- Add a third control point that is certain on both plan and map (e.g. Monastery 4's west wall) and fit an affine transform with residuals.
- Overlay EC 1919-20 Pl. II (Temple 3) once Temple 3's terrace can be located on imagery.
