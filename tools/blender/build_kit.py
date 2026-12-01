"""
Nālandā architectural kit — reusable detailed pieces, exported as one GLB.

Run (headless):
  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/blender/build_kit.py
Output:
  apps/world/public/kit/nalanda-kit.glb

Conventions (Blender, Z up; the glTF exporter converts to Y up):
  * metres; each piece's origin is at ground/base level, centred on X
  * façade pieces sit on a wall surface at y = 0 and project toward -Y (→ +Z in three.js)
  * material names are the app's surface kinds: brick, stucco, timber, stone

The generator in apps/world places, stretches and certainty-tags these pieces; the pieces are
*forms*, each documented with the evidence it is modelled on (see EVIDENCE below and
docs/ARCHITECTURE.md). Proportions not given by the reports are analogy/conjecture.
"""
import math, pathlib
import bpy, bmesh

ROOT = pathlib.Path(__file__).resolve().parents[2]
OUT = ROOT / "apps/world/public/kit/nalanda-kit.glb"

EVIDENCE = {
    "plinth": "Corbelled/moulded plinths of monastery outer walls (AR 1921-22 Monastery 1B 'corbelled plinth of the old wall face'); profile by analogy.",
    "cornice": "Brick cornices over cell ranges (Site 5 annex) and west-front cornice of Monastery 4 (AR Pl. VII); profile by analogy.",
    "pilaster": "Pilasters on stucco façades of Temple 3 (5th stupa) and its corner towers.",
    "niche": "Tiers of niches holding stucco figures, 1 ft – 2 ft 10 in high (Temple 3 SE corner tower).",
    "door": "Cell doorways with timber lintels (Monastery 8) and corbelling above (Temple 3 Bodhisattva shrine door 'corbelled above 5 ft 6 in').",
    "column": "Rough stone column bases in situ on verandah parapets (Monastery 1A); shaft and bracket form by analogy.",
    "votive": "About fifty votive stupas on the south and west of Temple 3; square moulded base, drum and dome — upper parts conjecture.",
    "towertop": "Corner towers: 'square for most of its height and topped by a circular drum (dome missing)' — dome and finial conjecture.",
    "shikhara": "Curved tower roof inferred by the excavator for Temple 13; profile and ribs by analogy (e.g. Mahabodhi).",
    "eave": "Xuanzang/Huili: 'soaring eaves', 'eaves coloured', 'roofs covered with tiles that reflect the light' (pilgrim rhetoric, inferred); form by analogy.",
    "balustrade": "Xuanzang/Huili: 'balustrades richly adorned' (inferred); turned-baluster form by analogy with Gupta-period reliefs.",
    "turret": "Xuanzang/Huili: 'richly adorned towers and turrets like pointed hill-tops' (rhetoric; conjecture for form and position).",
    "standing": "AR 1926-27 Pl. VII(b): stair of the 5th stupa, Temple 3 — deep pilastered niches with standing Buddha and Bodhisattva figures under trefoil heads, below a dentilled cornice.",
    "votiveround": "Votive stupas on round bases are drawn on the plan of the Main Stupa (EC 1919-20 Pl. II).",
}

MATS = {"brick": (0.55, 0.27, 0.17), "stucco": (0.88, 0.84, 0.76), "timber": (0.35, 0.22, 0.13), "stone": (0.6, 0.58, 0.54),
        "tile": (0.55, 0.25, 0.15), "paint": (0.55, 0.12, 0.08)}


def reset():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    for name, c in MATS.items():
        m = bpy.data.materials.new(name)
        m.diffuse_color = (*c, 1)
        m.use_nodes = True
        m.node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*c, 1)


