"""The west tank. The lotus, drop, capillary waves and water are 3-D geometry."""

import random
from functools import lru_cache
from math import cos, exp, pi, sin, tau

from mathutils import Vector as V
from stage import (
    DATA,
    LEVEL,
    TEMPLE,
    box,
    flat,
    grid_mesh,
    height,
    key,
    material,
    math_node,
    mesh,
    mix,
    node,
    noise,
    obj,
    ramp,
    relief,
    wire,
)

# Looking east along the sun path toward the western face of the temple.
ORIGIN = V((DATA["ponds"][0]["x"], -TEMPLE["z"] - 10, LEVEL))


def lotus_leaf():
    m, t, p = material("Lotus • wax", (0.04, 0.18, 0.07), 0.37)
    coord = node(t, "TexCoord").outputs["Object"]
    sep = node(t, "SeparateXYZ")
    wire(t, coord, sep, 0)
    angle = math_node(t, "ARCTAN2", sep.outputs[0], sep.outputs[1])
    veins = math_node(t, "SINE", math_node(t, "MULTIPLY", angle, 23), 0)
    vein = ramp(t, veins, (0,) * 3, (1,) * 3, 0.96, 1.0)
    base = ramp(t, noise(t, 3, 5, coord), (0.008, 0.034, 0.017), (0.158, 0.32, 0.043))
    wire(t, mix(t, 0.096, base, vein, "ADD"), p, 0)
    relief(t, p, mix(t, 0.4, vein, noise(t, 92, 2, coord)), 0.0008)

    def point(u, v):
        a = tau * u
        r = (0.004 + 0.996 * v) * (1 + 0.035 * sin(a * 7) + 0.013 * cos(a * 19))
        return (r * cos(a), r * sin(a), 0.11 * r * r + 0.043 * r**4 * sin(8 * a) + 0.008 * cos(a * 23) * r)

    return grid_mesh("Lotus • blade", 145, 18, point, m)


def blossom():
    m, t, p = material("Blue lotus • petals", (0.2, 0.23, 0.72), 0.45)
    sep = node(t, "SeparateXYZ")
    wire(t, node(t, "TexCoord").outputs["Generated"], sep, 0)
    wire(t, ramp(t, sep.outputs[2], (0.85, 0.76, 0.95), (0.15, 0.085, 0.61), 0.15, 0.98), p, 0)
    wire(t, 0.09, p, "Subsurface Weight")
    vs, fs = [], []
    for layer in range(3):
        for j in range(12):
            a = (j + 0.42 * layer) * tau / 12
            for k in range(10):
                u = k / 9
                for l in range(5):
                    v = l / 2 - 1
                    r = 0.013 + u * (0.076 - 0.023 * layer)
                    w = v * 0.018 * (0.002 + sin(u * pi)) ** 0.7
                    h = 0.009 + (0.041 + 0.017 * layer) * u**1.6 + 0.006 * v * v * sin(u * pi)
                    vs.append((r * cos(a) - w * sin(a), r * sin(a) + w * cos(a), h))
                    n = len(vs) - 1
                    if k and l:
                        fs.append((n - 6, n - 1, n, n - 5))
    return mesh("Blue lotus", vs, fs, m)


def bead_material():
    m, t, p = material("Water • dew", (0.96, 0.99, 1), 0.036)
    wire(t, 1.0, p, "Transmission Weight")
    wire(t, 1.333, p, "IOR")
    return m


