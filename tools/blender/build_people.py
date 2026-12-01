"""
Build the rigged, animated people of Walk Nālandā from the CC0 Quaternius "Universal Animation Library" mannequin.

  /Applications/Blender.app/Contents/MacOS/Blender -b --factory-startup -P tools/blender/build_people.py -- <UAL.glb> <out.glb> [preview_dir]

The mannequin gets a face (nose, brow, ears, eyes) and is dressed in the three-robe set worn as Yijing describes it
inside the monastery: the lower robe (antarvāsa) to the shins, and the upper robe (uttarāsaṅga) over the left
shoulder leaving the right shoulder bare. Lay people wear the same cuts in white (in three.js the upper cloth is hidden
for servants). Materials are named Skin / Robe / Sash / Eye so the app can colour each person.

Animations kept from the library: Idle, talking idle, walk, formal walk, interact. Made here with IK and baked:
  SitCross  — cross-legged on the floor, hands in the lap (listening, meditation, chanting)
  SitTalk   — cross-legged, right hand gesturing (a teacher on the preaching seat)
  SitLow    — on a low stool, feet on the ground (the meal: 'chairs about seven inches high', Yijing)
  Anjali    — standing, palms joined at the chest (greeting)
"""
import bpy, bmesh, sys, os, math
from mathutils import Vector, Matrix

args = sys.argv[sys.argv.index("--") + 1:]
SRC, OUT = args[0], args[1]
PREVIEW = args[2] if len(args) > 2 else None

bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.ops.import_scene.gltf(filepath=SRC)
for o in list(bpy.data.objects):
    if o.name.startswith("Icosphere"):
        bpy.data.objects.remove(o)
rig = bpy.data.objects["Rig"]
body = bpy.data.objects["Mannequin"]
scene = bpy.context.scene
scene.render.fps = 30


def mat(name, rgb, rough=0.8):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    bsdf = m.node_tree.nodes["Principled BSDF"]
    bsdf.inputs["Base Color"].default_value = (*rgb, 1)
    bsdf.inputs["Roughness"].default_value = rough
    return m


SKIN, ROBE, SASH, EYE = mat("Skin", (0.45, 0.28, 0.18), 0.55), mat("Robe", (0.7, 0.3, 0.08), 0.95), mat("Sash", (0.6, 0.24, 0.07), 0.95), mat("Eye", (0.02, 0.015, 0.01), 0.3)

# ── body: one skin material ──
body.data.materials.clear()
body.data.materials.append(SKIN)
for p in body.data.polygons:
    p.material_index = 0

gi = {g.name: g.index for g in body.vertex_groups}


def weight(v, name):
    for g in v.groups:
        if g.group == gi[name]:
            return g.weight
    return 0.0


# head extent from the vertices bound to the head
hv = [body.matrix_world @ v.co for v in body.data.vertices if weight(v, "DEF-head") > 0.5]
hmin = Vector((min(p.x for p in hv), min(p.y for p in hv), min(p.z for p in hv)))
hmax = Vector((max(p.x for p in hv), max(p.y for p in hv), max(p.z for p in hv)))
hc = (hmin + hmax) / 2
hr = (hmax - hmin) / 2
print("HEAD", tuple(round(c, 3) for c in hc), tuple(round(c, 3) for c in hr))


def add_part(make, material, group, weights=None):
    """Create a mesh with a bpy.ops primitive call, bind it fully to one bone group and join it into the body."""
    bpy.ops.object.select_all(action="DESELECT")
    make()
    o = bpy.context.active_object
    o.data.materials.append(material)
    vg = o.vertex_groups.new(name=group)
    vg.add(list(range(len(o.data.vertices))), 1.0, "REPLACE")
    return o


front = hmin.y  # the face looks toward -Y
parts = []
# nose
parts.append(add_part(lambda: bpy.ops.mesh.primitive_cone_add(vertices=6, radius1=hr.x * 0.16, depth=hr.y * 0.35,
                                                              location=(hc.x, front - hr.y * 0.08, hc.z - hr.z * 0.12), rotation=(math.radians(100), 0, 0)), SKIN, "DEF-head"))
# brow ridge
parts.append(add_part(lambda: bpy.ops.mesh.primitive_uv_sphere_add(segments=10, ring_count=6, radius=1, location=(hc.x, front + hr.y * 0.12, hc.z + hr.z * 0.12),
                                                                    scale=(hr.x * 0.55, hr.y * 0.12, hr.z * 0.07)), SKIN, "DEF-head"))
