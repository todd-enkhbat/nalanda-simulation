"""Check the posed cloth against the knee and shin in the saved walk.
blender -b assets/dist/film/shot-3.blend --python-exit-code 1 -P tools/blender/verify_stride.py
"""
import bpy
from mathutils.bvhtree import BVHTree

scene = bpy.context.scene
robe = bpy.data.objects["Tucked under-robe"]
body = next(o for o in robe.parent.children if o.name.startswith("Body"))
for part in (body, robe):
    for mod in part.modifiers:
        if mod.type == "SUBSURF":
            mod.levels = mod.render_levels
        mod.show_viewport = mod.show_render

# These meshes share the same rig and local frame. The lower and upper
# edges are open. Check only the band that should enclose the bent knee.
clashes = {}
for frame in range(1, scene.frame_end + 1):
    scene.frame_set(frame)
    deps = bpy.context.evaluated_depsgraph_get()
    mesh = body.evaluated_get(deps).data
    legs = BVHTree.FromObject(body, deps)
    cloth = BVHTree.FromObject(robe, deps)
    count = sum(1 for a, _ in legs.overlap(cloth) if .21 < mesh.polygons[a].center.z < .69)
    if count:
        clashes[frame] = count
print("Under-robe knee band", scene.frame_end, "frames. Intersections:", clashes, flush=True)
if clashes:
    raise ValueError("Inspect the stride at the listed frames.")
