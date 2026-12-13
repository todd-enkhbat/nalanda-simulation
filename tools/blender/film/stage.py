"""World coordinates are metres. Blender (x, y, z) = campus (x, -z, y)."""

import json
from functools import lru_cache
from math import cos, radians, sin
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector as V

ROOT = Path(__file__).resolve().parents[3]
OUT = ROOT / "assets/dist/film"
PUBLIC = ROOT / "apps/world/public"
DATA = json.loads((OUT / "film.json").read_text())
S = bpy.context.scene
LEVEL = DATA["level"]
BUILDINGS = {b["id"].split(":")[1]: b for b in DATA["buildings"]}
TEMPLE = BUILDINGS["temple-3"]
SCHOOL = BUILDINGS["monastery-4"]
G = DATA["grid"]
HEIGHTS = np.fromfile(OUT / "terrain.f32", dtype="<f4").reshape((G["n"], G["n"]))


def height(x, y):
    u, v = (x - G["x0"]) / G["spacing"], (-y - G["z0"]) / G["spacing"]
    i, j = int(u), int(v)
    a, b = u - i, v - j
    h, d = HEIGHTS[j : j + 2, i : i + 2]
    return float(
        h[0] * (1 - a - b) + h[1] * a + d[0] * b
        if a + b <= 1
        else d[1] * (a + b - 1) + h[1] * (1 - b) + d[0] * (1 - a)
    )


def local(b, x, y, z):
    a = radians(b["rot"])
    return V((b["x"] + x * cos(a) - y * sin(a), -b["z"] + x * sin(a) + y * cos(a), z))


def obj(name, data, loc=(0, 0, 0)):
    o = bpy.data.objects.new(name, data)
    S.collection.objects.link(o)
    o.location = loc
    return o


def mesh(name, verts, faces, mat=None, smooth=True):
    m = bpy.data.meshes.new(name)
    m.from_pydata(verts, [], faces)
    if smooth:
        m.polygons.foreach_set("use_smooth", np.ones(len(faces), dtype=bool))
    if mat:
        m.materials.append(mat)
    m.update()
    return m


def grid_mesh(name, nx, ny, point, mat):
    vs = [point(i / (nx - 1), j / (ny - 1)) for j in range(ny) for i in range(nx)]
    fs = [(k, k + 1, k + nx + 1, k + nx) for j in range(ny - 1) for k in range(j * nx, j * nx + nx - 1)]
    return mesh(name, vs, fs, mat)


@lru_cache(None)
def cube(mat):
    vs = [(x, y, z) for z in (-1, 1) for y in (-1, 1) for x in (-1, 1)]
    return mesh(
        mat.name,
        vs,
        [(0, 2, 3, 1), (4, 5, 7, 6), (0, 1, 5, 4), (2, 6, 7, 3), (1, 3, 7, 5), (0, 4, 6, 2)],
        mat,
        False,
    )


def box(mat, loc, size, angle=0, bevel=0):
    o = obj(mat.name, cube(mat), loc)
    o.scale = V(size) * 0.5
    o.rotation_euler.z = angle
    if bevel:
        mod = o.modifiers.new("Soft arris", "BEVEL")
        mod.width, mod.segments = bevel, 3
    return o


def key(o, prop, value, frame):
    setattr(o, prop, value)
    o.keyframe_insert(data_path=prop, frame=frame)


def node(tree, typ, **props):
    n = tree.nodes.new("ShaderNode" + typ)
    for k, v in props.items():
        setattr(n, k, v)
    return n


def wire(t, source, target, slot):
    if isinstance(source, bpy.types.NodeSocket):
        t.links.new(source, target.inputs[slot])
    else:
        target.inputs[slot].default_value = source


def mix(t, fac, a, b, mode="MIX"):
    m = node(t, "MixRGB", blend_type=mode)
    for i, v in enumerate((fac, a, b)):
        wire(t, v, m, i)
    return m.outputs[0]


def math_node(t, op, a, b):
    m = node(t, "Math", operation=op)
    wire(t, a, m, 0)
    wire(t, b, m, 1)
    return m.outputs[0]