class Piece:
    def __init__(self, name):
        self.name = name
        self.bm = bmesh.new()
        self.mats = []

    def mi(self, kind):
        if kind not in self.mats:
            self.mats.append(kind)
        return self.mats.index(kind)

    def _tag(self, geom, kind):
        idx = self.mi(kind)
        for f in [g for g in geom if isinstance(g, bmesh.types.BMFace)]:
            f.material_index = idx

    def box(self, x0, x1, y0, y1, z0, z1, kind="brick"):
        r = bmesh.ops.create_cube(self.bm, size=1)
        vs = r["verts"]
        for v in vs:
            v.co.x = x0 if v.co.x < 0 else x1
            v.co.y = y0 if v.co.y < 0 else y1
            v.co.z = z0 if v.co.z < 0 else z1
        self._tag(list({f for v in vs for f in v.link_faces}), kind)

    def cyl(self, r0, r1, z0, z1, x=0, y=0, seg=16, kind="brick", rot=0.0):
        r = bmesh.ops.create_cone(self.bm, cap_ends=True, cap_tris=False, segments=seg, radius1=r0, radius2=r1, depth=z1 - z0)
        for v in r["verts"]:
            if rot:
                c, s = math.cos(rot), math.sin(rot)
                v.co.x, v.co.y = v.co.x * c - v.co.y * s, v.co.x * s + v.co.y * c
            v.co.x += x; v.co.y += y; v.co.z += (z0 + z1) / 2
        self._tag(list({f for v in r["verts"] for f in v.link_faces}), kind)

    def dome(self, rad, z0, x=0, y=0, kind="stucco", squash=1.0, seg=16):
        r = bmesh.ops.create_uvsphere(self.bm, u_segments=seg, v_segments=10, radius=rad)
        kill = [v for v in r["verts"] if v.co.z < -1e-4]
        vs = [v for v in r["verts"] if v.co.z >= -1e-4]
        bmesh.ops.delete(self.bm, geom=kill, context="VERTS")
        for v in vs:
            v.co.z = v.co.z * squash + z0; v.co.x += x; v.co.y += y
        # close the bottom
        vset = set(vs)
        rim = [e for e in self.bm.edges if e.is_boundary and all(v in vset for v in e.verts)]
        if rim:
            bmesh.ops.edgeloop_fill(self.bm, edges=rim)
        self._tag(list({f for v in vs for f in v.link_faces}), kind)

    def lathe(self, profile, seg=20, x=0, y=0, kind="stucco"):
        """Solid of revolution from [(radius, z), ...] bottom→top."""
        rings = []
        for rad, z in profile:
            ring = []
            for i in range(seg):
                a = 2 * math.pi * i / seg
                ring.append(self.bm.verts.new((x + rad * math.cos(a), y + rad * math.sin(a), z)))
            rings.append(ring)
        faces = []
        for a, b in zip(rings, rings[1:]):
            for i in range(seg):
                j = (i + 1) % seg
                faces.append(self.bm.faces.new((a[i], a[j], b[j], b[i])))
        faces.append(self.bm.faces.new(list(reversed(rings[0]))))
        faces.append(self.bm.faces.new(rings[-1]))
        self._tag(faces, kind)

    def finish(self):
        bmesh.ops.recalc_face_normals(self.bm, faces=self.bm.faces)
        me = bpy.data.meshes.new(self.name)
        self.bm.to_mesh(me)
        self.bm.free()
        for k in self.mats:
            me.materials.append(bpy.data.materials[k])
        ob = bpy.data.objects.new(self.name, me)
        ob["evidence"] = EVIDENCE.get(self.name.split("_")[0], "")
        bpy.context.scene.collection.objects.link(ob)
        # flat-ish shading with sharp creases reads best on brick
        for p in me.polygons:
            p.use_smooth = False
        return ob


def plinth():
    """4 m run of corbelled base moulding, 0.95 m high, projecting up to 0.42 m."""
    p = Piece("plinth_4m")
    L = 2.0
    courses = [(0.00, 0.30, 0.42), (0.30, 0.42, 0.34), (0.42, 0.50, 0.26), (0.50, 0.62, 0.30), (0.62, 0.70, 0.20),
               (0.70, 0.82, 0.14), (0.82, 0.95, 0.07)]
    for z0, z1, d in courses:
        p.box(-L, L, -d, 0, z0, z1)
    # half-round torus moulding (the 'kumuda') between 0.50–0.62
    for i in range(4):
        z = 0.50 + 0.03 * i
        p.box(-L, L, -0.30 - 0.04 * math.sin(math.pi * (i + 0.5) / 4), 0, z, z + 0.03)
    return p.finish()


