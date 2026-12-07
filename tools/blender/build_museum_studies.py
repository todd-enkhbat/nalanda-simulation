"""Make two compact CC0 inspection copies; retain the originals in library/private/cma."""
import bpy, sys
from pathlib import Path
from mathutils import Vector, Matrix
src,dest=map(Path,sys.argv[sys.argv.index("--")+1:])
dest.mkdir(parents=True,exist_ok=True)
for accession in ("1982.132","1971.167"):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(src/(accession+".glb")))
    objects=[o for o in bpy.context.scene.objects if o.type=="MESH"]
    bpy.ops.object.select_all(action="DESELECT")
    for ob in objects:
        ob.select_set(True)
    bpy.context.view_layer.objects.active=objects[0]
    if len(objects)>1:
        bpy.ops.object.join()
    ob=bpy.context.object
    bpy.ops.object.parent_clear(type="CLEAR_KEEP_TRANSFORM")
    bpy.ops.object.transform_apply(location=True,rotation=True,scale=True)
    corners=[Vector(v) for v in ob.bound_box]
    mid=sum(corners,Vector())/8
    h=max(v.z for v in corners)-min(v.z for v in corners)
    ob.data.transform(Matrix.Scale(1/h,4) @ Matrix.Translation(-mid))
    mod=ob.modifiers.new("decimate","DECIMATE")
    mod.ratio=min(1,15000/len(ob.data.polygons))
    bpy.ops.object.modifier_apply(modifier=mod.name)
    for image in bpy.data.images:
        w,h=image.size
        if max(w,h)>768:
            scale=768/max(w,h);image.scale(round(w*scale),round(h*scale));image.pack()
    bpy.ops.export_scene.gltf(filepath=str(dest/(accession+".glb")),use_selection=True,
        export_format="GLB",export_image_format="JPEG",export_jpeg_quality=82)
