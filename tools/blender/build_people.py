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
  Daily life (Yijing's day): Sweep (bent over a short broom), WalkHeadPot (water-pot on the head), WalkBook (a book
  held at the chest), Toothwood (dawn), Write (incising a palm leaf), Bow (at a shrine), WalkLamp (lighting the
  lamps), WalkElder / IdleElder (an old monk's stoop); and from the library Fixing_Kneeling (washing, cooking,
  weeding) and Crouch_Idle_Loop (squatting at rest).
  Props bound to one bone each and shown by the app per clip: Broom, HeadPot, Book, Stick, Leaf, Stylus, Lamp,
  LampFlame, LapBook; Hair for lay people.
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
if True:
    bake("SitTalk", "Idle_Talking_Loop", 70, cross_legged(talk=True))
    bake("SitLow", "Idle_Loop", 60, sit_low())
    bake("Anjali", "Idle_Loop", 60, anjali())

# ── daily-life poses (all from library actions, arms and spine re-posed and baked) ──
def bend(angle, bones=("DEF-spine.001", "DEF-spine.002")):
    """Bend the upper body forward (toward −Y, the way the figure faces) about each bone's own base."""
    for b in bones:
        hb = pb[b]
        piv = hb.head.copy()
        hb.matrix = Matrix.Translation(piv) @ Matrix.Rotation(angle / len(bones), 4, "X") @ Matrix.Translation(-piv) @ hb.matrix
        bpy.context.view_layer.update()


def clip_len(name):
    fr = bpy.data.actions[name].frame_range
    return int(fr[1] - fr[0])


HEAD_TOP = hc.z + hr.z * 1.0
MOUTH = Vector((hc.x, front - 0.01, hc.z - hr.z * 0.45))


def sweep():
    # bent low at the waist over a short broom (the South Asian way), the right hand swinging it side to side,
    # the left hand resting on the knee
    def setup():
        def per(f):
            set_hips(pb["DEF-hips"].head.z - 0.08, 0.04)
            bend(0.95)
            t = 2 * math.pi * f / 60
            limb("DEF-upper_arm.R", "DEF-forearm.R", (-0.12 + 0.22 * math.sin(t), -0.5, 0.42 + 0.03 * math.cos(2 * t)), (-1, 0.3, 0.4))
            limb("DEF-upper_arm.L", "DEF-forearm.L", (0.13, -0.22, 0.52), (1, 0.4, 0.2))
        return per
    return setup


def head_pot(base_walk=True):
    # a water-pot carried on the head, steadied with the left hand; the right arm swings as in the walk
    def setup():
        def per(f):
            limb("DEF-upper_arm.L", "DEF-forearm.L", (0.13, -0.02, HEAD_TOP + 0.12), (1, 0.2, -0.3))
        return per
    return setup


def book_walk():
    # a palm-leaf book held in both hands at the chest
    def setup():
        def per(f):
            limb("DEF-upper_arm.L", "DEF-forearm.L", (0.11, -0.24, 1.12), (1, 0.5, -0.6))
            limb("DEF-upper_arm.R", "DEF-forearm.R", (-0.11, -0.24, 1.12), (-1, 0.5, -0.6))
        return per
    return setup


def toothwood():
    # chewing a twig of tooth-wood: right hand at the mouth, working it a little
    def setup():
        def per(f):
            t = 2 * math.pi * f / 60
            # the wrist below and in front of the chin, so the hand comes up to the mouth
            limb("DEF-upper_arm.R", "DEF-forearm.R", (MOUTH.x - 0.07 + 0.012 * math.sin(3 * t), MOUTH.y - 0.15, MOUTH.z - 0.24), (-0.6, 0.3, -1))
        return per
    return setup


def write():
    # cross-legged, a palm leaf held in the left hand on the knee, the stylus in the right working along it
    def setup():
        base = cross_legged()()
        def per(f):
            base(f)
            hz = pb["DEF-hips"].head.z
            t = 2 * math.pi * f / 70
            bend(0.25)
            limb("DEF-upper_arm.L", "DEF-forearm.L", (0.08, -0.33, hz + 0.18), (1, 0.6, -0.2))
            limb("DEF-upper_arm.R", "DEF-forearm.R", (-0.04 + 0.07 * math.sin(t), -0.36, hz + 0.21), (-1, 0.6, -0.2))
        return per
    return setup