for s in (-1, 1):
    # ears
    parts.append(add_part(lambda s=s: bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=1, location=(hc.x + s * hr.x * 0.98, hc.y + hr.y * 0.05, hc.z - hr.z * 0.02),
                                                                            scale=(hr.x * 0.1, hr.y * 0.17, hr.z * 0.26)), SKIN, "DEF-head"))
    # eyes
    parts.append(add_part(lambda s=s: bpy.ops.mesh.primitive_uv_sphere_add(segments=8, ring_count=6, radius=1, location=(hc.x + s * hr.x * 0.36, front + hr.y * 0.1, hc.z + hr.z * 0.02),
                                                                            scale=(hr.x * 0.13, hr.y * 0.06, hr.z * 0.07)), EYE, "DEF-head"))
for p in parts:
    p.select_set(True)
body.select_set(True)
bpy.context.view_layer.objects.active = body
bpy.ops.object.join()


# ── upper robe: a shell over the torso and left arm, right shoulder and chest bare (diagonal drape) ──
def shell(name, keep, push, material):
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bm.verts.ensure_lookup_table()
    dl = bm.verts.layers.deform.active
    names = {v: k for k, v in gi.items()}
    kept = set()
    for f in bm.faces:
        if f.material_index != 0:
            continue
        if all(keep(v.co, {names[g]: w for g, w in v[dl].items() if g in names}) for v in f.verts):
            kept.add(f)
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f not in kept], context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    bm.normal_update()
    for v in bm.verts:
        v.co += v.normal * push
    # cloth hides the muscles: smooth the shell
    bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.6, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.6, use_axis_x=True, use_axis_y=True, use_axis_z=True)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    for g in body.vertex_groups:
        o.vertex_groups.new(name=g.name)
    me.materials.clear()
    me.materials.append(material)
    o.parent = rig
    md = o.modifiers.new("Armature", "ARMATURE")
    md.object = rig
    return o


TORSO = {"DEF-hips", "DEF-spine.001", "DEF-spine.002", "DEF-spine.003", "DEF-shoulder.L", "DEF-upper_arm.L", "DEF-forearm.L", "DEF-shoulder.R"}


def upper(co, ws):
    if co.z < 0.86 or co.z > 1.52:
        return False
    if sum(w for n, w in ws.items() if n in TORSO) < 0.5:
        return False
    if co.x > 0.66:  # the robe ends above the left wrist
        return False
    # bare right shoulder and upper-right chest, along a diagonal from the left shoulder to the right hip
    if co.x < -0.02 and co.z > 1.18 + 0.9 * (co.x + 0.02) + 0.12:
        return False
    if co.x < -0.17:
        return False
    return True


sash = shell("Sash", upper, 0.028, SASH)


# ── lower robe: a skirt from the waist to the shins, weights transferred from the body ──
def skirt():
    rings = [(1.02, 0.155, 0.13), (0.96, 0.17, 0.14), (0.82, 0.2, 0.15), (0.6, 0.215, 0.155), (0.4, 0.225, 0.16), (0.22, 0.235, 0.165)]
    N = 32
    bm = bmesh.new()
    loops = []
    for z, rx, ry in rings:
        loop = []
        for k in range(N):
            a = 2 * math.pi * k / N
            fold = 1 + 0.035 * math.sin(a * 8) * (1.02 - z)
            loop.append(bm.verts.new((math.cos(a) * rx * fold, 0.02 + math.sin(a) * ry * fold, z)))
        loops.append(loop)
    for i in range(len(loops) - 1):
        for k in range(N):
            bm.faces.new((loops[i][k], loops[i][(k + 1) % N], loops[i + 1][(k + 1) % N], loops[i + 1][k]))
    bm.normal_update()
    me = bpy.data.meshes.new("Robe")
    bm.to_mesh(me)
    o = bpy.data.objects.new("Robe", me)
    scene.collection.objects.link(o)
    me.materials.append(ROBE)
    for g in body.vertex_groups:
        o.vertex_groups.new(name=g.name)
    dt = o.modifiers.new("dt", "DATA_TRANSFER")
    dt.object = body
    dt.use_vert_data = True
    dt.data_types_verts = {"VGROUP_WEIGHTS"}
    dt.vert_mapping = "POLYINTERP_NEAREST"
    dt.layers_vgroup_select_src = "ALL"
    dt.layers_vgroup_select_dst = "NAME"
    bpy.context.view_layer.objects.active = o
    bpy.ops.object.datalayout_transfer(modifier="dt")
    bpy.ops.object.modifier_apply(modifier="dt")
    # the skirt hangs between the legs: blend each ring's thigh/shin weights so it does not split into trousers
    LEG = ("thigh", "shin", "foot")
    for v in o.data.vertices:
        ws = {o.vertex_groups[g.group].name: g.weight for g in v.groups}
        part = {k: sum(w for n, w in ws.items() if k in n) for k in LEG}
        tot = sum(part.values())
        if tot <= 0:
            continue
        mix = 0.5 + 0.5 * max(-1, min(1, v.co.x / 0.14))  # 0 = right leg, 1 = left leg
        for k in LEG:
            for s, share in (("L", mix), ("R", 1 - mix)):
                o.vertex_groups[f"DEF-{k}.{s}"].add([v.index], part[k] * share, "REPLACE")
    o.parent = rig
    md = o.modifiers.new("Armature", "ARMATURE")
    md.object = rig
    return o


