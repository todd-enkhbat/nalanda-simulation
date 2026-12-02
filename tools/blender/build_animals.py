"""
Convert CC0 Quaternius animals (Farm Animals; Animal Pack Vol. 2) to one GLB each for the app, retinted to the
animals of a 7th-century Bihar village: humped zebu cattle (grey-white), a tawny pariah dog, a black kite (from the
eagle). Smooth-shaded; animations kept.
  Blender -b --factory-startup -P tools/blender/build_animals.py -- <library/private/animals> <apps/world/public/animals>
"""
import bpy, sys, os
args = sys.argv[sys.argv.index("--") + 1:]
SRC, OUT = args[0], args[1]
os.makedirs(OUT, exist_ok=True)
JOBS = [
    ("farm/Farm Animals by @Quaternius/FBX/Cow.fbx", "zebu", {"main": (0.8, 0.78, 0.74), "dark": (0.62, 0.6, 0.56)}),
    ("vol2/Animal Pack Vol.2 by @Quaternius/FBX/Dog.fbx", "dog", {"main": (0.62, 0.45, 0.26), "dark": (0.3, 0.2, 0.12)}),
    ("vol2/Animal Pack Vol.2 by @Quaternius/FBX/Eagle.fbx", "kite", {"main": (0.28, 0.2, 0.14), "dark": (0.12, 0.09, 0.07)}),
    ("farm/Farm Animals by @Quaternius/FBX/Horse.fbx", "horse", {"main": (0.45, 0.3, 0.18), "dark": (0.12, 0.09, 0.07)}),
]
for path, name, tint in JOBS:
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.fbx(filepath=os.path.join(SRC, path))
    mats = sorted({m for o in bpy.data.objects if o.type == "MESH" for m in o.data.materials if m}, key=lambda m: m.name)
    print("ANIMAL", name, "mats", [(m.name, tuple(round(c, 2) for c in m.diffuse_color[:3])) for m in mats], "actions", [a.name for a in bpy.data.actions])
    for m in mats:
        lum = sum(m.diffuse_color[:3]) / 3
        col = tint["main"] if lum > 0.3 else tint["dark"]
        if name == "zebu" and lum > 0.85: col = (0.9, 0.88, 0.84)
        m.use_nodes = True
        b = m.node_tree.nodes.get("Principled BSDF")
        if b:
            b.inputs["Base Color"].default_value = (*col, 1)
            b.inputs["Roughness"].default_value = 0.85
            b.inputs["Alpha"].default_value = 1.0
        m.blend_method = "OPAQUE" if hasattr(m, "blend_method") else None
        if hasattr(m, "surface_render_method"): m.surface_render_method = "DITHERED"
        m.diffuse_color = (*col, 1)
    for o in bpy.data.objects:
        if o.type == "MESH":
            for p in o.data.polygons: p.use_smooth = True
    bpy.ops.export_scene.gltf(filepath=os.path.join(OUT, name + ".glb"), export_animations=True, export_animation_mode="ACTIONS", export_apply=False)
    print("WROTE", name)
