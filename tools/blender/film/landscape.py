"""Interpretive planting and soil. Only the west pool's general location is attested."""

import random
from math import cos, sin, sqrt, tau

import numpy as np
from mathutils import Vector as V
from motion import breeze
from stage import (
    DATA,
    HEIGHTS,
    LEVEL,
    OUT,
    G,
    box,
    campus,
    flat,
    grid_mesh,
    height,
    material,
    math_node,
    mesh,
    mix,
    node,
    noise,
    obj,
    ramp,
    relief,
    surface,
    wire,
)
from water import ORIGIN


def tree(seed, near=False):
    r = random.Random(seed)
    vs, fs, ids = [], [], []

    def branch(a, b, rad):
        d = (b - a).normalized()
        u = d.orthogonal().normalized()
        v = d.cross(u)
        n = len(vs)
        for pt, width in ((a, rad), (b, rad * 0.63)):
            for i in range(6):
                vs.append(pt + width * (u * cos(i * tau / 6) + v * sin(i * tau / 6)))
        for i in range(6):
            j = (i + 1) % 6
            fs.append((n + i, n + j, n + j + 6, n + i + 6))
            ids.append(0)

    def spray(c, size):
        # Drooping leaflets in loose radial whorls, smaller at the crown edge.
        for j in range(29 if near else 14):
            a = r.random() * tau
            d = V((cos(a), sin(a), r.uniform(-0.84, 1)))
            pt = c + d * r.uniform(0.02, size)
            length = r.uniform(0.17, 0.4) if near else r.uniform(0.38, 0.84)
            side = V((-sin(a), cos(a), r.uniform(-0.6, 0.6))) * length * 0.43
            mid = pt + d * length
            tip = mid + d * length - V((0, 0, length * r.random()))
            n = len(vs)
            vs.extend((pt, mid - side, tip, mid + side, mid + V((0, 0, 0.08))))
            fs.extend([(n + i, n + (i + 1) % 4, n + 4) for i in range(4)])
            ids.extend([r.choice([1, 1, 2, 2, 3])] * 4)

    base = V((0, 0, -0.24))
    trunk = V((r.uniform(-0.4, 0.4), r.uniform(-0.4, 0.4), r.uniform(2.2, 3.9)))
    branch(base, trunk, 0.45)
    for j in range(10):
        a = (j + r.random()) * tau / 10
        d = V((cos(a), sin(a), r.uniform(0.33, 1.48)))
        fork = trunk + d * r.uniform(1.35, 2.45)
        branch(trunk.lerp(base, r.random() * 0.37), fork, 0.192)
        for k in range(5):
            b = a + r.uniform(-1.2, 1.2)
            tip = fork + V((cos(b), sin(b), r.uniform(-0.28, 1.55))) * r.uniform(1.25, 2.4)
            branch(fork, tip, 0.085)
            for _ in range(7 if near else 4):
                q = tip + V((r.gauss(0, 0.59), r.gauss(0, 0.59), r.gauss(0, 0.49)))
                if near:
                    branch(tip, q, 0.025)
                spray(q, 0.78)
    m = mesh("Mango canopy", vs, fs, flat((0.057, 0.027, 0.012)))
    for tone in [(0.023, 0.069, 0.012), (0.085, 0.157, 0.018), (0.17, 0.256, 0.035)]:
        mat, t, p = material("Leaf", tone, 0.42)
        wire(t, 0.11, p, "Sheen Weight")
        trans = node(t, "BsdfTranslucent")
        wire(t, (*tone, 1), trans, 0)
        mix_bsdf = node(t, "MixShader")
        wire(t, 0.36, mix_bsdf, 0)
        wire(t, p.outputs[0], mix_bsdf, 1)
        wire(t, trans.outputs[0], mix_bsdf, 2)
        wire(t, mix_bsdf.outputs[0], t.nodes["Material Output"], 0)
        m.materials.append(mat)
    m.polygons.foreach_set("material_index", np.array(ids, dtype=np.int32))
    return m