def cornice():
    """4 m run of cornice: string courses, dentil row, drip and parapet; 1.0 m high, base at y=0 wall face."""
    p = Piece("cornice_4m")
    L = 2.0
    p.box(-L, L, -0.08, 0, 0.00, 0.10)
    p.box(-L, L, -0.16, 0, 0.10, 0.20)
    for i in range(16):  # dentils
        x = -L + 0.125 + i * 0.25
        p.box(x - 0.07, x + 0.07, -0.26, 0, 0.20, 0.34)
    p.box(-L, L, -0.12, 0, 0.20, 0.34)
    p.box(-L, L, -0.34, 0, 0.34, 0.46)
    p.box(-L, L, -0.40, 0, 0.46, 0.54)
    p.box(-L, L, -0.20, 0, 0.54, 1.00)  # parapet face
    p.box(-L, L, -0.26, 0, 0.94, 1.02)  # parapet coping
    return p.finish()


def pilaster():
    """Pilaster 0.7 m wide for a 1 m tall unit (stretched in Z by the app), projecting 0.14 m."""
    p = Piece("pilaster")
    p.box(-0.40, 0.40, -0.22, 0, 0.00, 0.10)   # base
    p.box(-0.36, 0.36, -0.18, 0, 0.10, 0.14)
    p.box(-0.30, 0.30, -0.14, 0, 0.14, 0.86)   # shaft
    p.box(-0.24, 0.24, -0.17, 0, 0.30, 0.70)   # raised central fillet
    p.box(-0.36, 0.36, -0.18, 0, 0.86, 0.92)   # capital
    p.box(-0.42, 0.42, -0.24, 0, 0.92, 1.00)
    return p.finish()


def niche():
    """Image niche 1.5 m wide × 2.1 m high with pilasters, a trefoil-ish arch and a seated Buddha in stucco."""
    p = Piece("niche")
    W, H = 0.75, 2.1
    # frame: sill, pilasters, lintel band
    p.box(-W, W, -0.22, 0, 0.0, 0.16, "stucco")
    for sx in (-1, 1):
        p.box(sx * W - 0.16 if sx > 0 else -W, sx * W if sx > 0 else -W + 0.16, -0.20, 0, 0.16, 1.62, "stucco")
        p.box(sx * W - 0.20 if sx > 0 else -W, sx * W if sx > 0 else -W + 0.20, -0.24, 0, 1.56, 1.66, "stucco")
    # arch: stepped corbels forming a pointed trefoil
    steps = [(0.59, 1.66, 1.74), (0.50, 1.74, 1.82), (0.38, 1.82, 1.92), (0.24, 1.92, 2.00), (0.0, 2.00, 2.10)]
    for i, (gap, z0, z1) in enumerate(steps):
        for sx in (-1, 1):
            a, b = (gap, W) if sx > 0 else (-W, -gap)
            p.box(a, b, -0.20, 0, z0, z1, "stucco")
    p.box(-0.18, 0.18, -0.28, 0, 2.02, 2.16, "stucco")  # kirttimukha boss
    # recessed back panel
    p.box(-W + 0.16, W - 0.16, 0.0, 0.06, 0.16, 2.0, "stucco")
    # seated Buddha (dhyana pose): lotus seat, crossed legs, torso, head with usnisa, halo
    p.cyl(0.40, 0.46, 0.16, 0.34, y=-0.10, seg=20, kind="stucco")       # lotus pedestal
    p.box(-0.40, 0.40, -0.30, 0.0, 0.34, 0.54, "stucco")                 # crossed legs
    p.cyl(0.24, 0.20, 0.54, 1.02, y=-0.12, seg=12, kind="stucco")        # torso
    p.box(-0.30, 0.30, -0.16, 0.0, 0.58, 0.86, "stucco")                 # arms/shoulders
    p.dome(0.15, 1.00, y=-0.12, squash=1.9, kind="stucco")               # head
    p.dome(0.07, 1.27, y=-0.12, squash=1.2, kind="stucco")               # usnisa
    p.cyl(0.42, 0.42, 0.95, 0.99, y=0.02, seg=24, kind="stucco", rot=0)  # halo rim (flat ring seen as disc)
    return p.finish()


