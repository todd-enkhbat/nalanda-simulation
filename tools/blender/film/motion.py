"""Short, deterministic animation caches. No per-frame randomisation."""

import random
from math import atan2, cos, radians, sin, tau

import bpy
import numpy as np
from mathutils import Vector as V
from stage import (
    DATA,
    PUBLIC,
    SCHOOL,
    S,
    box,
    flat,
    grid_mesh,
    height,
    key,
    local,
    material,
    obj,
    surface,
    wire,
)


def breeze(o, amount, phase):
    """Flex plants with the same travelling gust rather than moving their roots."""
    for i in range(-1, 17):
        a = i * 0.44 + phase
        key(
            o,
            "rotation_euler",
            (amount * cos(a) * 0.53, amount * (sin(a) + 0.37 * sin(2.2 * a)), o.rotation_euler.z),
            i * 12 + 1,
        )


def brush_sedges(start, end):
    """Bend tall verge blades ahead of the moving hem, then release them."""
    S.view_layers[0].update()
    direction = end - start
    direction.z = 0
    distance = direction.length
    direction.normalize()
    side = V((direction.y, -direction.x, 0))
    for plant in S.objects:
        if plant.type != "MESH" or plant.data.name != "Sedge":
            continue
        center = plant.location - start
        if abs(center.dot(side)) > 3.3 or not -3 < center.dot(direction) < distance + 3:
            continue
        # grasses() builds four five-vertex blades around each root.
        mat = plant.matrix_world
        contacts = {}
        for tip in range(4, len(plant.data.vertices), 5):
            point = mat @ plant.data.vertices[tip].co
            delta = point - start
            along = delta.dot(direction)
            if (
                -0.45 < along < distance + 0.45
                and abs(delta.dot(side)) < 0.25
                and point.z - height(point.x, point.y) > 0.265
            ):
                contacts.setdefault(tip // 20, []).append(round(1 + S.frame_end * along / distance))
        if not contacts:
            continue
        plant.data = plant.data.copy()
        plant.shape_key_add(name="Rest")
        for root, times in contacts.items():
            bend = plant.shape_key_add(name="Passing hem")
            for i in range(root * 20, root * 20 + 20):
                v = bend.data[i]
                pt = mat @ v.co
                h = max(0.0, pt.z - height(pt.x, pt.y) - 0.03)
                pt += direction * (0.6 * h)
                pt.z -= 0.81 * h
                v.co = mat.inverted() @ pt
            a, b = min(times), max(times)
            for t, w in [(a - 12, 0.0), (a - 6, 1.0), (b + 9, 1.0), (b + 17, 0.0)]:
                key(bend, "value", w, t)


def kites(shot):
    bpy.ops.import_scene.gltf(filepath=str(PUBLIC / "animals/kite.glb"))
    bird = bpy.data.objects["Eagle"]
    template = bird.parent
    template.animation_data_clear()
    bird.hide_render = True
    rng = random.Random(27)
    action = next(a for a in bpy.data.actions if a.name.endswith("Flying"))
    for i in range(6 if shot == 6 else 3):
        rig = template.copy()
        S.collection.objects.link(rig)
        wing = bird.copy()
        wing.hide_render = False
        S.collection.objects.link(wing)
        wing.parent = rig
        for mod in wing.modifiers:
            if mod.type == "ARMATURE":
                mod.object = rig
        wing.data.materials[0] = flat((0.039, 0.023, 0.012))
        track = rig.animation_data_create().nla_tracks.new()
        strip = track.strips.new("Flight", -i * 6, action)
        strip.repeat = 12.0
        strip.scale = rng.uniform(0.77, 1.22)
        flight = obj("Black kite", None)
        rig.parent = flight
        flight.scale = (rng.uniform(0.103, 0.14),) * 3
        if shot == 6:
            centre = V((-111 + rng.uniform(-12, 11), -36 + i * 5, 53 + rng.uniform(-6, 6)))
            velocity = V((9.6, -5.7, 1.1))
        else:
            centre = V((-108 + i * 7, 9 + i * 6, 14 + rng.uniform(-0.8, 2.9)))
            velocity = V((0.61, -7.5, -0.5))
        for f in range(0, 181, 12):
            t = (f - 72) / 24
            key(flight, "location", centre + velocity * t + V((0, 0, sin(t * 1.3 + i) * 0.54)), f)
            key(
                flight,
                "rotation_euler",
                (0.08, 0.17 * cos(t + i), atan2(velocity.x, -velocity.y) + 0.045 * t),
                f,
            )


def cloth_line():
    p = SCHOOL["plan"]
    x, y = -p["court"]["x"] * 0.75, -p["court"]["z"] + 1.4
    w = min(7, p["court"]["x"] * 0.9)

    def point(u):
        return local(SCHOOL, x + u * w, y, p["COURT"] + 2.1 - 0.72 * u * (1 - u))

    for u in (0, 1):
        box(surface("timber"), point(u) - V((0, 0, 0.99)), (0.064, 0.064, 2.22))
    for i in range(24):
        box(
            flat((0.16, 0.07, 0.02)),
            point((i + 0.5) / 24),
            (w / 24 + 0.02, 0.021, 0.021),
            radians(SCHOOL["rot"]),
        )
    for i in range(3):
        m, t, cloth = material("Drying robe", student_robe(i), 0.9)
        wire(t, 0.22, cloth, "Sheen Weight")

        def panel(u, v):
            a = point((i + 0.8) / 3.6 + (u - 0.5) * 1.5 / w)
            return a + V((0, 0.037 * sin(24 * u + v * 1.8), -0.87 * v + 0.02 * sin(u * 8) * v))

        o = obj("Cloth on the line", grid_mesh("Cloth", 28, 16, panel, m))
        fabric_cache(o, i, 1)


def student_robe(i):
    return DATA["class"][i]["robe"]


def fabric_cache(o, phase, scale):
    # Solve a vertical stack of damped springs under uneven wind load.
    # The top edge is fixed. The animated rig supplies the primary deformation.
    basis = o.shape_key_add(name="Rest")
    z = np.array([v.co.z for v in basis.data])
    rows = np.rint(15 * (z.max() - z) / np.ptp(z)).astype(int)
    x = np.zeros(16)
    vel = np.zeros(16)
    for f in range(-48, 129):
        for k in range(4):
            t = (f + k / 4) / 24
            force = 0.4 + 0.5 * sin(t * 3 + phase) + 0.23 * sin(t * 7 + phase)
            bend = np.diff(np.r_[x, x[-1]], n=2)
            vel[1:] += (force + 142 * bend - 3.5 * vel[1:] - 6 * x[1:]) / 96
            x += vel / 96
        if f < 0 or f % 6:
            continue
        shape = o.shape_key_add(name=f"Breeze {f}")
        for i, v in enumerate(shape.data):
            v.co.y += float(scale * x[rows[i]] * (0.84 + 0.16 * sin(v.co.x * 11 + t * 4)))
        for when, value in [(f - 6, 0.0), (f, 1.0), (f + 6, 0.0)]:
            key(shape, "value", value, when)


def stride_cache(robe, rig):
    """Fit continuous pleated sections around BOTH legs of the walking foreground rig.
    Independent skin weights on opposite legs fold the back of a tube inside out.
    Keep the waist attached to the pelvis, integrate the hem's trailing motion and
    bound each section by the posed joints. Store the result as frame shape keys.
    """
    robe.modifiers.clear()
    n, rings = 64, 23

    def section(u, v):
        return (0.22 * cos(u * tau), 0.22 * sin(u * tau), 0.235 + 0.77 * v)

    robe.data = grid_mesh("Wrap", n + 1, rings, section, robe.material_slots[0].material)
    robe.shape_key_add(name="Rest")
    # Each row is evaluated in the local armature coordinates.
    phase = np.linspace(0, tau, n + 1)
    v = np.linspace(0, 1, rings)[:, None]
    w = (1 - v) ** 1.5
    offset, speed = 0.0, 0.0
    for frame in range(0, 124):
        S.frame_set(frame)
        bones = rig.pose.bones
        pelvis = bones["pelvis"].head
        z = pelvis.z + 0.079 - 0.77 * (1 - v)
        centres = []
        for side in ("l", "r"):
            thigh, knee, ankle = [bones[s + "_" + side].head for s in ("thigh", "calf", "foot")]
            centres.append(
                [np.interp(z, [ankle.z, knee.z, thigh.z], [ankle[i], knee[i], thigh[i]]) for i in range(2)]
            )
        x, y = np.mean(centres, axis=0)
        dx, dy = np.abs(np.subtract(*centres)) * 0.5
        # Wind on the loose hem, with damped momentum after each stride.
        speed += (0.58 * sin(frame * 0.12) - 4.2 * speed - 33 * offset) / 24
        offset += speed / 24
        pleats = (0.009 + 0.023 * w) * (
            np.sin(phase * 9 + v * 0.62 + offset * 6) + 0.44 * np.sin(phase * 16 + v * 2)
        )
        width = 0.152 + 0.022 * (1 - v) ** 0.6 + 0.36 * dx * (1 - v**6)
        depth = 0.157 + 0.036 * (1 - v) + 1.29 * dy

        # Taper only the top band. Raise the hem when the knees separate.
        # A rounded rectangle gives both calves room at full stride.
        def contour(t):
            return np.sign(t) * np.abs(t) ** (0.67 + 0.33 * v**3)

        xyz = np.stack(
            (
                x + (width + pleats) * contour(np.cos(phase)),
                y + (depth + pleats) * contour(np.sin(phase)) + offset * w,
                z
                + w
                * (
                    0.36 * dy
                    + 0.015 * np.cos(phase * 3 + frame * 0.18)
                    + 0.18 * (centres[0][1] - centres[1][1]) * np.cos(phase)
                ),
            ),
            axis=-1,
        )
        shape = robe.shape_key_add(name=f"Step {frame}")
        shape.data.foreach_set("co", xyz.astype(np.float32).ravel())
        for f, value in ((frame - 1, 0.0), (frame, 1.0), (frame + 1, 0.0)):
            key(shape, "value", value, f)
    for modname, kind in (("Folds", "SUBSURF"), ("Hem", "SOLIDIFY")):
        mod = robe.modifiers.new(modname, kind)
        if kind == "SOLIDIFY":
            mod.thickness = 0.002
    S.frame_set(1)
