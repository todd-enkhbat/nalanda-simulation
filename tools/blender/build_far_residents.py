"""Bake distant poses from the same dressed MakeHuman rig used at arm's length.
blender -b -P tools/blender/build_far_residents.py -- people.glb poses.json
"""
import bpy, sys, json
from pathlib import Path
src, dest = sys.argv[sys.argv.index("--")+1:]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=src)
rig = next(o for o in bpy.data.objects if o.type == "ARMATURE")
anim = rig.animation_data
for track in anim.nla_tracks:
    track.mute = True
parts = [('Body_V0',270,0),('Robe_V0',165,1),('Sash_V0',65,2)]
# Collapse each part in the bind pose, once. All baked frames then share topology.
for name,budget,_ in parts:
    ob=bpy.data.objects[name]
    mod=ob.modifiers.new("silhouette","DECIMATE")
    mod.ratio=min(1,budget/max(1,len(ob.data.polygons)))
    ob.modifiers.move(len(ob.modifiers)-1,0)
    bpy.context.view_layer.objects.active=ob
    bpy.ops.object.modifier_apply(modifier=mod.name)
poses = {}
for name, clip, phase in [('standing','Idle_Loop',0.3),('seated','SitCross',0.5),
                          ('strideA','Walk_Loop',0.17),('strideB','Walk_Loop',0.67)]:
    action = next(a for a in bpy.data.actions if a.name == clip or a.name.startswith(clip+"_"))
    anim.action = action
    anim.action_slot = action.slots[0]
    start,end = action.frame_range
    bpy.context.scene.frame_set(round(start+(end-start)*phase))
    deps = bpy.context.evaluated_depsgraph_get()
    positions, faces, cloth = [], [], []
    for part, _, fabric in parts:
        obj = bpy.data.objects[part].evaluated_get(deps)
        mesh = bpy.data.meshes.new_from_object(obj)
        mesh.transform(obj.matrix_world)
        mesh.calc_loop_triangles()
        offset=len(positions)
        for v in mesh.vertices:
            x,y,z=v.co
            positions.append([round(x,4),round(z,4),round(-y,4)])
            cloth.append(fabric)
        faces.extend(offset+i for tri in mesh.loop_triangles for i in tri.vertices)
        bpy.data.meshes.remove(mesh)
    bottom = min(p[1] for p in positions)
    for p in positions:
        p[1]=round(p[1]-bottom,4)
    poses[name]=[c for p in positions for c in p]
    if name=="standing":
        poses.update(index=faces,fabric=cloth)
    else:
        assert poses["index"]==faces
    print(name,'height',max(p[1] for p in positions),'triangles',len(faces)//3)
Path(dest).write_text(json.dumps(poses,separators=(',',':'))+'\n')