def bow():
    # palms joined, bowing slowly toward the shrine and rising again
    def setup():
        def per(f):
            s = math.sin(math.pi * f / 90) ** 2
            bend(0.75 * s)
            sh = pb["DEF-spine.003"].head
            limb("DEF-upper_arm.L", "DEF-forearm.L", (0.025, sh.y - 0.2, sh.z - 0.12), (1, 0.4, -1))
            limb("DEF-upper_arm.R", "DEF-forearm.R", (-0.025, sh.y - 0.2, sh.z - 0.12), (-1, 0.4, -1))
        return per
    return setup


def lamp_walk():
    # carrying a small clay lamp before the chest in the right hand, the left cupped round the flame
    def setup():
        def per(f):
            limb("DEF-upper_arm.R", "DEF-forearm.R", (-0.06, -0.33, 1.08), (-1, 0.5, -0.6))
            limb("DEF-upper_arm.L", "DEF-forearm.L", (0.05, -0.3, 1.14), (1, 0.5, -0.6))
        return per
    return setup


def elder(angle):
    def setup():
        def per(f):
            bend(angle, ("DEF-spine.001", "DEF-spine.002", "DEF-spine.003"))
        return per
    return setup


bake("Sweep", "Idle_Loop", 60, sweep())
bake("WalkHeadPot", "Walk_Loop", clip_len("Walk_Loop"), head_pot())
bake("WalkBook", "Walk_Formal_Loop", clip_len("Walk_Formal_Loop"), book_walk())
bake("Toothwood", "Idle_Loop", 60, toothwood())
bake("Write", "Idle_Loop", 70, write())
bake("Bow", "Idle_Loop", 90, bow())
bake("WalkLamp", "Walk_Formal_Loop", clip_len("Walk_Formal_Loop"), lamp_walk())
bake("WalkElder", "Walk_Formal_Loop", clip_len("Walk_Formal_Loop"), elder(0.32))
bake("IdleElder", "Idle_Loop", 60, elder(0.28))


# ── props: each a small mesh bound wholly to one bone, placed where it belongs in a given baked pose ──
def pose_at(action, frame):
    rig.animation_data.action = bpy.data.actions[action]
    scene.frame_set(frame)
    bpy.context.view_layer.update()


def mesh_from(bm, name, material):
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    if isinstance(material, list):
        for m in material:
            me.materials.append(m)
    else:
        me.materials.append(material)
    return o


def bind(o, bone, M_rest):
    o.data.transform(M_rest)
    o.data.update()
    for g in body.vertex_groups:
        o.vertex_groups.new(name=g.name)
    o.vertex_groups[bone].add(list(range(len(o.data.vertices))), 1.0, "REPLACE")
    o.parent = rig
    md = o.modifiers.new("Armature", "ARMATURE")
    md.object = rig
    return o


def prop(name, build, material, bone, action, frame, place):
    """build(bm) makes the prop around its own origin; place() gives its armature-space matrix in the pose."""
    pose_at(action, frame)
    B_pose = pb[bone].matrix.copy()
    M_pose = place()
    B_rest = rig.data.bones[bone].matrix_local.copy()
    bm = bmesh.new()
    build(bm)
    o = mesh_from(bm, name, material)
    return bind(o, bone, B_rest @ B_pose.inverted() @ M_pose)


def frame_to(origin, z_dir, x_hint=Vector((1, 0, 0))):
    """Matrix at `origin` whose local +Z points along z_dir, local X as close to x_hint as possible."""
    z = z_dir.normalized()
    x = (x_hint - z * x_hint.dot(z)).normalized()
    y = z.cross(x)
    M = Matrix((x, y, z)).transposed().to_4x4()
    M.translation = origin
    return M


def grip(bone):
    b = pb[bone]
    return b.head + (b.tail - b.head) * 0.75