def ramp(t, fac, a, b, lo=0.25, hi=0.75):
    n = node(t, "ValToRGB")
    wire(t, fac, n, 0)
    l, r = n.color_ramp.elements
    l.position, r.position = lo, hi
    l.color, r.color = (*a, 1), (*b, 1)
    return n.outputs[0]


def noise(t, scale, detail=4, vector=None):
    n = node(t, "TexNoise")
    n.inputs["Scale"].default_value = scale
    n.inputs["Detail"].default_value = detail
    if vector is None:
        vector = node(t, "NewGeometry").outputs["Position"]
    wire(t, vector, n, 0)
    return n.outputs[0]


def material(name, color, rough=0.6):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    t = m.node_tree
    p = t.nodes.get("Principled BSDF")
    p.inputs["Base Color"].default_value = (*color, 1)
    p.inputs["Roughness"].default_value = rough
    return m, t, p


@lru_cache(None)
def flat(color, rough=0.6):
    return material("Pigment", color, rough)[0]


def relief(t, p, source, distance, strength=0.6):
    b = node(t, "Bump")
    wire(t, source, b, "Height")
    wire(t, distance, b, "Distance")
    wire(t, strength, b, "Strength")
    wire(t, b.outputs[0], p, "Normal")


@lru_cache(None)
def surface(kind):
    specs = {
        "brick": ("medieval_red_brick", 2.7, (1.22, 0.62, 0.39)),
        "floor": ("worn_brick_floor", 2.2, (0.85, 0.46, 0.3)),
        "paving": ("worn_brick_floor", 2.4, (0.9, 0.52, 0.36)),
        "roof": ("clay_roof_tiles_02", 2.3, (0.69, 0.39, 0.29)),
        "tile": ("clay_roof_tiles_02", 2.3, (0.97, 0.54, 0.38)),
        "timber": ("weathered_brown_planks", 2, (0.47, 0.25, 0.14)),
        "pillar": ("weathered_brown_planks", 2, (0.62, 0.33, 0.16)),
        "stone": ("clay_plaster", 2, (0.41, 0.36, 0.32)),
        "earth": ("clay_plaster", 2, (0.73, 0.43, 0.31)),
        "paint": ("clay_plaster", 2, (0.91, 0.22, 0.09)),
        "soil": ("dirt", 3, (0.59, 0.4, 0.26)),
    }
    file, scale, tone = specs.get(kind, ("clay_plaster", 2.5, (1.28, 0.92, 0.59)))
    m, t, p = material(kind, tone)
    coord = node(t, "TexCoord").outputs["Object"]
    vec = node(t, "VectorMath", operation="SCALE")
    wire(t, coord, vec, 0)
    wire(t, 1 / scale, vec, "Scale")

    def scan(suffix):
        img = bpy.data.images.load(str(PUBLIC / f"tex/{file}_{suffix}.jpg"), check_existing=True)
        if suffix != "diff":
            img.colorspace_settings.name = "Non-Color"
        n = node(t, "TexImage", image=img, projection="BOX", projection_blend=0.12)
        wire(t, vec.outputs[0], n, 0)
        return n.outputs[0]

    broad = noise(t, 0.34)
    tint = ramp(t, broad, tuple(c * 0.46 for c in tone), tuple(c * 1.5 for c in tone))
    diff = mix(t, 1, scan("diff"), tint, "MULTIPLY")
    wire(t, diff, p, "Base Color")
    wet = kind in ("floor", "paving", "soil")
    roughness = ramp(t, noise(t, 1.1), (0.09,) * 3 if wet else (0.39,) * 3, (0.83,) * 3, 0.39, 0.64)
    wire(t, mix(t, 0.26, roughness, scan("rough")), p, "Roughness")
    relief(t, p, diff, 0.043 if kind == "brick" else 0.014)
    return m


def campus(keep=None):
    bpy.ops.import_scene.gltf(filepath=str(OUT / "campus.glb"), import_pack_images=False)
    for o in list(S.objects):
        if o.type != "MESH" or not o.get("kind"):
            continue
        if keep and o["place"].split(":")[1] not in keep:
            o.hide_render = True
        elif not o.data.materials:
            o.data.materials.append(surface(o["kind"]))


