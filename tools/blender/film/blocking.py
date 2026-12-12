"""Blocking uses the teaching pair and routes exported by routine.ts."""

from math import atan2, cos, pi, sin, tau

import bpy
from detail import court, passing_clouds, trail
from mathutils import Vector as V
from motion import brush_sedges, cloth_line, kites, stride_cache
from stage import (
    DATA,
    PUBLIC,
    SCHOOL,
    TEMPLE,
    S,
    box,
    flat,
    grid_mesh,
    height,
    key,
    local,
    material,
    node,
    noise,
    obj,
    relief,
    surface,
    wire,
)
from water import ORIGIN

TEACHER = DATA["bay"]["teacher"]
PUPIL = DATA["bay"]["fellow"]
FLOOR = SCHOOL["plan"]["L0"]
student = next(a for a in DATA["class"] if a["id"] == DATA["pupil"])
teacher = next(
    a for a in DATA["class"] if a["role"] == "upadhyaya" and abs(a["track"][0][0] - TEACHER["x"]) < 0.01
)


def actor_library():
    bpy.ops.import_scene.gltf(filepath=str(PUBLIC / "people/people.glb"))
    rig = bpy.data.objects["Body_V0"].parent
    for part in rig.children_recursive:
        part.hide_render = True
    rig.animation_data_clear()
    return rig


def actor(template, a, clip, points=None, close=False):
    rig = template.copy()
    S.collection.objects.link(rig)
    variant = 2 if a["age"] > 0.75 else 1 if a["role"] == "novice" else 0
    walk_robe = None
    for original in template.children:
        if not original.name.endswith(f"_V{variant}") or (not a["lay"] and original.name.startswith("Hair")):
            continue
        piece = original.copy()
        S.collection.objects.link(piece)
        piece.hide_render = False
        piece.parent = rig
        for mod in piece.modifiers:
            if mod.type == "ARMATURE":
                mod.object = rig
        if original.name.startswith(("Robe", "Sash")):
            cloth, t, p = material("Woven cloth", a["robe"], 0.91)
            wire(t, 0.19, p, "Sheen Weight")
            relief(t, p, noise(t, 310, 2, node(t, "TexCoord").outputs["Object"]), 0.0009)
            if close and (original.name.startswith("Robe") or a == teacher):
                from seated import seated_cloth

                piece.hide_render = True
                if original.name.startswith("Robe"):
                    seated_cloth(rig, cloth, a == teacher)
                continue
            slot = piece.material_slots[0]
            slot.link = "OBJECT"
            slot.material = cloth
            piece.data = original.data.copy()
            lo, hi = [fn(v.co.z for v in piece.data.vertices) for fn in (min, max)]
            for v in piece.data.vertices:
                u = (v.co.z - lo) / (hi - lo)
                if original.name.startswith("Sash"):
                    v.co += v.normal * 0.011
                    v.co.z -= 0.075 * max(0, 1 - u / 0.32)
                else:
                    v.co.z += 0.106 * max(0, (u - 0.72) / 0.28)
                    v.co.x *= 1 + 0.05 * u
            if clip.startswith("Walk") and original.name.startswith("Robe"):
                walk_robe = piece
            solid = piece.modifiers.new("Hem", "SOLIDIFY")
            solid.thickness = 0.002
    if close:
        from seated import close_up

        parts = {p.name.split("_")[0]: p for p in rig.children}
        close_up(parts["Body"], parts["Eyes"], a == teacher)
    action = bpy.data.actions[clip]
    track = rig.animation_data_create().nla_tracks.new()
    strip = track.strips.new(clip, -(a["id"] % 17), action)
    strip.repeat = 10.0
    root = obj(a["role"], None)
    rig.parent = root
    root.scale = (a["height"] * 1.62 / 1.726,) * 3
    if points is None:
        points = [(1 + i * 6, V((x, -z, h)), yaw) for i, (x, h, z, yaw) in enumerate(a["track"])]
    for f, pos, yaw in points:
        key(root, "location", pos, f)
        key(root, "rotation_euler", (0, 0, yaw), f)
    if walk_robe is not None and a["id"] == student["id"]:
        stride_cache(walk_robe, rig)
    return root


def furniture():
    wood = surface("timber")
    # The seat supports the lift already applied by the simulation.
    for person in DATA["class"]:
        x, z, y, _ = person["track"][0]
        if person["home"] != SCHOOL["id"] or person["role"] != "upadhyaya":
            continue
        ground = FLOOR if person == teacher else SCHOOL["plan"]["COURT"]
        if z > ground:
            box(wood, (x, -y, (z + ground) / 2), (0.88, 0.81, z - ground), 0, 0.06)
    b = DATA["bay"]["vessel"]
    base = V((b["x"], -b["y"], FLOOR))

    def pot(u, v):
        r = 0.028 + 0.083 * sin(pi * min(1, v * 1.3)) ** 0.8 + 0.015 * v
        return (cos(tau * u) * r, sin(tau * u) * r, v * 0.31)

    vessel = grid_mesh("Vessel", 36, 24, pot, flat((0.25, 0.078, 0.027), 0.29))
    obj("Vessel", vessel, base)
    for door in SCHOOL["plan"]["doors"]:
        x, y = door["x"], -door["z"]
        pos = local(
            SCHOOL,
            x + door["nx"] * 0.55 + door["nz"] * 0.46,
            y - door["nz"] * 0.55 + door["nx"] * 0.46,
            FLOOR,
        )
        obj("Water pot", vessel, pos)
    book = V((PUPIL["x"] - 0.61, -PUPIL["y"] - 0.13, FLOOR))
    for i in range(12):
        cover = i in (0, 11)
        box(
            wood if cover else flat((0.62, 0.39, 0.14)),
            book + V((0, 0, 0.005 + i * 0.005)),
            (
                0.436 if cover else 0.424 + 0.003 * sin(i * 81),
                0.106 + 0.003 * cos(i * 5),
                0.006 if cover else 0.0037,
            ),
            -0.5 + i * 0.001,
            0.05,
        )
    for sign in (-1, 1):
        box(
            flat((0.43, 0.17, 0.035)),
            book + V((0.112, -0.061, 0)) * sign + V((0, 0, 0.032)),
            (0.006, 0.11, 0.064),
            -0.5,
            0.15,
        )