STRAW, TERRA, LEAF, WOOD, FLAME, HAIR = mat("Straw", (0.62, 0.5, 0.28), 0.9), mat("Terracotta", (0.52, 0.24, 0.13), 0.6), mat("Leaf", (0.78, 0.66, 0.42), 0.7), mat("Wood", (0.25, 0.16, 0.1), 0.8), mat("Flame", (1.0, 0.6, 0.2), 0.5), mat("Hair", (0.03, 0.025, 0.02), 0.6)
FLAME.node_tree.nodes["Principled BSDF"].inputs["Emission Color"].default_value = (1.0, 0.55, 0.15, 1)
FLAME.node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 6.0


def b_broom(bm):
    # a short broom of grass stems: bound handle above, splayed bundle below (local −Z down from the grip)
    bmesh.ops.create_cone(bm, cap_ends=True, segments=8, radius1=0.02, radius2=0.018, depth=0.14, matrix=Matrix.Translation((0, 0, -0.04)))
    bmesh.ops.create_cone(bm, cap_ends=True, segments=10, radius1=0.08, radius2=0.022, depth=0.34, matrix=Matrix.Translation((0, 0, -0.28)))


def b_pot(bm):
    bmesh.ops.create_uvsphere(bm, u_segments=12, v_segments=8, radius=0.15, matrix=Matrix.Translation((0, 0, 0.13)) @ Matrix.Diagonal((1, 1, 0.82, 1)))
    bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=0.06, radius2=0.075, depth=0.07, matrix=Matrix.Translation((0, 0, 0.28)))
    # the cloth ring (ḍaḷī) under the pot
    bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=0.08, radius2=0.08, depth=0.03, matrix=Matrix.Translation((0, 0, 0.01)))


def b_book(bm):
    bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Diagonal((0.42, 0.07, 0.035, 1)))


def b_stick(bm):
    bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.006, radius2=0.006, depth=0.16, matrix=Matrix.Translation((0, 0, 0.08)))


def b_leaf(bm):
    bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Diagonal((0.36, 0.05, 0.004, 1)))


def b_stylus(bm):
    bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.004, radius2=0.0015, depth=0.14, matrix=Matrix.Translation((0, 0, -0.05)))


def b_lamp(bm):
    bmesh.ops.create_cone(bm, cap_ends=True, segments=12, radius1=0.035, radius2=0.06, depth=0.03, matrix=Matrix.Translation((0, 0, 0.015)))


def b_flame(bm):
    bmesh.ops.create_cone(bm, cap_ends=True, segments=6, radius1=0.01, radius2=0.0, depth=0.04, matrix=Matrix.Translation((0.03, 0, 0.05)))


Z = Vector((0, 0, 1))
prop("Broom", b_broom, STRAW, "DEF-hand.R", "Sweep", 15, lambda: frame_to(grip("DEF-hand.R"), Vector((0.1, 0.6, 1.0))))
prop("HeadPot", b_pot, TERRA, "DEF-head", "WalkHeadPot", 8, lambda: frame_to(Vector((hc.x, hc.y + 0.01, HEAD_TOP - 0.01)) + (pb["DEF-head"].head - rig.data.bones["DEF-head"].head_local), Z))
prop("Book", b_book, LEAF, "DEF-hand.R", "WalkBook", 8, lambda: frame_to((grip("DEF-hand.R") + grip("DEF-hand.L")) / 2 + Vector((0, 0.0, 0.03)), Z))
prop("Stick", b_stick, WOOD, "DEF-hand.R", "Toothwood", 10, lambda: frame_to(grip("DEF-hand.R"), MOUTH - grip("DEF-hand.R")))
prop("Leaf", b_leaf, LEAF, "DEF-hand.L", "Write", 10, lambda: frame_to(grip("DEF-hand.L") + Vector((-0.12, -0.02, 0.02)), Z))
prop("Stylus", b_stylus, WOOD, "DEF-hand.R", "Write", 10, lambda: frame_to(grip("DEF-hand.R"), Vector((0.2, -0.3, 1.0))))
prop("Lamp", b_lamp, TERRA, "DEF-hand.R", "WalkLamp", 8, lambda: frame_to(grip("DEF-hand.R") + Vector((0, 0, 0.03)), Z))
prop("LampFlame", b_flame, FLAME, "DEF-hand.R", "WalkLamp", 8, lambda: frame_to(grip("DEF-hand.R") + Vector((0, 0, 0.03)), Z))
prop("LapBook", b_book, LEAF, "DEF-hips", "SitCross", 10, lambda: frame_to(Vector((0, pb["DEF-hips"].head.y - 0.27, pb["DEF-hips"].head.z + 0.1)), Z))