def door():
    """Cell doorway for a 1.1 m opening in a 0.9 m wall: timber frame and lintel, corbelled relieving courses."""
    p = Piece("door")
    w, h, d = 0.55, 2.0, 0.9
    for sx in (-1, 1):
        x0, x1 = (w, w + 0.14) if sx > 0 else (-w - 0.14, -w)
        p.box(x0, x1, -0.06, d + 0.06, 0, h, "timber")             # jamb post
    p.box(-w - 0.3, w + 0.3, -0.08, d + 0.08, h, h + 0.22, "timber")  # lintel beam
    for i in range(4):  # corbelled courses over the lintel, stepping in
        inset = 0.12 * i
        p.box(-w - 0.3 + inset, w + 0.3 - inset, -0.04, d + 0.04, h + 0.22 + i * 0.11, h + 0.33 + i * 0.11)
    p.box(-w, w, 0.0, 0.08, 0.0, 0.12, "stone")                    # threshold
    return p.finish()


def column():
    """Verandah post above its stone base: octagonal timber shaft and bracket capital; 1 m unit stretched in height."""
    p = Piece("column")
    p.box(-0.17, 0.17, -0.17, 0.17, 0.0, 0.04, "timber")
    p.cyl(0.13, 0.13, 0.04, 0.90, seg=8, kind="timber", rot=math.pi / 8)
    p.box(-0.18, 0.18, -0.18, 0.18, 0.90, 0.94, "timber")
    p.box(-0.55, 0.55, -0.14, 0.14, 0.94, 1.00, "timber")         # bracket
    return p.finish()


def votive():
    """Votive stupa: square moulded plinth 2.2 m, drum, dome, harmika and three-tier chattra (~4.6 m)."""
    p = Piece("votive")
    for z0, z1, s in [(0, 0.25, 1.15), (0.25, 0.35, 1.05), (0.35, 0.95, 0.98), (0.95, 1.05, 1.06), (1.05, 1.15, 0.92)]:
        p.box(-s, s, -s, s, z0, z1, "stucco")
    p.lathe([(0.82, 1.15), (0.86, 1.25), (0.80, 1.30), (0.80, 1.65), (0.86, 1.72), (0.78, 1.78)], kind="stucco")
    p.dome(0.78, 1.78, squash=1.0, kind="stucco", seg=20)
    p.box(-0.26, 0.26, -0.26, 0.26, 2.50, 2.82, "stucco")          # harmika
    p.box(-0.32, 0.32, -0.32, 0.32, 2.82, 2.90, "stucco")
    p.cyl(0.05, 0.05, 2.90, 3.90, seg=6, kind="stucco")            # yasti
    for i, r in enumerate((0.52, 0.42, 0.32)):
        z = 3.10 + i * 0.28
        p.cyl(r, r * 0.7, z, z + 0.08, seg=14, kind="stucco")
    return p.finish()


def towertop():
    """Crown for a 3.2 m square corner tower: moulded cap, circular drum, dome and finial (base at z=0)."""
    p = Piece("towertop")
    for z0, z1, s in [(0, 0.15, 1.75), (0.15, 0.30, 1.85), (0.30, 0.45, 1.70)]:
        p.box(-s, s, -s, s, z0, z1, "stucco")
    p.lathe([(1.45, 0.45), (1.50, 0.58), (1.38, 0.66), (1.38, 1.70), (1.48, 1.80), (1.36, 1.90)], kind="stucco")
    p.dome(1.36, 1.90, squash=0.95, kind="stucco", seg=20)
    p.box(-0.40, 0.40, -0.40, 0.40, 3.18, 3.55, "stucco")
    p.cyl(0.06, 0.06, 3.55, 4.6, seg=6, kind="stucco")
    for i, r in enumerate((0.70, 0.55, 0.40)):
        z = 3.75 + i * 0.3
        p.cyl(r, r * 0.7, z, z + 0.08, seg=14, kind="stucco")
    return p.finish()