robe = skirt()

# ── baked poses ──
bpy.context.view_layer.objects.active = rig
rig.select_set(True)
bpy.ops.object.mode_set(mode="POSE")
pb = rig.pose.bones


def empty(name, loc):
    e = bpy.data.objects.new(name, None)
    e.location = loc
    scene.collection.objects.link(e)
    return e


def ik(bone, target, pole, pole_angle=-math.pi / 2):
    c = pb[bone].constraints.new("IK")
    c.target = target
    c.pole_target = pole
    c.pole_angle = pole_angle
    c.chain_count = 2
    return c


def clear_constraints():
    for b in pb:
        for c in list(b.constraints):
            b.constraints.remove(c)


def bake(name, base, frames, setup):
    """Start from a library action, add IK and hip offsets via setup(frame), bake to a new action."""
    src = bpy.data.actions[base]
    rig.animation_data.action = src
    targets = setup()
    act = bpy.data.actions.new(name)
    keyed = []
    for f in range(frames + 1):
        scene.frame_set(int(src.frame_range[0]) + f % max(1, int(src.frame_range[1] - src.frame_range[0])))
        targets(f)
        bpy.context.view_layer.update()
        keyed.append({b.name: b.matrix.copy() for b in pb})
    clear_constraints()
    rig.animation_data.action = act
    for b in pb:
        b.location = (0, 0, 0); b.rotation_quaternion = (1, 0, 0, 0); b.scale = (1, 1, 1)
    for f, mats in enumerate(keyed):
        # write armature-space matrices back, parents first
        for b in pb:
            b.matrix = mats[b.name]
            bpy.context.view_layer.update()
        for b in pb:
            b.rotation_mode = "QUATERNION"
            b.keyframe_insert("location", frame=f)
            b.keyframe_insert("rotation_quaternion", frame=f)
    for o in [o for o in scene.objects if o.type == "EMPTY"]:
        bpy.data.objects.remove(o)
    print("BAKED", name, frames)
    return act


def aim(name, head, target):
    """Point a pose bone from `head` toward `target` (armature space) by the smallest rotation from its rest direction."""
    rest = rig.data.bones[name].matrix_local
    d0 = rest.to_3x3().col[1].normalized()
    q = d0.rotation_difference((target - head).normalized())
    pb[name].matrix = Matrix.Translation(head) @ (q.to_matrix() @ rest.to_3x3()).to_4x4()
    bpy.context.view_layer.update()


def limb(upper, lower, target, pole):
    """Analytic two-bone solve: place the joint toward `pole`, the end on `target`."""
    S = pb[upper].head.copy()
    a, b = rig.data.bones[upper].length, rig.data.bones[lower].length
    T = Vector(target)
    d = min((T - S).length, a + b - 1e-4)
    u = (T - S).normalized()
    x = (a * a - b * b + d * d) / (2 * d)
    hgt = math.sqrt(max(a * a - x * x, 0))
    side = Vector(pole) - u * Vector(pole).dot(u)
    side.normalize()
    J = S + u * x + side * hgt
    aim(upper, S, J)
    aim(lower, pb[lower].head.copy(), S + u * d)


def set_hips(z, dy=0.0):
    hb = pb["DEF-hips"]
    hb.location = (0, 0, 0)
    bpy.context.view_layer.update()
    cur = hb.head.copy()
    hb.matrix = Matrix.Translation(Vector((0, dy, z - cur.z))) @ hb.matrix
    bpy.context.view_layer.update()