def stage_shot(shot, camera):
    if shot in (2, 6):
        kites(shot)
    if shot == 2:
        rig = actor_library()
        for a in DATA["dawn"]:
            x, h, z, _ = a["track"][0]
            if -129 < x < -124 and -32 < z < -16 and a["pose"] == "stand":
                actor(rig, a, "Idle_Loop")
        for f, x, z, l in [(1, -2.1, 0.205, 41), (52, 0.6, 0.36, 47), (120, 6.8, 2.91, 55)]:
            eye = ORIGIN + V((x, x * 0.105, z))
            aim = V((TEMPLE["x"], -TEMPLE["z"], 3 + z))
            camera(f, eye, aim, l, 6.3, eye + V((3, 0.3, 0)) if f == 1 else aim)
    elif shot == 3:
        rig = actor_library()
        # Broad off-camera bounce breaks up the backlit silhouette.
        bounce_light = obj("Path bounce", bpy.data.lights.new("Path bounce", "AREA"), (-113, 43, 4))
        bounce_light.data.energy = 225
        bounce_light.data.size = 4
        bounce_light.data.color = (1, 0.72, 0.45)
        bounce_light.rotation_euler = V((1, 5, -3)).to_track_quat("-Z", "Y").to_euler()
        a, b = DATA["route"][4:6]
        start = V((a["x"], -a["z"], 0))
        d = (V((b["x"], -b["z"], 0)) - start).normalized()
        side = V((d.y, -d.x, 0))
        trail(start, d, side)
        pts = []
        for i in range(21):
            p = start + d * (2.2 + i * 0.25)
            p.z = height(p.x, p.y) + 0.021
            pts.append((1 + i * 6, p, atan2(d.x, -d.y)))
            camera(
                1 + i * 6,
                p - d * 4.95 + side * (1.44 - 0.04 * i) + V((0, 0, 1.04 + i * 0.021)),
                p + V((0, 0, 1.02)),
                44,
                3.5,
            )
        brush_sedges(pts[0][1], pts[-1][1])
        actor(rig, student, "Walk_Formal_Loop", pts)
    elif shot in (4, 5):
        rig = actor_library()
        furniture()

        def bounce(pos, target, power, size, color):
            o = obj("Reflected light", bpy.data.lights.new("Reflected light", "AREA"), pos)
            o.rotation_euler = (V(target) - V(pos)).to_track_quat("-Z", "Y").to_euler()
            o.data.energy, o.data.size, o.data.color = power, size, color

        bounce((28.52, 101.44, 3.45), (27, 100, 2.3), 93, 1.82, (1, 0.69, 0.4))
        bounce((26.75, 98.4, 3.09), (27, 100, 2.4), 68, 0.85, (1, 0.49, 0.21))
        bounce((25.65, 101, 2.9), (27, 100, 2.3), 25, 1.2, (0.6, 0.76, 1))
        actor(rig, teacher, "SitTalk", close=shot == 5)
        actor(rig, student, "SitCross", close=shot == 5)
        if shot == 4:
            cloth_line()
            court()
            for a in DATA["class"]:
                x, h, z, yaw = a["track"][0]
                if a["home"] != SCHOOL["id"] or x < 31:
                    continue
                if a["pose"] == "walk":
                    actor(rig, a, "Walk_Formal_Loop")
                    continue
                if a["role"] == "upadhyaya":
                    actor(rig, a, "SitTalk")
                    continue
                if h > 0.75 or a["pose"] != "sit":
                    continue
                actor(rig, a, "SitCross")
            for f, x, y, z in [(1, -15.5, -0.3, 2), (60, -11.55, -0.7, 2.17), (120, -7.8, -3, 2.81)]:
                camera(f, local(SCHOOL, x, y, z), local(SCHOOL, 3, 1, 3.2), 24, 7)
        else:
            pupil = V((PUPIL["x"], -PUPIL["y"], FLOOR + 0.77))
            aim = V((TEACHER["x"], -TEACHER["y"], FLOOR + 1.18))
            book = pupil + V((-0.61, -0.13, -0.735))
            camera(1, book + V((-0.44, 0.66, 0.35)), book + V((0, 0, -0.013)), 44, 4, book)
            camera(22, book + V((-0.31, 0.59, 0.3)), book + V((0, 0, -0.014)), 44, 4, book)
            bounce((27.3, 100.98, 2.6), aim, 8, 0.85, (1, 0.86, 0.72))
            for f, side in [(23, 1.29), (49, 1.21), (96, 0.82)]:
                camera(
                    f,
                    pupil + V((side, 1.37, 0.18)),
                    aim.lerp(pupil, 0.25) + V((0, 0, 0.043)),
                    70 + (f - 23) / 12,
                    3.5,
                    aim,
                )
    else:
        from aerial import banks, populate

        banks()
        populate()
        passing_clouds()
        for f, eye, aim in [
            (1, (-116, -46, 19), (-54, 56, 5)),
            (85, (-158, -94, 79), (-21, 57, 0)),
            (147, (-192, -120, 126), (-9, 69, 0)),
            (168, (-194, -122, 128), (-9, 69, 0)),
        ]:
            camera(f, eye, aim, 32, 11)