def shikhara():
    """Curvilinear tower 10 m square at the base, 16 m high, with offset ribs (rathas) and amalaka."""
    p = Piece("shikhara")
    n = 18
    for i in range(n):
        t0, t1 = i / n, (i + 1) / n
        half = lambda t: 5.0 * (1 - 0.62 * t ** 1.6)
        z0, z1 = 14.0 * t0, 14.0 * t1
        h0 = half(t0)
        # body course
        p.box(-h0, h0, -h0, h0, z0, z1)
        # central ratha (projecting rib) on each face, and string course every third
        rib = h0 * 0.34
        proj = 0.35 if i % 3 else 0.5
        p.box(-rib, rib, -h0 - proj, h0 + proj, z0, z1)
        p.box(-h0 - proj, h0 + proj, -rib, rib, z0, z1)
    top = 5.0 * (1 - 0.62)
    p.box(-top * 0.8, top * 0.8, -top * 0.8, top * 0.8, 14.0, 14.4)
    p.lathe([(0.9, 14.4), (1.6, 14.55), (1.75, 14.8), (1.6, 15.05), (0.9, 15.2)], seg=24, kind="stucco")  # amalaka
    p.lathe([(0.35, 15.2), (0.55, 15.45), (0.30, 15.75), (0.08, 16.0)], seg=12, kind="stucco")           # kalasha
    return p.finish()


def quad_prism(p, pts, kind):
    """Solid from 8 corner points (bottom 4 then top 4, counter-clockwise) — for sloped and battered shapes."""
    vs = [p.bm.verts.new(c) for c in pts]
    b, t = vs[:4], vs[4:]
    faces = [p.bm.faces.new(list(reversed(b))), p.bm.faces.new(t)]
    for i in range(4):
        j = (i + 1) % 4
        faces.append(p.bm.faces.new((b[i], b[j], t[j], t[i])))
    p._tag(faces, kind)


def eave():
    """4 m run of a sloping tiled pent roof with rafters and a painted fascia, hung from a wall at y=0 down
    toward -Y (the court). Top at z=1.0 against the wall, eave edge 2.2 m out at z=0.2."""
    p = Piece("eave_4m")
    L, out, top, low = 2.0, 2.2, 1.0, 0.2
    # tiled surface as overlapping courses (each a thin sloped slab)
    n = 7
    for i in range(n):
        y0, y1 = -out * i / n, -out * (i + 1.15) / n
        z0, z1 = top - (top - low) * i / n, top - (top - low) * (i + 1.15) / n
        quad_prism(p, [(-L, y0, z0), (L, y0, z0), (L, y1, z1), (-L, y1, z1),
                       (-L, y0, z0 + 0.06), (L, y0, z0 + 0.06), (L, y1, z1 + 0.06), (-L, y1, z1 + 0.06)], "tile")
        # tile ribs (rounded cover tiles) every 0.25 m
    for k in range(16):
        x = -L + 0.125 + k * 0.25
        quad_prism(p, [(x - 0.04, 0, top + 0.06), (x + 0.04, 0, top + 0.06), (x + 0.04, -out, low + 0.06), (x - 0.04, -out, low + 0.06),
                       (x - 0.04, 0, top + 0.12), (x + 0.04, 0, top + 0.12), (x + 0.04, -out, low + 0.12), (x - 0.04, -out, low + 0.12)], "tile")
    # rafters under the tiles
    for k in range(9):
        x = -L + 0.25 + k * 0.4375
        quad_prism(p, [(x - 0.05, 0, top - 0.12), (x + 0.05, 0, top - 0.12), (x + 0.05, -out - 0.1, low - 0.14), (x - 0.05, -out - 0.1, low - 0.14),
                       (x - 0.05, 0, top), (x + 0.05, 0, top), (x + 0.05, -out - 0.1, low - 0.02), (x - 0.05, -out - 0.1, low - 0.02)], "timber")
    # painted fascia board along the edge, with a scalloped valance
    p.box(-L, L, -out - 0.14, -out - 0.06, low - 0.30, low + 0.02, "paint")
    for k in range(20):
        x = -L + 0.1 + k * 0.2
        p.box(x - 0.07, x + 0.07, -out - 0.13, -out - 0.07, low - 0.42, low - 0.30, "paint")
    # wall plate
    p.box(-L, L, -0.16, 0, top - 0.25, top - 0.05, "timber")
    return p.finish()


