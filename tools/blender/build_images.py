"""
Buddha images for the niches, from museum 3D scans released CC0 by the Cleveland Museum of Art (openaccess-api):
  seated   — 1935.146 "Buddha Calling on Earth to Witness", Bihar, Tetravan (near Nālandā), Pāla period, 800s,
             chloritic schist (a stele: the Buddha in bhūmisparśa with attendants under an arched back slab);
  standing — 1966.30 "Standing Buddha", Kashmir, c. 900, brass (abhaya).
Neither is from Nālandā itself; they stand in, by analogy, for the stucco and stone images recorded in its niches.

  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/blender/build_images.py -- \
      library/private/cma apps/world/public/sculpture/images.glb

Each scan is centred, set on its base, its back at z = 0 facing +z (glTF), scaled to unit height, and decimated to
two levels of detail (near and far); textures are reduced to 1024 px (colour and normal).
"""
import bpy, sys, os, math
from mathutils import Vector, Matrix

SRC, OUT = sys.argv[sys.argv.index("--") + 1:][:2]
SCANS = {"seated": ("1935.146", 9000, 900), "standing": ("1966.30", 9000, 900)}

STUDY = "--study" in sys.argv

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
made = []
for name, (acc, near, far) in SCANS.items():
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=os.path.join(SRC, acc + ".glb"))
    objs = [o for o in bpy.data.objects if o not in before and o.type == "MESH"]
    for o in bpy.data.objects:
        o.select_set(o in objs)
    bpy.context.view_layer.objects.active = objs[0]
    if len(objs) > 1:
        bpy.ops.object.join()
    ob = bpy.context.view_layer.objects.active
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    bpy.ops.object.transform_apply(location=True, rotation=True, scale=True)
    pts = [v.co for v in ob.data.vertices]
    lo = Vector((min(p.x for p in pts), min(p.y for p in pts), min(p.z for p in pts)))
    hi = Vector((max(p.x for p in pts), max(p.y for p in pts), max(p.z for p in pts)))
    h = hi.z - lo.z
    # centre on x, base at z = 0, back (max y in Blender; the scans face −y) at y = 0, unit height
    ob.data.transform(Matrix.Scale(1 / h, 4) @ Matrix.Translation((-(lo.x + hi.x) / 2, -hi.y, -lo.z)))
    ob.data.update()
    for img in bpy.data.images:
        limit = 2048 if STUDY else 1024
        if img.size[0] > limit:
            img.scale(limit, limit)
    levels = (("study", 62000),) if STUDY else (("near", near), ("far", far))
    for lod, target in levels:
        c = ob.copy(); c.data = ob.data.copy(); scene.collection.objects.link(c)
        c.name = c.data.name = f"{name}_{lod}"
        d = c.modifiers.new("dec", "DECIMATE")
        d.ratio = min(1.0, target / max(1, len(c.data.polygons)))
        bpy.context.view_layer.objects.active = c
        with bpy.context.temp_override(object=c, active_object=c):
            bpy.ops.object.modifier_apply(modifier="dec")
        for p in c.data.polygons:
            p.use_smooth = True
        c["realHeight_m"] = round(h, 3)
        made.append(c)
        print("LOD", c.name, len(c.data.polygons), "faces; real height", round(h, 3))
    bpy.data.objects.remove(ob)

for o in bpy.data.objects:
    o.select_set(o in made)
os.makedirs(os.path.dirname(OUT), exist_ok=True)
bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_format="GLB", export_yup=True, export_extras=True,
                          export_image_format="JPEG", export_jpeg_quality=85)
print("WROTE", OUT)