def field(shot):
    grid = HEIGHTS
    n, spacing = G["n"], G["spacing"]
    x0, z0 = G["x0"], G["z0"]
    vs = [(x0 + i * spacing, -z0 - j * spacing, float(grid[j, i])) for j in range(n) for i in range(n)]
    holes = set()
    for b in DATA["buildings"]:
        well = (b.get("plan") or {}).get("well")
        if well and b["state"] in ("standing", "ruin"):
            from stage import local
            point = local(b, well["x"], -well["z"], 0)
            for dx in (-1,0,1):
                for dz in (-1,0,1):
                    holes.add((int((point.x+dx-x0)/spacing),int((-point.y+dz-z0)/spacing)))
    fs = [
        f
        for j in range(n - 1)
        for i in range(n - 1)
        if (i,j) not in holes
        for k in (j * n + i,)
        for f in ((k, k + n, k + 1), (k + 1, k + n, k + n + 1))
    ]
    m, t, p = material("Rain-fed earth", (0.16, 0.21, 0.028))
    earth = ramp(t, noise(t, 0.082), (0.029, 0.055, 0.011), (0.26, 0.26, 0.053), 0.29, 0.71)
    fleck = ramp(t, noise(t, 1.4), (0.26, 0.29, 0.14), (1, 0.95, 0.65))
    height_z = node(t, "SeparateXYZ")
    wire(t, node(t, "NewGeometry").outputs[0], height_z, 0)
    edge = ramp(t, math_node(t, "ADD", height_z.outputs[2], 0.25), (0, 0, 0), (1, 1, 1), 0.05, 0.32)
    tint = mix(t, edge, (0.112, 0.066, 0.028, 1), mix(t, 1, earth, fleck, "MULTIPLY"))
    terrain = mesh("Terrain", vs, fs, m)
    if shot == 6:
        fields = np.fromfile(OUT / "fields.f32", dtype="<f4")
        parcel = terrain.attributes.new("parcel", "FLOAT", "POINT")
        parcel.data.foreach_set("value", fields)
        brightness = node(t, "Attribute", attribute_name="parcel").outputs["Fac"]
        tint = mix(t, 1, tint, brightness, "MULTIPLY")
    wire(t, tint, p, 0)
    relief(t, p, noise(t, 7), 0.033)
    obj("Terrain", terrain)
    for path in DATA["paths"]:
        pts = path["pts"]
        for (x, z), (xx, zz) in zip(pts, pts[1:]):
            a, b = V((x, -z)), V((xx, -zz))
            d = (b - a).normalized()
            side = V((-d.y, d.x))

            def point(u, v):
                c = a.lerp(b, u)
                w = path["w"] * (1 + 0.21 * sin(c.x * 3 + c.y) + 0.09 * sin(c.x * 6 + c.y * 5))
                p = c + side * (v - 0.5) * w
                return (p.x, p.y, height(p.x, p.y) + 0.024 - 0.082 * (abs(v - 0.5) * 2) ** 8)

            if (b - a).length > 0.01:
                obj(
                    "Track",
                    grid_mesh("Earth", max(3, int((b - a).length * 3) + 1), 10, point, surface("soil")),
                )


def grasses(x, y, rng):
    vs, fs = [], []
    for _ in range(450):
        a = rng.random() * tau
        r = rng.random() * 2.3
        pt = V((r * cos(a), r * sin(a), -0.07))
        stem = rng.uniform(0.16, 0.54) * (1 - 0.19 * r)
        for j in range(4):
            b = rng.random() * tau
            d = V((cos(b), sin(b), 0))
            w = V((-sin(b), cos(b), 0)) * 0.018
            top = pt + d * stem * 0.27 + V((0, 0, stem * 0.76))
            end = top + d * stem * 0.46 + V((0, 0, rng.uniform(-0.14, 0.13)))
            n = len(vs)
            vs.extend((pt - w, pt + w, top + w * 0.52, top - w * 0.52, end))
            fs.extend(((n, n + 1, n + 2, n + 3), (n + 3, n + 2, n + 4)))
    return mesh("Sedge", vs, fs, flat((0.108, 0.19, 0.023)))