def pond(shot):
    rand = random.Random(469)
    m, t, p = material("Water • tank", (0.015, 0.066, 0.055), 0.092)
    wire(t, 1.333, p, "IOR")
    wire(t, 0.47, p, "Transmission Weight")
    wire(t, 0.34, p, "Coat Weight")
    v = node(t, "VectorMath", operation="ADD")
    wire(t, node(t, "NewGeometry").outputs[0], v, 0)
    key(v.inputs[1], "default_value", (0, 0, 0), 1)
    key(v.inputs[1], "default_value", (-0.3, -0.07, 0.04), 120)
    waves = noise(t, 3, 3, v.outputs[0])
    relief(t, p, waves, 0.006 if shot == 1 else 0.023)
    box(m, ORIGIN - V((0, 0, 0.35)), (85, 126, 0.7))
    if shot == 6:
        return
    leaf, flower = lotus_leaf(), blossom()
    gold = flat((1, 0.44, 0.02))

    def pad(offset, scale, bloom=False):
        o = obj("Pad", leaf, ORIGIN + V(offset))
        o.scale = (scale,) * 3
        o.rotation_euler.z = rand.random() * tau
        if bloom:
            pt = o.location + V((0.1, 0.08, 0.056))
            obj("Water lily", flower, pt)
            obj("Pollen", sphere(gold), pt + V((0, 0, 0.029))).scale = (0.022, 0.022, 0.017)
            obj("Stalk", sphere(flat((0.032, 0.09, 0.02))), pt - V((0, 0, 0.056))).scale = (
                0.004,
                0.004,
                0.071,
            )
        return o

    for _ in range(160):
        x, y = rand.uniform(-37, 35), rand.uniform(-41, 39)
        for _ in range(rand.randint(3, 12)):
            a, b = x + rand.gauss(0, 1), y + rand.gauss(0, 1)
            if (abs(b - a * 0.10) < 2 and -5 < a < 9) or height(a + ORIGIN.x, b + ORIGIN.y) > LEVEL - 0.14:
                continue
            pad((a, b, 0.005), rand.uniform(0.09, 0.29), rand.random() < 0.19)
    if shot == 2:
        for i in range(38):
            x = rand.uniform(-2, 9)
            y = 0.10 * x + rand.choice([-1, 1]) * rand.uniform(0.52, 2.6)
            pad((x, y, 0.003), rand.uniform(0.12, 0.33), i % 3 == 0)
        return
    pad((0.35, 0.21, -0.004), 0.127, True)
    pad((0.65, -0.33, 0.008), 0.23, True)
    pad((0.28, -0.32, 0.003), 0.16)
    # Elevated leaf tilted toward the impact. Shot-local frame 37 is contact.
    hero = pad((-0.03, 0.167, 0.139), 0.167)
    hero.rotation_euler = (0.44, -0.09, 0)
    dew = sphere(bead_material())
    for _ in range(53):
        x, y = rand.uniform(-0.8, 0.8), rand.uniform(-0.8, 0.8)
        if x * x + y * y > 0.72:
            continue
        pt = (
            hero.location + hero.rotation_euler.to_matrix() @ V((x, y, 0.11 * (x * x + y * y) + 0.01)) * 0.167
        )
        obj("Dew", dew, pt).scale = (rand.uniform(0.0006, 0.0038),) * 3
    drop = obj("Drop", dew)
    for f in range(1, 40):
        u = min(1, (f / 34) ** 2)
        fall = max(0, f - 34) / 24
        key(drop, "location", ORIGIN + V((-0.026, 0.097 - 0.087 * u, 0.125 - 0.046 * u - 4.905 * fall**2)), f)
        key(drop, "scale", (0.009, 0.009, 0.009 + 0.002 * u + 0.024 * fall), f)
    key(drop, "scale", (0, 0, 0), 40)

    # Concentric waves radiating across the reflected skyline.
    def ring(u, v):
        r = 0.001 + v * 1.25
        return (r * cos(u * tau), r * sin(u * tau), 0)

    ripple = obj("Ripple", grid_mesh("Displacement", 145, 150, ring, m), ORIGIN + V((-0.026, 0.021, 0.00045)))
    ripple.shape_key_add(name="Still")
    for f in range(37, 99, 2):
        sec = (f - 37) / 24
        shape = ripple.shape_key_add(name=f"Wave {f}")
        for row in range(150):
            r = 0.001 + row / 149 * 1.25
            lag = r - 0.52 * sec
            z = 0.006 * exp(-1.4 * sec) * (1 + sin(106 * lag)) * exp(-lag * lag / (0.003 + 0.013 * sec))
            for i in range(145):
                shape.data[row * 145 + i].co.z = z
        for time, val in [(f - 2, 0.0), (f, 1.0), (f + 2, 0.0)]:
            key(shape, "value", val, time)


@lru_cache(None)
def sphere(mat):
    return grid_mesh(
        "Round",
        33,
        17,
        lambda u, v: (cos(tau * u) * sin(pi * v), sin(tau * u) * sin(pi * v), -cos(pi * v)),
        mat,
    )