def balustrade():
    """4 m run of carved balustrade 0.9 m high: rail, plinth and turned balusters (lathed)."""
    p = Piece("balustrade_4m")
    L = 2.0
    p.box(-L, L, -0.12, 0.12, 0.0, 0.12, "paint")
    p.box(-L, L, -0.14, 0.14, 0.80, 0.92, "paint")
    for k in range(17):
        x = -L + 0.12 + k * 0.235
        p.lathe([(0.035, 0.12), (0.06, 0.18), (0.035, 0.26), (0.03, 0.42), (0.065, 0.52), (0.03, 0.62), (0.035, 0.74), (0.055, 0.80)],
                seg=8, x=x, y=0, kind="timber")
    for x in (-L + 0.04, 0.0, L - 0.04):
        p.box(x - 0.07, x + 0.07, -0.08, 0.08, 0.0, 1.02, "paint")
        p.dome(0.07, 1.02, x=x, kind="paint", seg=8)
    return p.finish()


def turret():
    """Roof turret ~4 m: open pavilion of four posts on a moulded base, curved pyramidal roof with finial."""
    p = Piece("turret")
    s = 1.4
    p.box(-s - 0.15, s + 0.15, -s - 0.15, s + 0.15, 0, 0.25, "brick")
    p.box(-s, s, -s, s, 0.25, 0.4, "stucco")
    for sx in (-1, 1):
        for sy in (-1, 1):
            p.cyl(0.14, 0.14, 0.4, 2.3, x=sx * (s - 0.2), y=sy * (s - 0.2), seg=8, kind="stucco")
    p.box(-s - 0.1, s + 0.1, -s - 0.1, s + 0.1, 2.3, 2.45, "timber")
    # Indian pavilion roof (phamsana-like): convex tiers stepping in, each with a projecting eave course
    n = 4
    for i in range(n):
        t0, t1 = i / n, (i + 1) / n
        w0 = (s + 0.35) * (1 - t0) ** 0.7 + 0.2
        w1 = (s + 0.35) * (1 - t1) ** 0.7 + 0.2
        z0, z1 = 2.45 + 1.5 * t0, 2.45 + 1.5 * t1
        quad_prism(p, [(-w0, -w0, z0), (w0, -w0, z0), (w0, w0, z0), (-w0, w0, z0),
                       (-w1, -w1, z1 - 0.12), (w1, -w1, z1 - 0.12), (w1, w1, z1 - 0.12), (-w1, w1, z1 - 0.12)], "stucco")
        p.box(-w1 - 0.12, w1 + 0.12, -w1 - 0.12, w1 + 0.12, z1 - 0.12, z1, "brick")
    p.lathe([(0.25, 3.95), (0.42, 4.02), (0.45, 4.12), (0.42, 4.22), (0.25, 4.28)], seg=16, kind="stucco")  # amalaka
    p.lathe([(0.1, 4.28), (0.18, 4.4), (0.1, 4.55), (0.03, 4.75)], seg=10, kind="stucco")
    return p.finish()


def votive_round():
    """Votive stupa on a round moulded base (~2 m dia), drum, dome, harmika, chattra (~3.8 m)."""
    p = Piece("votiveround")
    p.lathe([(1.05, 0.0), (1.05, 0.22), (0.98, 0.28), (0.98, 0.55), (1.08, 0.62), (0.92, 0.72), (0.92, 1.05), (0.98, 1.12), (0.82, 1.2)], seg=24, kind="stucco")
    p.dome(0.8, 1.2, squash=1.0, kind="stucco", seg=20)
    p.box(-0.24, 0.24, -0.24, 0.24, 1.95, 2.25, "stucco")
    p.box(-0.3, 0.3, -0.3, 0.3, 2.25, 2.32, "stucco")
    p.cyl(0.05, 0.05, 2.32, 3.3, seg=6, kind="stucco")
    for i, r in enumerate((0.48, 0.38, 0.28)):
        z = 2.5 + i * 0.26
        p.cyl(r, r * 0.7, z, z + 0.07, seg=14, kind="stucco")
    return p.finish()