def cross_legged(talk=False):
    def setup():
        def per(f):
            set_hips(0.22, 0.03)
            hz = pb["DEF-hips"].head.z
            # left shin crosses in front of the right; knees out to the sides and low
            limb("DEF-thigh.L", "DEF-shin.L", (-0.1, -0.2, 0.07), (1, -0.35, -0.25))
            limb("DEF-thigh.R", "DEF-shin.R", (0.1, -0.29, 0.08), (-1, -0.35, -0.25))
            # hands resting in the lap (dhyāna), or the right hand gesturing while teaching
            limb("DEF-upper_arm.L", "DEF-forearm.L", (0.05, -0.24, hz + 0.1), (1, 0.6, -0.2))
            if talk:
                t = 2 * math.pi * f / 70
                limb("DEF-upper_arm.R", "DEF-forearm.R", (-0.2 - 0.04 * math.sin(t), -0.3, hz + 0.38 + 0.07 * math.sin(2 * t)), (-1, 0.4, -0.6))
            else:
                limb("DEF-upper_arm.R", "DEF-forearm.R", (-0.05, -0.24, hz + 0.11), (-1, 0.6, -0.2))
        return per
    return setup


def sit_low():
    def setup():
        def per(f):
            set_hips(0.34, 0.06)
            limb("DEF-thigh.L", "DEF-shin.L", (0.15, -0.42, 0.06), (0.25, -1, 0.6))
            limb("DEF-thigh.R", "DEF-shin.R", (-0.15, -0.42, 0.06), (-0.25, -1, 0.6))
            hz = pb["DEF-hips"].head.z
            limb("DEF-upper_arm.L", "DEF-forearm.L", (0.13, -0.36, hz + 0.2), (1, 0.5, -0.3))
            limb("DEF-upper_arm.R", "DEF-forearm.R", (-0.13, -0.36, hz + 0.2), (-1, 0.5, -0.3))
        return per
    return setup


def anjali():
    def setup():
        def per(f):
            limb("DEF-upper_arm.L", "DEF-forearm.L", (0.025, -0.2, 1.3), (1, 0.4, -1))
            limb("DEF-upper_arm.R", "DEF-forearm.R", (-0.025, -0.2, 1.3), (-1, 0.4, -1))
        return per
    return setup


bake("SitCross", "Idle_Loop", 60, cross_legged())
if not os.environ.get("ONLY"):
    bake("SitTalk", "Idle_Talking_Loop", 70, cross_legged(talk=True))
    bake("SitLow", "Idle_Loop", 60, sit_low())
    bake("Anjali", "Idle_Loop", 60, anjali())

KEEP = {"Idle_Loop", "Idle_Talking_Loop", "Walk_Loop", "Walk_Formal_Loop", "Interact", "SitCross", "SitTalk", "SitLow", "Anjali"}
for a in list(bpy.data.actions):
    if a.name not in KEEP:
        bpy.data.actions.remove(a)
bpy.ops.object.mode_set(mode="OBJECT")

# previews: each action at a mid frame, front three-quarter view
if PREVIEW:
    os.makedirs(PREVIEW, exist_ok=True)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    scene.collection.objects.link(cam)
    cam.location = (1.7, -2.6, 1.2)
    cam.rotation_euler = (math.radians(82), 0, math.radians(33))
    scene.camera = cam
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.rotation_euler = (0.7, 0.2, 0.6)
    scene.collection.objects.link(sun)
    scene.render.engine = "BLENDER_WORKBENCH"
    scene.display.shading.color_type = "MATERIAL"
    scene.render.resolution_x, scene.render.resolution_y = 360, 480
    for a in sorted(KEEP & set(bpy.data.actions.keys())) if not os.environ.get("ONLY") else ["SitCross"]:
        rig.animation_data.action = bpy.data.actions[a]
        scene.frame_set(int(bpy.data.actions[a].frame_range[0] + 10))
        scene.render.filepath = os.path.join(PREVIEW, a + os.environ.get("TAG", "") + ".png")
        bpy.ops.render.render(write_still=True)

# export: all actions as glTF animations
rig.animation_data.action = bpy.data.actions["Idle_Loop"]
for o in scene.objects:
    o.select_set(o.type in ("MESH", "ARMATURE"))
bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_animations=True, export_animation_mode="ACTIONS",
                          export_skins=True, export_morph=False, export_apply=False, export_yup=True)
print("WROTE", OUT)