def landscape(shot):
    keep = {
        1: {"temple-3"},
        2: {"temple-3", "monastery-1", "monastery-1b", "monastery-1a"},
        3: {"temple-3", "monastery-1", "monastery-4", "monastery-1b", "temple-12"},
        4: {"monastery-4"},
        5: {"monastery-4"},
    }
    campus(keep.get(shot))
    if shot in (4, 5):
        if shot == 4:
            box(surface("soil"), (72, 93, -0.2), (28, 64, 0.4))
            for i in range(5):
                obj("Beyond the gate", tree(i), (67, 81 + i * 6, 0))
        return
    if shot != 1:
        field(shot)
    rng = random.Random(821)
    forest = [tree(i, i < 2) for i in range(7)]
    tuft = grasses(0, 0, rng)
    for x, h, z in DATA["groves"]:
        y = -z
        dist = sqrt((x + 124) ** 2 + (y - 29) ** 2)
        if shot == 1 and dist > 60:
            continue
        if shot != 6 and dist > 280:
            continue
        if dist > 180 and rng.random() > 0.35 + 0.29 * sin(x * 0.065) * cos(y * 0.072):
            continue
        if -135 < x < -84 and abs(y - ORIGIN.y - (x - ORIGIN.x) * 0.106) < 7:
            continue
        a = rng.uniform(0.56, 1.4)
        idx = rng.randrange(2) if dist < 52 else rng.randrange(2, 7)
        o = obj("Grove", forest[idx], (x, y, h))
        o.rotation_euler.z = rng.random() * tau
        o.scale = (a, a, a * rng.uniform(0.81, 1.27))
        if dist < 64 and shot in (2, 3):
            breeze(o, 0.013, x * 0.3 + y * 0.04)
        if dist < 60:
            for _ in range(5):
                u, v = x + rng.gauss(0, 1.5), y + rng.gauss(0, 1.5)
                obj("Grass", tuft, (u, v, height(u, v))).rotation_euler.z = rng.random() * tau
    if shot in (2, 3):
        for i in range(140):
            x, y = rng.uniform(-125, -120), rng.uniform(-31, 39)
            obj("Wet bank", tuft, (x, y, height(x, y))).rotation_euler.z = rng.random() * tau
    if shot == 3:
        for _ in range(860):
            x, y = rng.uniform(-119, -88), rng.uniform(28, 72)
            if abs(y - 45.83 - 0.857 * (x + 114.5)) < 2.4:
                continue
            o = obj("Undergrowth", tuft, (x, y, height(x, y)))
            o.scale = (rng.uniform(0.47, 1.1),) * 2 + (rng.uniform(0.3, 1.3),)
            o.rotation_euler.z = rng.random() * tau
        for p, q in zip(DATA["route"][3:9], DATA["route"][4:10]):
            a, b = V((p["x"], -p["z"])), V((q["x"], -q["z"]))
            d = (b - a).normalized()
            for i in range(95):
                side = rng.choice([-1, 1])
                at = a.lerp(b, rng.random()) + V((d.y, -d.x)) * side * rng.uniform(1.58, 5.0)
                o = obj("Path verge", tuft, (at.x, at.y, height(*at)))
                o.scale = (rng.uniform(0.16, 0.44),) * 2 + (rng.uniform(0.22, 1),)
                o.rotation_euler.z = rng.random() * tau
    if shot == 6:
        for pd in DATA["ponds"][1:]:
            x, y = pd["x"], -pd["z"]
            box(flat((0.019, 0.076, 0.068), 0.13), (x, y, LEVEL - 0.34), (pd["w"], pd["d"], 0.68))