def niche_standing():
    """Tall image niche 1.5 m wide × 2.7 m (AR 1926-27 Pl. VII b): heavy pilasters with base and capital blocks,
    deep recess with a trefoil head, standing Buddha on a lotus pedestal with an oval halo."""
    p = Piece("standing")
    W, H = 0.75, 2.7
    for sx in (-1, 1):
        a, b = (W - 0.26, W) if sx > 0 else (-W, -W + 0.26)
        p.box(a - 0.03, b + 0.03, -0.30, 0, 0.0, 0.18, "stucco")      # pilaster base
        p.box(a, b, -0.24, 0, 0.18, 2.25, "stucco")                    # shaft
        p.box(a + 0.06, b - 0.06, -0.27, 0, 0.5, 1.9, "stucco")        # fluted face
        p.box(a - 0.04, b + 0.04, -0.30, 0, 2.25, 2.42, "stucco")      # capital
    p.box(-W - 0.05, W + 0.05, -0.34, 0, 2.42, 2.56, "stucco")         # lintel
    p.box(-W - 0.1, W + 0.1, -0.40, 0, 2.56, 2.7, "stucco")            # cornice
    for k in range(9):                                                 # dentils under the cornice
        x = -W + 0.08 + k * 0.17
        p.box(x - 0.04, x + 0.04, -0.38, -0.30, 2.48, 2.56, "stucco")
    # trefoil head of the recess: corbelled lobes
    for (gap, z0, z1) in [(0.49, 1.95, 2.05), (0.40, 2.05, 2.15), (0.30, 2.15, 2.25), (0.15, 2.25, 2.35), (0.0, 2.35, 2.42)]:
        p.box(gap, W - 0.26, -0.18, 0, z0, z1, "stucco")
        p.box(-W + 0.26, -gap, -0.18, 0, z0, z1, "stucco")
    p.box(-W + 0.26, W - 0.26, 0.0, 0.12, 0.0, 2.42, "stucco")        # back of the recess (deep)
    p.box(-W + 0.26, W - 0.26, -0.24, 0.0, 0.0, 0.12, "stucco")       # sill
    # standing figure: lotus pedestal, robe (tapering), torso, arms, head with usnisa, halo
    p.cyl(0.24, 0.3, 0.12, 0.28, y=-0.06, seg=16, kind="stucco")
    p.cyl(0.24, 0.17, 0.28, 1.15, y=-0.06, seg=14, kind="stucco")
    p.cyl(0.17, 0.2, 1.15, 1.62, y=-0.06, seg=12, kind="stucco")
    p.box(-0.26, -0.18, -0.14, 0.0, 1.05, 1.58, "stucco")
    p.box(0.18, 0.26, -0.18, 0.0, 1.2, 1.58, "stucco")
    p.box(0.12, 0.26, -0.26, -0.12, 1.18, 1.26, "stucco")              # forearm raised (abhaya)
    p.dome(0.12, 1.66, y=-0.06, squash=1.9, kind="stucco")
    p.dome(0.06, 1.86, y=-0.06, squash=1.2, kind="stucco")
    p.cyl(0.33, 0.33, 1.55, 1.6, y=0.1, seg=20, kind="stucco")          # halo rim behind head
    return p.finish()


def main():
    reset()
    for f in (plinth, cornice, pilaster, niche, door, column, votive, towertop, shikhara, eave, balustrade, turret, votive_round, niche_standing):
        ob = f()
        print(f"{ob.name:12} {len(ob.data.polygons):5} faces  mats={[m.name for m in ob.data.materials]}")
    OUT.parent.mkdir(parents=True, exist_ok=True)
    bpy.ops.export_scene.gltf(filepath=str(OUT), export_format="GLB", export_yup=True, export_apply=True,
                              export_extras=True, export_texcoords=False, export_normals=True)
    print("wrote", OUT)


main()