def light(shot):
    # Large warm key and a cool sky give the masonry a lit and a shadow side.
    sun = obj("Sun", bpy.data.lights.new("Sun", "SUN"))
    sun.data.energy = 6.4 if shot < 4 else 7.4
    sun.data.angle = 0.038
    sun.data.color = (1, 0.63, 0.34)
    direction = V((1, 0.18 if shot == 1 else 0.34, 0.19 if shot < 4 else 0.68)).normalized()
    if shot == 4:
        direction = V((0.62, 0.4, 0.79)).normalized()
    if shot == 6:
        direction = V((1, -0.52, 0.45)).normalized()
    fill = obj("Soft skylight", bpy.data.lights.new("Soft skylight", "SUN"))
    fill.data.energy = 1.16
    fill.data.angle = 0.53
    fill.data.color = (0.69, 0.79, 1)
    fill.rotation_euler = V((0.57, 0.35, -0.9)).to_track_quat("-Z", "Y").to_euler()
    sun.rotation_euler = (-direction).to_track_quat("-Z", "Y").to_euler()
    w = bpy.data.worlds.new("Break in the clouds")
    S.world = w
    w.use_nodes = True
    t = w.node_tree
    sky = node(t, "TexCoord").outputs["Generated"]
    split = node(t, "SeparateXYZ")
    wire(t, sky, split, 0)
    haze = ramp(t, split.outputs[2], (1.65, 1.15, 0.74), (0.17, 0.38, 0.68), 0, 0.47)
    cloud = ramp(t, noise(t, 3.7, 6, sky), (0.12,) * 3, (1.0,) * 3, 0.42, 0.68)
    haze = mix(t, cloud, haze, (0.9, 0.8, 0.71, 1))
    dot = node(t, "VectorMath", operation="DOT_PRODUCT")
    wire(t, sky, dot, 0)
    wire(t, direction, dot, 1)
    glow = ramp(t, dot.outputs[1], (0,) * 3, (4, 2, 0.7), 0.92, 1)
    sky_color = mix(t, 1, haze, glow, "ADD")
    vis = node(t, "LightPath").outputs["Is Camera Ray"]
    wire(t, mix(t, vis, (0.46, 0.55, 0.69, 1), sky_color), t.nodes["Background"], 0)
    if shot in (3, 4):
        return  # physical mist volumes in these moving shots
    # Depth fog via the mist pass, preserving camera focus and motion blur.
    w.mist_settings.start = 0
    w.mist_settings.depth = {1: 150, 2: 205, 3: 172, 4: 130, 5: 95, 6: 690}[shot]
    w.mist_settings.falloff = "LINEAR"
    S.view_layers[0].use_pass_mist = True
    tree = bpy.data.node_groups.new("Atmospheric perspective", "CompositorNodeTree")
    S.compositing_node_group = tree
    tree.interface.new_socket(name="Image", in_out="OUTPUT", socket_type="NodeSocketColor")
    render = tree.nodes.new("CompositorNodeRLayers")
    m = tree.nodes.new("ShaderNodeMix")
    m.data_type = "RGBA"
    density = tree.nodes.new("ShaderNodeMath")
    density.operation = "MULTIPLY"
    wire(tree, render.outputs["Mist"], density, 0)
    wire(tree, {1: 0.19, 2: 0.22, 3: 0.21, 4: 0.085, 5: 0.039, 6: 0.22}[shot], density, 1)
    if shot == 6:
        # Haze at the outer edge of the terrain softens the distant skyline.
        far = tree.nodes.new("ShaderNodeMath")
        far.operation = "POWER"
        wire(tree, render.outputs["Mist"], far, 0)
        wire(tree, 6.0, far, 1)
        blend = tree.nodes.new("ShaderNodeMath")
        blend.operation = "MULTIPLY_ADD"
        wire(tree, far.outputs[0], blend, 0)
        wire(tree, 0.58, blend, 1)
        wire(tree, density.outputs[0], blend, 2)
        wire(tree, blend.outputs[0], m, 0)
    else:
        wire(tree, density.outputs[0], m, 0)
    wire(tree, render.outputs["Image"], m, 6)
    wire(tree, (0.86, 0.70, 0.56, 1), m, 7)
    output = tree.nodes.new("NodeGroupOutput")
    wire(tree, m.outputs[2], output, 0)
