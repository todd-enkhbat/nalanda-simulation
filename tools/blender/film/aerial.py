"""Share the browser's reduced posed meshes for the high crane shot."""

import json
import random
from functools import lru_cache
from math import cos, pi, sin, tau

import numpy as np
from mathutils import Vector as V
from stage import DATA, LEVEL, ROOT, box, flat, height, key, mesh, obj, surface
from water import sphere


def populate():
    poses = json.loads((ROOT / "apps/world/src/scene/far-residents.json").read_text())
    indices = np.reshape(poses["index"], (-1, 3))
    fabrics = np.asarray(poses["fabric"])[indices[:, 0]] > 0.5

    def vertices(name):
        return [(x, -z, y) for x, y, z in np.reshape(poses[name], (-1, 3)).tolist()]

    @lru_cache(None)
    def posed(pose, phase):
        coords = vertices("seated" if pose == "sit" else "standing")
        m = mesh(pose, coords, indices.tolist(), flat((0.109, 0.045, 0.025)))
        m.materials.append(flat((0.27, 0.08, 0.012)))
        m.polygons.foreach_set("material_index", fabrics.astype(np.int32))
        if pose == "walk":
            body = obj("Stride library", m)
            body.hide_render = True
            body.shape_key_add(name="Still")
            for i, variant in enumerate(["strideA", "strideB"]):
                step = body.shape_key_add(name=variant)
                for v, pt in zip(step.data, vertices(variant)):
                    v.co = pt
                for f in range(-18, 190, 6):
                    key(step, "value", max(0, cos((f + phase * 6) * pi / 12 + i * pi)), f)
        return m

    for a in DATA["class"]:
        if a["role"] == "upadhyaya":
            # The reduced cast has no seats. Use the same supported platform as in the close shot.
            x, h, z, yaw = a["track"][0]
            lift = 0.45
            box(surface("timber"), (x, -z, h - lift * 0.5), (0.88, 0.81, lift), yaw)
        o = obj(a["role"], posed(a["pose"], a["id"] % 4))
        slot = o.material_slots[1]
        slot.link = "OBJECT"
        slot.material = flat(tuple(a["robe"]), 0.93)
        o.scale = (a["height"],) * 3
        for i, (x, h, z, yaw) in enumerate(a["track"]):
            key(o, "location", (x, -z, h), 1 + 6 * i)
            key(o, "rotation_euler", (0, 0, yaw), 1 + 6 * i)
            if a["pose"] != "walk":
                break


def banks():
    # Fringe the exposed edge of the landing, leaving the central path clear.
    rng = random.Random(421)
    reeds = []
    for _ in range(5):
        vs, fs = [], []
        for i in range(145):
            b = rng.random() * tau
            c = V((rng.gauss(0, 0.6), rng.gauss(0, 0.5), -0.06))
            n = len(vs)
            left = V((cos(b), sin(b), 0)) * 0.055
            tip = V((sin(b) * 0.29, cos(b) * 0.29, rng.uniform(0.27, 0.96)))
            vs.extend((c - left, c + left, c + tip))
            fs.append((n, n + 1, n + 2))
        reeds.append(mesh("Bank reeds", vs, fs, flat((rng.uniform(0.05, 0.14), 0.148, 0.032))))
    west = DATA["ponds"][0]
    for _ in range(300):
        y = rng.uniform(-29, 40)
        x = west["x"] + west["w"] * 0.5 + rng.uniform(-1.5, 3.1)
        if abs(y + DATA["route"][0]["z"]) < 5:
            continue
        obj("Bank clump", rng.choice(reeds), (x, y, height(x, y))).rotation_euler.z = rng.random() * tau
    for i in range(650):
        a = rng.uniform(0, tau)
        r = rng.uniform(5, 29)
        x, y = west["x"] + cos(a) * r, -west["z"] + sin(a) * r
        if height(x, y) < LEVEL - 0.1:
            s = rng.uniform(0.08, 0.29)
            obj("Lotus", sphere(flat((0.076, 0.124, 0.017))), (x, y, LEVEL)).scale = (s, s, 0.014)
