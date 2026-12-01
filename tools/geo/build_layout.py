"""
Build data/layout/site-local.json from OpenStreetMap ruin footprints.

Input : data/geo/osm-nalanda-ruins.geojson  (OpenStreetMap contributors, ODbL 1.0)
Output: data/layout/site-local.json         (local metres; origin = Temple 3 candidate;
                                             +x east, +z south; rot = degrees CCW from above)

Identification of each OSM outline with an ASI number is an INFERENCE, recorded per structure
with its reasoning. Run: python3 tools/geo/build_layout.py
"""
import json, math, pathlib

ROOT = pathlib.Path(__file__).resolve().parents[2]
SRC = ROOT / "data/geo/osm-nalanda-ruins.geojson"
OUT = ROOT / "data/layout/site-local.json"
LAT0, LON0 = 25.1357, 85.4436
KY = 111320.0
KX = 111320.0 * math.cos(math.radians(LAT0))

# OSM way -> ASI id, with the reasoning behind each match.
EAST_ROW = "East row of near-identical quadrangles (~74-77 x 51-54 m incl. west stair), south->north order 1, 4, 5, 6, 7, 8, 9, 10 (ASI numbering runs north from Monastery 1; AR 1928-29 Pl. XXXIV shows Monastery 6 directly south of 7; AR 1922-23 Pl. XVIII shows 4 directly north of 1)."
WEST_ROW = "West row facing east across a ~30 m passage (Temples 12, 13, 14 'face the monasteries'; 14 lies north of 13 — Wikipedia, Nalanda mahavihara)."
MATCH = {
    "way/76585105": ("place:monastery-1", "inferred", EAST_ROW + " Southernmost of the row."),
    "way/76585088": ("place:monastery-4", "inferred", EAST_ROW + " Narrower outline (43 m) — only partly exposed."),
    "way/76585092": ("place:monastery-5", "inferred", EAST_ROW),
    "way/76585090": ("place:monastery-6", "inferred", EAST_ROW),
    "way/76585106": ("place:monastery-7", "inferred", EAST_ROW),
    "way/76585093": ("place:monastery-8", "inferred", EAST_ROW),
    "way/76585098": ("place:monastery-9", "inferred", EAST_ROW),
    "way/76585089": ("place:monastery-10", "inferred", EAST_ROW + " Northernmost mapped."),
    "way/76585101": ("place:temple-12", "inferred", WEST_ROW + " Southern of the three."),
    "way/76585095": ("place:temple-13", "inferred", WEST_ROW + " Middle."),
    "way/76585100": ("place:temple-14", "inferred", WEST_ROW + " Northernmost."),
    "way/76585091": ("place:monastery-1a", "inferred", "Overlay of AR 1922-23 Pl. XVIII: Monastery 1A is drawn south-west of Monastery 1, its long axis north-south (plan ~500 x 613 px) with its entrance on the north; this outline is 46 x 51 m, long axis north-south, in the same position. 1A and 1B are the only monasteries not facing west (Wikipedia). See research_notes/overlay_1922-23.md."),
    "way/76585094": ("place:monastery-1b", "inferred", "Overlay of AR 1922-23 Pl. XVIII: Monastery 1B is drawn immediately west of 1A and slightly north of it, long axis north-south (~281 x 425 px); this outline (20 x 32 m) sits west-north-west of the 1A outline. Entrance stair on its north side."),
}
NORTH_FACING = {"place:monastery-1a", "place:monastery-1b"}
# Structures with no OSM outline: positioned relative to the matched ones (conjecture).
UNMAPPED_NOTE = {
    "place:monastery-11": "Not in OSM. Extrapolated one bay (57 m) north of Monastery 10; AR says the 11th is cut by the northern boundary.",
    "place:monastery-12": "Not in OSM, unexcavated. Extrapolated two bays north of Monastery 10.",
    "place:temple-2": "Not in OSM. 'To the east', outside the enclosure (Wikipedia); placed east of Monastery 7 — conjecture.",
    "place:temple-3": "Not in OSM. Two independent estimates agree within ~4 m: (a) AR 1922-23 Pl. XVIII draws the 'main stupa line' west of Monastery 1B, putting the main stupa ~45 m west of 1B's centre; (b) extending the mapped west row of temples (12, 13, 14) south to this latitude gives x ~ -78 m. Position is an estimate; the terrace itself is not mapped.",
}
ASI_QUADRANGLE_LENGTH = 63.0  # measured E-W length without the west stair (Monasteries 1, 7, 9, 10, 11)