# hair for lay people: a close cap over the crown and back of the head, and a knot at the back
def b_hair(bm):
    bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=1, matrix=Matrix.Translation(hc) @ Matrix.Diagonal((hr.x * 1.07, hr.y * 1.07, hr.z * 1.06, 1)))
    cut = [v for v in bm.verts if (v.co.z < hc.z - hr.z * 0.05) or (v.co.y < front + hr.y * 0.45 and v.co.z < hc.z + hr.z * 0.55)]
    bmesh.ops.delete(bm, geom=cut, context="VERTS")
    bmesh.ops.create_uvsphere(bm, u_segments=8, v_segments=6, radius=hr.x * 0.38, matrix=Matrix.Translation((hc.x, hc.y + hr.y * 1.0, hc.z + hr.z * 0.3)))


bmh = bmesh.new()
b_hair(bmh)
bind(mesh_from(bmh, "Hair", HAIR), "DEF-head", Matrix.Identity(4))
for nm in ("Broom", "HeadPot", "Book", "Stick", "Leaf", "Stylus", "Lamp", "LampFlame", "LapBook", "Hair"):
    print("PROP", nm, len(bpy.data.objects[nm].data.vertices))

KEEP = {"Idle_Loop", "Idle_Talking_Loop", "Walk_Loop", "Walk_Formal_Loop", "Interact", "SitCross", "SitTalk", "SitLow", "Anjali",
        "Sweep", "WalkHeadPot", "WalkBook", "Toothwood", "Write", "Bow", "WalkLamp", "WalkElder", "IdleElder", "Fixing_Kneeling", "Crouch_Idle_Loop"}
for a in list(bpy.data.actions):
    if a.name not in KEEP:
        bpy.data.actions.remove(a)
bpy.ops.object.mode_set(mode="OBJECT")

# tools/blender/build_humans.py runs this file as its first stage (poses authored on the mannequin) and carries on
STAGE = bool(os.environ.get("PEOPLE_STAGE"))

# previews: each action at a mid frame, front three-quarter view
if PREVIEW and not STAGE:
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
    PROPS = {"Sweep": ["Broom"], "WalkHeadPot": ["HeadPot"], "WalkBook": ["Book"], "Toothwood": ["Stick"], "Write": ["Leaf", "Stylus"],
             "WalkLamp": ["Lamp", "LampFlame"], "SitCross": ["LapBook"], "Crouch_Idle_Loop": ["Hair"]}
    ALL = {n for v in PROPS.values() for n in v}
    for a in sorted(KEEP & set(bpy.data.actions.keys())) if not os.environ.get("ONLY") else ["SitCross"]:
        for n in ALL:
            bpy.data.objects[n].hide_render = n not in PROPS.get(a, [])
        rig.animation_data.action = bpy.data.actions[a]
        scene.frame_set(int(bpy.data.actions[a].frame_range[0] + 10))
        scene.render.filepath = os.path.join(PREVIEW, a + os.environ.get("TAG", "") + ".png")
        bpy.ops.render.render(write_still=True)

for o in scene.objects:
    o.hide_render = False
if not STAGE:
    # export: all actions as glTF animations
    rig.animation_data.action = bpy.data.actions["Idle_Loop"]
    for o in scene.objects:
        o.select_set(o.type in ("MESH", "ARMATURE"))
    bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_animations=True, export_animation_mode="ACTIONS",
                              export_skins=True, export_morph=False, export_apply=False, export_yup=True)
    print("WROTE", OUT)
