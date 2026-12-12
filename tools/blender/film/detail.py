"""Camera-scale details. Locations are illustrative, using the app's paths and plan."""

import random
from math import atan2, cos, pi, radians, sin, tau

from mathutils import Vector as V
from motion import breeze
from stage import (
    SCHOOL,
    S,
    box,
    flat,
    grid_mesh,
    height,
    key,
    local,
    material,
    mesh,
    node,
    noise,
    obj,
    relief,
    surface,
    wire,
)
from water import sphere


def sunlit_air(centre, size, density):
    m, t, surf = material("Damp air", (0.8, 0.74, 0.56))
    t.nodes.remove(surf)
    scatter = node(t, "VolumeScatter")
    wire(t, density, scatter, "Density")
    wire(t, 0.53, scatter, "Anisotropy")
    wire(t, (1, 0.93, 0.85, 1), scatter, "Color")
    wire(t, scatter.outputs[0], t.nodes["Material Output"], "Volume")
    box(m, centre, size)
    S.cycles.volume_bounces = 0


def trail(a, d, side):
    rng = random.Random(953)

    def leaf(u, v):
        x = (u - 0.5) * 0.188
        y = (v - 0.5) * 0.05 * (0.002 + sin(u * pi)) ** 0.86
        return (x, y, 0.016 * (u - 0.37) ** 2 + 0.19 * abs(y) + 0.001)

    litter = [
        grid_mesh("Fallen leaf", 10, 3, leaf, flat(c, 0.28))
        for c in [(0.32, 0.123, 0.021), (0.107, 0.055, 0.006), (0.39, 0.22, 0.049), (0.117, 0.147, 0.011)]
    ]
    pebble = sphere(flat((0.109, 0.062, 0.032), 0.45))
    for _ in range(1200):
        t = rng.uniform(-2, 16)
        edge = rng.choice([-1, 1]) * min(2.3, abs(rng.gauss(1.4, 0.54)))
        p = a + d * t + side * edge
        p.z = height(p.x, p.y) + (0.029 if abs(edge) < 1.25 else 0.006)
        if rng.random() < 0.59:
            o = obj("Gravel", pebble, p)
            q = rng.uniform(0.008, 0.032)
            o.scale = (q, q * 0.66, q * 0.5)
        else:
            o = obj("Litter", rng.choice(litter), p)
            o.scale = (rng.uniform(0.42, 1.1),) * 3
        o.rotation_euler.z = rng.random() * tau
    # A thin specular skin at patches of low ground, with a broken edge.
    water, t, p = material("Rain on earth", (0.049, 0.039, 0.024), 0.105)
    wire(t, 0.57, p, "Coat Weight")
    relief(t, p, noise(t, 32, 3), 0.0007)
    for along, across, w in [(2, 0.39, 0.52), (4.54, -0.33, 0.61), (6, 0.81, 0.36), (10, -0.33, 0.71)]:

        def edge(u, v):
            r = v * (1 + 0.12 * cos(u * tau * 7) + 0.079 * sin(u * tau * 14))
            pt = a + d * (along + w * r * cos(tau * u)) + side * (across + w * 0.47 * r * sin(tau * u))
            pt.z = height(pt.x, pt.y) + 0.028
            return pt

        obj("Puddle", grid_mesh("Puddle", 76, 7, edge, water))
    # Small leaf clusters on the wet verge.
    for j in range(70):
        pt = a + d * rng.uniform(-5, 12) + side * rng.choice((-1, 1)) * rng.uniform(1.92, 4)
        pt.z = height(pt.x, pt.y)
        vs, fs = [], []
        for _ in range(19):
            b = rng.random() * tau
            h = rng.uniform(0.26, 0.88)
            dr = V((cos(b), sin(b), 0)) * h
            width = V((-sin(b), cos(b), 0)) * h * 0.13
            for k in range(11):
                u = k / 10
                top = dr * (u**1.5) * 0.7 + V((0, 0, h * sin(2.36 * u)))
                w = width * sin(pi * u)
                n = len(vs)
                vs.extend((top - w, top + V((0, 0, 0.02 * sin(pi * u))), top + w))
                if k:
                    fs.extend(((n - 3, n - 2, n + 1, n), (n - 2, n - 1, n + 2, n + 1)))
        o = obj("Wet verge", mesh("Leaves", vs, fs, flat((0.055, 0.124, 0.014), 0.33)), pt)
        breeze(o, 0.043, j * 0.4)
    sunlit_air(a + d * 9 + V((0, 0, 4)), (46, 48, 13), 0.006)
    motes(a + d * 4 + V((0, 0, 1.54)), (7, 6, 2.4), 130)


def motes(pos, size, count):
    rng = random.Random(count)
    m, t, p = material("Pollen", (0.42, 0.19, 0.06))
    wire(t, (1, 0.65, 0.23, 1), p, "Emission Color")
    wire(t, 1.75, p, "Emission Strength")
    for _ in range(count):
        pt = pos + V([rng.uniform(-s * 0.5, s * 0.5) for s in size])
        o = obj("Mote", sphere(m))
        o.scale = (rng.uniform(0.0006, 0.0037),) * 3
        for f in (1, 36, 73, 119):
            key(o, "location", pt + V((0.003 * f, 0.063 * sin(f / 18 + pt.x), 0.083 * cos(f / 24 + pt.z))), f)


def court():
    centre = local(SCHOOL, 0, 0, SCHOOL["plan"]["COURT"])
    sunlit_air(centre + V((0, 0, 5)), (34, 31, 12), 0.003)
    motes(centre + V((-7, 0, 2.17)), (9, 10, 4), 126)
    # Sandals at doors, following CourtLife's placement convention.
    for i, door in enumerate(SCHOOL["plan"]["doors"]):
        if i % 2:
            continue
        p = local(
            SCHOOL,
            door["x"] + door["nx"] * 0.34,
            -door["z"] - door["nz"] * 0.34,
            SCHOOL["plan"]["L0"] + 0.023,
        )
        angle = radians(SCHOOL["rot"]) + atan2(door["nx"], door["nz"])
        for s in (-0.068, 0.068):
            box(
                surface("timber"),
                p + V((s * cos(angle), s * sin(angle), 0)),
                (0.113, 0.24, 0.041),
                angle,
                0.21,
            )


def passing_clouds():
    # Feathered sun shadows from banks above and outside the camera's view.
    rng = random.Random(61)
    shade = flat((0.22, 0.19, 0.14))
    for i in range(12):
        pt = V((rng.uniform(-110, 170), rng.uniform(10, 360), 0)) + V((1, -0.52, 0.45)) * 490
        o = obj("Cloud shadow", sphere(shade), pt)
        o.visible_camera = o.visible_glossy = o.visible_diffuse = False
        o.scale = (rng.uniform(25, 58), rng.uniform(9, 21), 4)
        key(o, "location", pt, 1)
        key(o, "location", pt + V((43, 11, 0)), 168)