def measure(ring):
    xy = [((lo - LON0) * KX, (la - LAT0) * KY) for lo, la in ring[:-1]]
    a2 = cx = cy = 0.0
    for (x1, y1), (x2, y2) in zip(xy, xy[1:] + xy[:1]):
        c = x1 * y2 - x2 * y1
        a2 += c; cx += (x1 + x2) * c; cy += (y1 + y2) * c
    cx /= 3 * a2; cy /= 3 * a2
    best = None
    for (x1, y1), (x2, y2) in zip(xy, xy[1:] + xy[:1]):
        ang = math.atan2(y2 - y1, x2 - x1)
        ca, sa = math.cos(-ang), math.sin(-ang)
        r = [(x * ca - y * sa, x * sa + y * ca) for x, y in xy]
        u0, u1 = min(p[0] for p in r), max(p[0] for p in r)
        v0, v1 = min(p[1] for p in r), max(p[1] for p in r)
        w, h = u1 - u0, v1 - v0
        if best is None or w * h < best[0]:
            # centre of the fitted rectangle, rotated back to map coordinates
            um, vm = (u0 + u1) / 2, (v0 + v1) / 2
            rc = (um * math.cos(ang) - vm * math.sin(ang), um * math.sin(ang) + vm * math.cos(ang))
            best = (w * h, w, h, math.degrees(ang), rc)
    _, w, h, ang, (cx, cy) = best  # use the rectangle centre, not the area centroid
    if h > w:
        w, h, ang = h, w, ang + 90
    ang = ((ang + 90) % 180) - 90  # long-axis angle from east, CCW positive
    return cx, cy, w, h, ang


def main():
    gj = json.loads(SRC.read_text())
    found = {}
    for f in gj["features"]:
        oid = f["properties"]["osm_id"]
        if oid in MATCH:
            found[oid] = measure(f["geometry"]["coordinates"][0])
    ox, oy = found["way/76585091"][0], found["way/76585091"][1]  # origin: centre of Monastery 1A's outline

    structures, by_id = [], {}
    for oid, (pid, cert, why) in MATCH.items():
        cx, cy, L, W, ang = found[oid]
        rot = ang if abs(ang) <= 45 else ang - 90 * (1 if ang > 0 else -1)
        if pid in NORTH_FACING:
            # Model's length runs along the outline's long (N-S) axis, entrance to the north.
            rot = ang - 180 if ang > 0 else ang
        x, z = cx - ox, -(cy - oy)
        if pid.startswith("place:monastery") and L > 70:
            # (the app strips the same ~11.6 m stair when it sizes an unmeasured monastery from this outline)
            # OSM outline includes the west stair; the quadrangle centre sits east of the centroid.
            d = (L - ASI_QUADRANGLE_LENGTH) / 2
            x += d * math.cos(math.radians(rot)); z -= d * math.sin(math.radians(rot))
        s = {"id": pid, "x": round(x, 1), "z": round(z, 1), "rot": round(rot, 1),
             "footprint": {"osm": oid, "length": round(L, 1), "width": round(W, 1)},
             "identification": {"certainty": cert, "reasoning": why}}
        structures.append(s); by_id[pid] = s

    m10, m7 = by_id["place:monastery-10"], by_id["place:monastery-7"]
    m9 = by_id["place:monastery-9"]
    step_x, step_z = m10["x"] - m9["x"], m10["z"] - m9["z"]
    for k, pid in ((1, "place:monastery-11"), (2, "place:monastery-12")):
        structures.append({"id": pid, "x": round(m10["x"] + k * step_x, 1), "z": round(m10["z"] + k * step_z, 1),
                           "rot": m10["rot"], "identification": {"certainty": "conjecture", "reasoning": UNMAPPED_NOTE[pid]}})
    structures.append({"id": "place:temple-2", "x": round(m7["x"] + 95, 1), "z": m7["z"], "rot": m7["rot"],
                       "identification": {"certainty": "conjecture", "reasoning": UNMAPPED_NOTE["place:temple-2"]}})
    # Temple 3: mean of (a) plan overlay (1B centre + 45 m west, +8 m south) and (b) west-row extrapolation
    b = by_id["place:monastery-1b"]
    t12, t13 = by_id["place:temple-12"], by_id["place:temple-13"]
    est_a = (b["x"] - 45, b["z"] + 8)
    slope = (t13["x"] - t12["x"]) / (t13["z"] - t12["z"])
    est_b = (t12["x"] + slope * (est_a[1] - t12["z"]), est_a[1])
    t3 = ((est_a[0] + est_b[0]) / 2, est_a[1])
    print(f"Temple 3 estimates: plan overlay x={est_a[0]:.1f}, west-row line x={est_b[0]:.1f}, z={est_a[1]:.1f}")
    structures.append({"id": "place:temple-3", "x": round(t3[0], 1), "z": round(t3[1], 1), "rot": t12["rot"],
                       "identification": {"certainty": "conjecture", "reasoning": UNMAPPED_NOTE["place:temple-3"]}})

    OUT.write_text(json.dumps({
        "_note": "Generated by tools/geo/build_layout.py from OpenStreetMap footprints (ODbL 1.0). Positions of matched structures come from mapped outlines; which ASI number each outline is remains an inference, recorded per structure.",
        "origin": {"lat": round(oy / KY + LAT0, 6), "lon": round(ox / KX + LON0, 6), "what": "centre of OSM way/76585091 (Monastery 1A)"},
        "structures": structures,
    }, indent=2, ensure_ascii=False) + "\n")
    for s in structures:
        print(f'{s["id"]:22} x={s["x"]:7} z={s["z"]:7} rot={s["rot"]:6}  {s["identification"]["certainty"]}')


if __name__ == "__main__":
    main()
