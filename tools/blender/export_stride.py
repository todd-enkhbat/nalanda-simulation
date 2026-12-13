"""Write a small optional walk cycle for the close browser camera.
blender -b assets/dist/film/shot-3.blend -P tools/blender/export_stride.py
"""
from pathlib import Path

import bpy
import numpy as np

root = Path(__file__).resolve().parents[2]
scene = bpy.context.scene
panels = [("Over the shoulder",92,92,49,43),("Tucked under-robe",104,42,53,22)]
# The exported Walk_Formal_Loop spans 25.6 frames at 24fps. Sample one
# settled cycle away from the start-up transient and align to action time.
rig = bpy.data.objects[panels[0][0]].parent
strip = rig.animation_data.nla_tracks[0].strips[0]
period = (strip.action_frame_end-strip.action_frame_start)*strip.scale
out = []
for frame in range(16):
    t = strip.frame_start+period*(2+frame/16)
    scene.frame_set(int(t),subframe=t-int(t))
    for name,w,h,nx,ny in panels:
        piece = bpy.data.objects[name]
        keys = piece.data.shape_keys.key_blocks
        xyz = np.zeros((h*w,3),dtype="f")
        for k in keys[1:]:
            if k.value > 0:
                a = np.empty_like(xyz)
                k.data.foreach_get("co",a.ravel())
                xyz += a*k.value
        samples = xyz.reshape(h,w,3)[np.rint(np.linspace(0,h-1,ny)).astype(int)]
        samples = samples[:,np.rint(np.linspace(0,w-1,nx)).astype(int)]
        out.append(np.rint(10000*samples).astype("<i2").tobytes())
target = root/"apps/world/public/people/stride.bin"
target.write_bytes(b"".join(out))
print("Stride",period,target,target.stat().st_size)
