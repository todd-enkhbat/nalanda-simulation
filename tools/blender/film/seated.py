"""Close camera only. Drape the two seated figures in the rig's local space."""

from functools import lru_cache
from math import cos, exp, sin, tau

import numpy as np
from stage import grid_mesh, obj


def lap(u, v):
    # A continuous wrap follows the knees, drawing in at the belt.
    theta = tau * (u * 1.04 - 0.285)
    waist = v**2.6
    folds = (0.011 * sin(theta * 11 + v * 4) + 0.006 * cos(theta * 17 + v * 1.6)) * (1 - 0.6 * v)
    folds += 0.004 * sin(v * 25 + 3 * sin(theta * 3))
    rx = 0.412 - 0.227 * waist
    ry = 0.302 - 0.159 * waist
    return (
        (rx + folds) * cos(theta),
        -0.133 + 0.112 * v + (ry + folds) * sin(theta),
        -0.012 + 0.361 * v + 0.008 * sin(4 * theta + v),
    )


# Each row of control points goes around the torso from the bare side,
# across the chest and back over the far arm. The high edge rides the shoulder.
ROWS = np.array(
    [
        [
            (-0.109, 0.057, 0.441),
            (-0.141, -0.01, 0.454),
            (-0.155, -0.136, 0.494),
            (-0.076, -0.21, 0.562),
            (0.012, -0.238, 0.664),
            (0.053, -0.182, 0.731),
            (0.078, -0.104, 0.731),
            (0.068, -0.036, 0.704),
            (0.038, 0.021, 0.683),
        ],
        [
            (-0.132, 0.06, 0.425),
            (-0.168, -0.002, 0.414),
            (-0.154, -0.14, 0.432),
            (-0.061, -0.205, 0.494),
            (0.049, -0.245, 0.586),
            (0.134, -0.218, 0.70),
            (0.174, -0.127, 0.752),
            (0.198, -0.023, 0.68),
            (0.073, 0.07, 0.634),
        ],
        [
            (-0.16, 0.082, 0.363),
            (-0.174, -0.007, 0.36),
            (-0.165, -0.14, 0.37),
            (-0.04, -0.204, 0.397),
            (0.08, -0.266, 0.46),
            (0.182, -0.26, 0.546),
            (0.241, -0.193, 0.61),
            (0.23, -0.07, 0.56),
            (0.09, 0.067, 0.515),
        ],
        [
            (-0.168, 0.11, 0.30),
            (-0.21, -0.007, 0.304),
            (-0.178, -0.155, 0.323),
            (-0.028, -0.212, 0.323),
            (0.085, -0.349, 0.332),
            (0.193, -0.30, 0.39),
            (0.253, -0.22, 0.443),
            (0.25, -0.088, 0.408),
            (0.124, 0.103, 0.40),
        ],
        [
            (-0.185, 0.123, 0.233),
            (-0.235, -0.009, 0.229),
            (-0.214, -0.168, 0.249),
            (-0.016, -0.276, 0.218),
            (0.065, -0.393, 0.223),
            (0.20, -0.327, 0.273),
            (0.266, -0.218, 0.326),
            (0.234, -0.086, 0.317),
            (0.135, 0.084, 0.30),
        ],
    ]
)


def spline(points, t):
    x = t * (len(points) - 1)
    i = min(int(x), len(points) - 2)
    f = x - i
    a, b, c, d = (points[min(max(i + j, 0), len(points) - 1)] for j in (-1, 0, 1, 2))
    return b + 0.5 * f * ((c - a) + f * ((2 * a - 5 * b + 4 * c - d) + f * (3 * (b - c) + d - a)))


def shawl(u, v):
    x, y, z = spline(np.array([spline(row, u) for row in ROWS]), v)
    fold = 0.006 * sin(37 * v + 5 * u) + 0.004 * cos(21 * v + 3 * sin(6 * u)) + 0.002 * sin(69 * v + u)
    fold += 0.007 * exp(-(((v - 0.021) / 0.017) ** 2))
    return (x - fold * cos(4 * u), y - fold * sin(4 * u), z + 0.53 * fold)


@lru_cache(None)
def panel(name, surface, close):
    n = 77 if close else 52
    data = grid_mesh(name,n,n,surface,None)
    if surface is shawl:
        data.flip_normals()
    uv = data.uv_layers.new()
    for loop in data.loops:
        i = loop.vertex_index
        uv.data[loop.index].uv = ((i%n)/(n-1),(i//n)/(n-1))
    return data


def seated_cloth(rig, mat, close):
    for name, surface in (("Folded wrap", lap), ("Draped shoulder", shawl)):
        fabric = obj(name, panel(name,surface,close).copy())
        fabric.data.materials.append(mat)
        fabric.parent = rig
        if close:
            fabric.modifiers.new("Soft folds", "SUBSURF").render_levels = 1
        fabric.modifiers.new("Turned edge", "SOLIDIFY").thickness = 0.003


def close_up(body, eyes, teaching, close):
    """Hide the skin covered by the seated wrap and animate one soft blink."""
    body.data = body.data.copy()
    covered = ("foot_", "ball_", "calf_", "thigh_")
    sleeve = ("lowerarm", "hand", "index", "middle", "pinky", "ring", "thumb")
    mask = body.vertex_groups.new(name="Inside the folds")
    groups = {
        g.index
        for g in body.vertex_groups
        if g.name.startswith(covered) or (g.name.endswith("_l") and g.name.startswith(sleeve))
    }
    masked = [
        v.index for v in body.data.vertices if sum(g.weight for g in v.groups if g.group in groups) > 0.5
    ]
    mask.add(masked, 1.0, "REPLACE")
    m = body.modifiers.new("Clothed skin", "MASK")
    m.vertex_group = mask.name
    m.invert_vertex_group = True
    # The court shot has dozens of small animated figures. Its smooth
    # normals preserve their contours without re-tessellating every
    # changing face at every motion-blur sample.
    if close:
        body.modifiers.new("Close UV splits", "WELD").merge_threshold = 0.0001
        body.modifiers.new("Contour", "SUBSURF").render_levels = 2
    if not teaching:
        return

    from stage import key

    eyes.data = eyes.data.copy()
    cx, cy, cz = np.mean([v.co[:] for v in eyes.data.vertices if v.co.x > 0], axis=0)
    for part in (body, eyes):
        part.shape_key_add(name="Rest")
        lids = part.shape_key_add(name="Blink")
        for v in lids.data:
            x, y, z = v.co
            dx, dz = abs(x) - cx, z - cz + 0.0013
            if abs(dx) > 0.021 or abs(dz) > 0.016 or y > cy + 0.016:
                continue
            strength = min(1, max(0, (0.021 - abs(dx)) / 0.010)) * min(1, max(0, (0.016 - abs(dz)) / 0.009))
            if part is eyes:
                v.co.y += 0.004
            else:
                v.co.y -= 0.0011 * strength
            v.co.z -= strength * dz * 0.985
        for f, w in [(52, 0.0), (54, 0.92), (55, 1.0), (58, 0.14), (60, 0.0)]:
            key(lids, "value", w, f)
