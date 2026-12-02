"""
Build the people of Walk Nālandā as realistic human bodies (CC0 MakeHuman base mesh and skins, made with MPFB2),
animated with the poses authored on the Quaternius mannequin in build_people.py.

  BLENDER_USER_RESOURCES=library/private/mpfb/bres \
  /Applications/Blender.app/Contents/MacOS/Blender -b -P tools/blender/build_humans.py -- <UAL.glb> <out.glb> [preview_dir]

(MPFB2 2.0.18 from extensions.blender.org installed into that private resource folder, with the MakeHuman system
asset pack unzipped into its user data folder; see docs/ASSETS or ATTRIBUTION.md.)

Stages:
  1. build_people.py runs as it is (PEOPLE_STAGE=1): the mannequin gets all its baked daily-life clips and props.
  2. Seven bodies are made with MakeHuman's macros (all men: the monastery and its servants), each with eyes and
     eyebrows and a skin texture: V0 adult, V1 young, V2 old, V3 heavy, V4 labourer, V5 East Asian (pilgrims from
     China), V6 boy (the lay pupils). Each is posed into the mannequin's rest pose (T-pose, straight legs), that pose
     applied as its rest, and then conformed to V0's skeleton, so all seven share one rig and one set of clips.
  3. Every clip is retargeted from the mannequin to that rig (each bone's swing from rest copied in world space;
     the hips' motion scaled by leg length), keyed on rotation only, with the hips' location.
  4. Each body is dressed (lower robe to the shins, upper robe over the left shoulder; MakeHuman short hair for lay
     people, shown by the app), and the
     props move across to the matching bones.
"""
import bpy, bmesh, sys, os, math
from mathutils import Vector, Matrix, Quaternion
from bl_ext.user_default.mpfb.services.humanservice import HumanService
from bl_ext.user_default.mpfb.services.locationservice import LocationService

args = sys.argv[sys.argv.index("--") + 1:]
SRC, OUT = args[0], args[1]
PREVIEW = args[2] if len(args) > 2 else None
HERE = os.path.dirname(os.path.abspath(__file__))
DATA = LocationService.get_user_data()

# ── stage 1: the mannequin with its clips and props ──
os.environ["PEOPLE_STAGE"] = "1"
sys.argv = [sys.argv[0], "--", SRC, OUT]
G = {"__name__": "__main__", "__file__": os.path.join(HERE, "build_people.py")}
exec(compile(open(G["__file__"]).read(), G["__file__"], "exec"), G)
scene = bpy.context.scene
ual = bpy.data.objects["Rig"]
if bpy.context.object and bpy.context.object.mode != "OBJECT":
    bpy.ops.object.mode_set(mode="OBJECT")
UW = ual.matrix_world.copy()
SRC_ACTIONS = [a.name for a in bpy.data.actions]
UAL_OBJECTS = [o for o in scene.objects if o == ual or o.parent == ual]
UAL_H = max((UW @ v.co).z for v in bpy.data.objects["Mannequin"].data.vertices)
print("UAL height", round(UAL_H, 3), "clips", len(SRC_ACTIONS))

# mannequin bone → MakeHuman game-engine bone
MAP = {"root": "Root", "DEF-hips": "pelvis", "DEF-spine.001": "spine_01", "DEF-spine.002": "spine_02", "DEF-spine.003": "spine_03",
       "DEF-neck": "neck_01", "DEF-head": "head"}
for S, s in (("L", "l"), ("R", "r")):
    MAP.update({f"DEF-shoulder.{S}": f"clavicle_{s}", f"DEF-upper_arm.{S}": f"upperarm_{s}", f"DEF-forearm.{S}": f"lowerarm_{s}",
                f"DEF-hand.{S}": f"hand_{s}", f"DEF-thigh.{S}": f"thigh_{s}", f"DEF-shin.{S}": f"calf_{s}", f"DEF-foot.{S}": f"foot_{s}",
                f"DEF-toe.{S}": f"ball_{s}"})
    for f in ("index", "middle", "ring", "pinky"):
        for i in (1, 2, 3):
            MAP[f"DEF-f_{f}.0{i}.{S}"] = f"{f}_0{i}_{s}"
    for i in (1, 2, 3):
        MAP[f"DEF-thumb.0{i}.{S}"] = f"thumb_0{i}_{s}"
INV = {v: k for k, v in MAP.items()}


def ual_rest(name):
    return UW @ ual.data.bones[name].matrix_local


def order(arm):
    out, todo = [], [b for b in arm.data.bones if b.parent is None]
    while todo:
        b = todo.pop(0)
        out.append(b.name)
        todo.extend(b.children)
    return out


def set_mode(o, mode):
    if bpy.context.object and bpy.context.object.mode != "OBJECT":
        bpy.ops.object.mode_set(mode="OBJECT")
    for x in bpy.context.selected_objects:
        x.select_set(False)
    bpy.context.view_layer.objects.active = o
    o.select_set(True)
    if mode != "OBJECT":
        bpy.ops.object.mode_set(mode=mode)


def armature_mod(o, rig):
    for m in list(o.modifiers):
        if m.type == "ARMATURE":
            o.modifiers.remove(m)
    md = o.modifiers.new("Armature", "ARMATURE")
    md.object = rig
    o.parent = rig
    o.matrix_parent_inverse = Matrix.Identity(4)
    return md


# ── stage 2: bodies ──
def texmat(name, png, rough=0.6, alpha=False, size=1024):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    nt = m.node_tree
    bsdf = nt.nodes["Principled BSDF"]
    tex = nt.nodes.new("ShaderNodeTexImage")
    img = bpy.data.images.load(png, check_existing=True)
    if img.size[0] > size:
        img.scale(size, size)
    tex.image = img
    nt.links.new(tex.outputs["Color"], bsdf.inputs["Base Color"])
    if alpha:
        nt.links.new(tex.outputs["Alpha"], bsdf.inputs["Alpha"])
    bsdf.inputs["Roughness"].default_value = rough
    m.use_fake_user = True  # MPFB clears out unused materials while it builds
    return m


SKIN_TEX = {"young": "young_african_male/young_darkskinned_male_diffuse.png", "mid": "middleage_african_male/middleage_darkskinned_male_diffuse.png",
            "asian": "young_asian_male/young_lightskinned_male_diffuse3.png"}
_mats = {}


def mats():
    if not _mats or any(m.name not in bpy.data.materials for m in _mats.values()):
        _mats.update({"Skin." + k: texmat("Skin." + k, os.path.join(DATA, "skins", p), 0.62) for k, p in SKIN_TEX.items()})
        _mats["Eye"] = texmat("EyeTex", os.path.join(DATA, "eyes/materials/brown_eye.png"), 0.15, size=256)
        _mats["Brow"] = texmat("Brow", os.path.join(DATA, "eyebrows/eyebrow001/eyebrow001.png"), 0.8, alpha=True, size=256)
        _mats["Hair"] = texmat("HairTex", os.path.join(DATA, "hair/short04/short04_diffuse.png"), 0.55, alpha=True, size=512)
    return _mats

# South Asian bodies mostly; MakeHuman's three ancestry sliders only approximate that
IND = {"asian": 0.15, "caucasian": 0.5, "african": 0.35}
VARIANTS = [
    ("adult", dict(age=0.52, muscle=0.5, weight=0.45), IND, "mid"),
    ("young", dict(age=0.42, muscle=0.45, weight=0.36), {"asian": 0.1, "caucasian": 0.55, "african": 0.35}, "young"),
    ("old", dict(age=0.92, muscle=0.3, weight=0.34), IND, "mid"),  # the old-age texture paints grey chest hair
    ("heavy", dict(age=0.66, muscle=0.4, weight=0.92), {"asian": 0.2, "caucasian": 0.45, "african": 0.35}, "mid"),
    ("labourer", dict(age=0.5, muscle=0.82, weight=0.4), {"asian": 0.1, "caucasian": 0.4, "african": 0.5}, "young"),
    ("eastasian", dict(age=0.56, muscle=0.45, weight=0.42), {"asian": 0.9, "caucasian": 0.05, "african": 0.05}, "asian"),
    ("boy", dict(age=0.24, muscle=0.45, weight=0.4), IND, "young"),
]


def human(i, macro, race, skin):
    m = {"gender": 1.0, "age": 0.5, "muscle": 0.5, "weight": 0.5, "proportions": 0.55, "height": 0.45, "cupsize": 0.5, "firmness": 0.5, "race": race}
    m.update(macro)
    body = HumanService.create_human(macro_detail_dict=m)
    rig = HumanService.add_builtin_rig(body, "game_engine")
    eyes = HumanService.add_mhclo_asset(os.path.join(DATA, "eyes/low-poly/low-poly.mhclo"), body, asset_type="Eyes")
    brows = HumanService.add_mhclo_asset(os.path.join(DATA, "eyebrows/eyebrow001/eyebrow001.mhclo"), body, asset_type="Eyebrows")
    hair = HumanService.add_mhclo_asset(os.path.join(DATA, "hair/short04/short04.mhclo"), body, asset_type="Hair")
    # bake the shape into plain geometry: shape keys mixed down, helper geometry masked away, no subdivision
    set_mode(body, "OBJECT")
    if body.data.shape_keys:
        bpy.ops.object.shape_key_remove(all=True, apply_mix=True)
    for o in (body, eyes, brows, hair):
        for md in list(o.modifiers):
            if md.type in ("SUBSURF", "ARMATURE"):
                o.modifiers.remove(md)
    for md in list(body.modifiers):
        with bpy.context.temp_override(object=body, active_object=body):
            bpy.ops.object.modifier_apply(modifier=md.name)
    # fewer vertices away from the face and hands
    keep = body.vertex_groups.new(name="_keep")
    gi = {g.name: g.index for g in body.vertex_groups}
    fine = {gi[n] for n in gi if n in ("head", "neck_01") or n.startswith(("index", "middle", "ring", "pinky", "thumb", "hand"))}
    for v in body.data.vertices:
        w = sum(g.weight for g in v.groups if g.group in fine)
        keep.add([v.index], min(1.0, w), "REPLACE")
    dec = body.modifiers.new("dec", "DECIMATE")
    dec.ratio = 0.6
    dec.vertex_group = "_keep"
    dec.invert_vertex_group = True  # the group's weight marks what collapses first: invert it to spare the face
    dec.vertex_group_factor = 1.0
    with bpy.context.temp_override(object=body, active_object=body):
        bpy.ops.object.modifier_apply(modifier="dec")
    body.vertex_groups.remove(body.vertex_groups["_keep"])
    M = mats()
    for o, mt in ((body, M["Skin." + skin]), (eyes, M["Eye"]), (brows, M["Brow"]), (hair, M["Hair"])):
        o.data.materials.clear()
        o.data.materials.append(mt)
        for p in o.data.polygons:
            p.material_index = 0
        armature_mod(o, rig)
    body.name, eyes.name, brows.name, hair.name, rig.name = f"Body_V{i}", f"Eyes_V{i}", f"Brows_V{i}", f"Hair_V{i}", f"Rig_V{i}"
    print("HUMAN", i, VARIANTS[i][0], len(body.data.vertices), "verts")
    return rig, [body, eyes, brows, hair]


def align_to_ual(rig, meshes):
    """Pose the rig so each bone points where the mannequin's does at rest, and make that the rest pose."""
    set_mode(rig, "POSE")
    M = {}
    for n in order(rig):
        b = rig.data.bones[n]
        s = ual.data.bones[INV[n]]
        d_s = (UW @ s.tail_local) - (UW @ s.head_local)
        R = ((b.tail_local - b.head_local).rotation_difference(d_s).to_matrix() @ b.matrix_local.to_3x3())
        head = b.head_local.copy() if b.parent is None else M[b.parent.name] @ (b.parent.matrix_local.inverted() @ b.head_local)
        M[n] = Matrix.Translation(head) @ R.to_4x4()
        rig.pose.bones[n].matrix = M[n]
        bpy.context.view_layer.update()
    bpy.ops.object.mode_set(mode="OBJECT")
    for o in meshes:
        set_mode(o, "OBJECT")
        md = next(m for m in o.modifiers if m.type == "ARMATURE")
        with bpy.context.temp_override(object=o, active_object=o):
            bpy.ops.object.modifier_apply(modifier=md.name)
    set_mode(rig, "POSE")
    bpy.ops.pose.armature_apply(selected=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    for o in meshes:
        armature_mod(o, rig)


humans = []
for i, (name, macro, race, skin) in enumerate(VARIANTS):
    rig, meshes = human(i, macro, race, skin)
    align_to_ual(rig, meshes)
    humans.append((rig, meshes))

REF = humans[0][0]
REF.name = REF.data.name = "Rig"
ual.name = "UAL"
REF_H = max(v.co.z for v in humans[0][1][0].data.vertices)
print("REF height", round(REF_H, 3))


def conform(rig, meshes):
    """Uniformly scale a body to the reference height, then move each part with its bones onto the reference skeleton."""
    H = max(v.co.z for v in meshes[0].data.vertices)
    k = REF_H / H
    A = {}
    for b in rig.data.bones:
        V = b.matrix_local.copy()
        V.translation = V.translation * k
        A[b.name] = REF.data.bones[b.name].matrix_local @ V.inverted()
    for o in meshes:
        names = {g.index: g.name for g in o.vertex_groups}
        for v in o.data.vertices:
            p = v.co * k
            acc, tw = Vector((0, 0, 0)), 0.0
            for g in v.groups:
                if g.weight > 0 and names[g.group] in A:
                    acc += (A[names[g.group]] @ p) * g.weight
                    tw += g.weight
            v.co = acc / tw if tw > 0 else p
        o.data.update()
        armature_mod(o, REF)
    bpy.data.objects.remove(rig)


for rig, meshes in humans[1:]:
    conform(rig, meshes)
BODIES = [m for _, m in humans]

# ── stage 3: retarget every clip ──
T_REST = {n: REF.data.bones[n].matrix_local.copy() for n in order(REF)}
S_REST = {n: ual_rest(n) for n in MAP}
K = T_REST["pelvis"].translation.z / S_REST["DEF-hips"].translation.z
print("leg scale", round(K, 3))
REF.animation_data_create()
REF.rotation_mode = "QUATERNION"
for b in REF.pose.bones:
    b.rotation_mode = "QUATERNION"


def retarget(src_name):
    act = bpy.data.actions[src_name]
    ual.animation_data.action = act
    f0, f1 = int(act.frame_range[0]), int(act.frame_range[1])
    frames = list(range(f0, f1 + 1))
    keys = {n: {"loc": [], "rot": []} for n in T_REST}
    prev = {}
    for f in frames:
        scene.frame_set(f)
        M = {}
        for n in order(REF):
            s = INV[n]
            Sp = UW @ ual.pose.bones[s].matrix
            R = Sp.to_3x3().normalized() @ S_REST[s].to_3x3().normalized().inverted() @ T_REST[n].to_3x3()
            b = REF.data.bones[n]
            if n in ("Root", "pelvis"):
                head = T_REST[n].translation + (Sp.translation - S_REST[s].translation) * K
            else:
                head = M[b.parent.name] @ (b.parent.matrix_local.inverted() @ b.head_local)
            M[n] = Matrix.Translation(head) @ R.to_4x4()
            basis = (T_REST[n].inverted() @ M[n]) if b.parent is None else \
                (b.parent.matrix_local.inverted() @ b.matrix_local).inverted() @ (M[b.parent.name].inverted() @ M[n])
            loc, q, _ = basis.decompose()
            if n in prev and prev[n].dot(q) < 0:
                q = -q
            prev[n] = q
            keys[n]["rot"].append(q)
            keys[n]["loc"].append(loc)
    new = bpy.data.actions.new("T_" + src_name)
    REF.animation_data.action = new
    for n, k in keys.items():
        pb = f'pose.bones["{n}"]'
        chans = [("rotation_quaternion", 4, k["rot"])] + ([("location", 3, k["loc"])] if n in ("Root", "pelvis") else [])
        for path, size, vals in chans:
            for i in range(size):
                fc = new.fcurve_ensure_for_datablock(REF, pb + "." + path, index=i, group_name=n)
                fc.keyframe_points.add(len(frames))
                co = []
                for j, val in enumerate(vals):
                    co += [j, val[i]]
                fc.keyframe_points.foreach_set("co", co)
                for kp in fc.keyframe_points:
                    kp.interpolation = "LINEAR"
                fc.update()
    print("RETARGET", src_name, len(frames))


for a in SRC_ACTIONS:
    retarget(a)


# ── stage 4: clothes, hair and props ──
SKIRT_RINGS = [1.02, 0.96, 0.82, 0.6, 0.4, 0.22]  # on the 1.83 m mannequin; scaled to the body
HS = REF_H / UAL_H
B = lambda n: REF.data.bones[n]
ROBE, SASH, HAIR = G["ROBE"], G["SASH"], G["HAIR"]


def weights(o):
    names = {g.index: g.name for g in o.vertex_groups}
    return lambda v: {names[g.group]: g.weight for g in v.groups}


TORSO = {"pelvis", "spine_01", "spine_02", "spine_03", "clavicle_l", "upperarm_l", "lowerarm_l", "clavicle_r"}
ARMS = ("clavicle", "upperarm", "lowerarm", "hand", "index", "middle", "ring", "pinky", "thumb")


def offset_onto(bm, body, off):
    """Put every vertex `off` outside the body's surface (nearest point along the body's normal)."""
    from mathutils.bvhtree import BVHTree
    tree = BVHTree.FromPolygons([v.co for v in body.data.vertices], [p.vertices[:] for p in body.data.polygons])
    for v in bm.verts:
        loc, nrm, _, _ = tree.find_nearest(v.co)
        if loc is not None:
            v.co = loc + nrm * off


def push_out(o, body, gap, most=0.035):
    """Move vertices that are inside the body, or closer to it than `gap`, out to `gap` (but never far: a vertex that
    would have to jump more than `most` is left where it is)."""
    from mathutils.bvhtree import BVHTree
    tree = BVHTree.FromPolygons([v.co for v in body.data.vertices], [p.vertices[:] for p in body.data.polygons])
    for v in o.data.vertices:
        loc, nrm, _, d = tree.find_nearest(v.co)
        if loc is not None and ((v.co - loc).dot(nrm) < gap) and ((loc + nrm * gap) - v.co).length < most:
            v.co = loc + nrm * gap


def upper_robe(i, body):
    """The upper robe over the left shoulder and arm to above the wrist, the right shoulder and chest bare."""
    elbow, wrist = B("lowerarm_l").head_local, B("hand_l").head_local
    x_cut = elbow.x + 0.71 * (wrist.x - elbow.x)
    sx = B("upperarm_l").head_local.x / 0.192  # shoulder width against the mannequin's

    def keep(co, w):
        if co.z < 0.80 * HS:  # tucked into the lower robe at the waist
            return False
        if w.get("head", 0) + w.get("neck_01", 0) > 0.3:
            return False
        if sum(x for n, x in w.items() if n in TORSO) < 0.5:
            return False
        if co.x > x_cut:
            return False
        if co.x < -0.02 * sx and co.z > (1.30 + 0.9 * (co.x / sx + 0.02)) * HS:
            return False
        if co.x < -0.17 * sx:
            return False
        return True

    bm = bmesh.new()
    bm.from_mesh(body.data)
    dl = bm.verts.layers.deform.active
    names = {g.index: g.name for g in body.vertex_groups}
    kept = {f for f in bm.faces if all(keep(v.co, {names[g]: w for g, w in v[dl].items()}) for v in f.verts)}
    bmesh.ops.delete(bm, geom=[f for f in bm.faces if f not in kept], context="FACES")
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if not v.link_faces], context="VERTS")
    # a hemmed border: the cut edge smoothed into a clean line (the faces kept were ragged along it)
    for _ in range(8):
        edge = [v for v in bm.verts if v.is_boundary]
        new = {}
        for v in edge:
            nb = [e.other_vert(v) for e in v.link_edges if e.is_boundary]
            if len(nb) == 2:
                new[v] = v.co * 0.4 + (nb[0].co + nb[1].co) * 0.3
        for v, c in new.items():
            v.co = c
    # a cloth layer a little off the skin, smoothed so it hides the muscles, never sinking back into the body
    offset_onto(bm, body, 0.022)
    for _ in range(2):
        bmesh.ops.smooth_vert(bm, verts=bm.verts, factor=0.5, use_axis_x=True, use_axis_y=True, use_axis_z=True)
        offset_onto(bm, body, 0.02)
    bm.normal_update()
    me = bpy.data.meshes.new(f"Sash_V{i}")
    bm.to_mesh(me)
    o = bpy.data.objects.new(f"Sash_V{i}", me)
    scene.collection.objects.link(o)
    for g in body.vertex_groups:
        o.vertex_groups.new(name=g.name)
    me.materials.append(SASH)
    for poly in me.polygons:
        poly.use_smooth = True
    armature_mod(o, REF)
    return o


def lower_robe(i, body):
    """A skirt from the waist to the shins, sized to this body, weights taken from it and blended across the legs."""
    pts = [body.matrix_world @ v.co for v in body.data.vertices if not any(n.startswith(ARMS) for n, w in weights(body)(v).items() if w > 0.3)]
    N, loops = 64, []
    bm = bmesh.new()
    last = (0, 0)
    zs = [SKIRT_RINGS[0] + (SKIRT_RINGS[-1] - SKIRT_RINGS[0]) * k / 15 for k in range(16)]
    meas = []
    for j, z0 in enumerate(zs):
        z = z0 * HS
        band = [p for p in pts if abs(p.z - z) < 0.035] or pts
        cy = (max(p.y for p in band) + min(p.y for p in band)) / 2
        # tied close at the waist, looser below so it can fall into folds
        loose = 0.012 if j == 0 else 0.03 + 0.03 * min(1, j / 4)
        meas.append([max(abs(p.x) for p in band) + loose, max(abs(p.y - cy) for p in band) + loose + 0.005, cy])
    # the cloth hangs in one smooth bell: smooth the measured rings and never let it narrow below
    for _ in range(3):
        meas = [meas[0]] + [[(meas[k - 1][c] + 2 * meas[k][c] + meas[k + 1][c]) / 4 for c in range(3)] for k in range(1, len(meas) - 1)] + [meas[-1]]
    for k in range(1, len(meas)):
        meas[k][0] = max(meas[k][0], meas[k - 1][0] + 0.002)
        meas[k][1] = max(meas[k][1], meas[k - 1][1] + 0.001)
    for j, z0 in enumerate(zs):
        z = z0 * HS
        rx, ry, cy = meas[j]
        # hanging folds: none at the waist, deepening toward the hem; the cloth is gathered and tucked in at the
        # front (−y), where a bundle of close pleats falls from the knot
        u = j / (len(zs) - 1)
        depth = 0.012 + 0.05 * u ** 1.2
        loop = []
        for k in range(N):
            a = 2 * math.pi * k / N
            front = math.exp(-((math.atan2(math.sin(a + math.pi / 2), math.cos(a + math.pi / 2))) / 0.35) ** 2)
            fold = (0.55 * math.sin(a * 7 + 0.6) + 0.3 * math.sin(a * 11 + 2.1) + 0.15 * math.sin(a * 17 + 4.0)) * (1 - front)
            fold += front * 0.9 * math.sin(a * 26)
            rr = 1 + depth * fold / max(rx, 0.1)
            loop.append(bm.verts.new((math.cos(a) * rx * rr, cy + math.sin(a) * ry * rr - front * 0.012 * (1 - u), z)))
        loops.append(loop)
    for a_, b_ in zip(loops, loops[1:]):
        for k in range(N):
            bm.faces.new((a_[k], a_[(k + 1) % N], b_[(k + 1) % N], b_[k]))
    for f in bm.faces:
        f.smooth = True
    bm.normal_update()
    me = bpy.data.meshes.new(f"Robe_V{i}")
    bm.to_mesh(me)
    o = bpy.data.objects.new(f"Robe_V{i}", me)
    scene.collection.objects.link(o)
    me.materials.append(ROBE)
    for g in body.vertex_groups:
        o.vertex_groups.new(name=g.name)
    # each cloth vertex takes the bone weights of the nearest skin (arms left out)
    from mathutils.kdtree import KDTree
    ws = weights(body)
    src = [(v.co.copy(), {n: w for n, w in ws(v).items() if n in REF.data.bones and not n.startswith(ARMS) and w > 0})
           for v in body.data.vertices]
    src = [x for x in src if x[1]]
    kd = KDTree(len(src))
    for j, (co, _) in enumerate(src):
        kd.insert(co, j)
    kd.balance()
    for v in o.data.vertices:
        acc = {}
        near = kd.find_n(v.co, 4)
        tot = sum(1 / (d + 1e-3) for _, _, d in near)
        for _, j, d in near:
            for n, w in src[j][1].items():
                acc[n] = acc.get(n, 0) + w * (1 / (d + 1e-3)) / tot
        for n, w in acc.items():
            o.vertex_groups[n].add([v.index], w, "REPLACE")
    # only leg, hip and spine bones move the skirt (no arm, and none of MakeHuman's non-bone groups)
    for g in list(o.vertex_groups):
        if g.name.startswith(ARMS) or g.name not in REF.data.bones:
            o.vertex_groups.remove(g)
    for v in o.data.vertices:
        if sum(g.weight for g in v.groups) < 1e-3:
            o.vertex_groups["pelvis"].add([v.index], 1.0, "REPLACE")
    # the cloth hangs from the hips and thighs; the feet do not drag the hem about
    for g in list(o.vertex_groups):
        if g.name.startswith(("foot", "ball")):
            o.vertex_groups.remove(g)
    LEG = ("thigh", "calf")
    hw = 0.14 * HS
    for v in o.data.vertices:
        ws = {o.vertex_groups[g.group].name: g.weight for g in v.groups}
        part = {k: sum(w for n, w in ws.items() if n.startswith(k)) for k in LEG}
        if sum(part.values()) <= 0:
            continue
        mix = 0.5 + 0.5 * max(-1, min(1, v.co.x / hw))  # 0 = right leg, 1 = left leg
        for k in LEG:
            for s, share in (("l", mix), ("r", 1 - mix)):
                o.vertex_groups[f"{k}_{s}"].add([v.index], part[k] * share, "REPLACE")
    push_out(o, body, 0.018)
    armature_mod(o, REF)
    return o


def hide_thighs(body):
    """The thighs are always under the lower robe: take them out so a striding knee cannot push through the cloth."""
    knee = B("calf_l").head_local.z
    ws = weights(body)
    bm = bmesh.new()
    bm.from_mesh(body.data)
    bm.verts.ensure_lookup_table()
    gone = []
    under = [knee + 0.07 < v.co.z < 0.84 * HS and sum(w for n, w in ws(body.data.vertices[v.index]).items() if n.startswith("thigh")) > 0.7 for v in bm.verts]
    gone = [f for f in bm.faces if all(under[v.index] for v in f.verts)]
    bmesh.ops.delete(bm, geom=gone, context="FACES")
    bm.to_mesh(body.data)
    bm.free()
    body.data.update()


def head_box(body):
    ws = weights(body)
    hv = [v.co.copy() for v in body.data.vertices if ws(v).get("head", 0) > 0.5]
    lo = Vector((min(p.x for p in hv), min(p.y for p in hv), min(p.z for p in hv)))
    hi = Vector((max(p.x for p in hv), max(p.y for p in hv), max(p.z for p in hv)))
    return (lo + hi) / 2, (hi - lo) / 2, lo.y


for i, (body, eyes, brows, _) in enumerate(BODIES):
    upper_robe(i, body)
    lower_robe(i, body)
    hide_thighs(body)

# props: carried across bone by bone; the head-pot sits on this body's crown
PROPS = ["Broom", "HeadPot", "Book", "Stick", "Leaf", "Stylus", "Lamp", "LampFlame", "LapBook"]
hc, hr, _ = head_box(BODIES[0][0])
for name in PROPS:
    src = bpy.data.objects[name]
    sb = next(g.name for g in src.vertex_groups if any(g.index == x.group and x.weight > 0.5 for x in src.data.vertices[0].groups))
    tb = MAP[sb]
    me = src.data.copy()
    me.name = name
    Ss, St = S_REST[sb], T_REST[tb]
    corr = (Ss.to_3x3().normalized().inverted() @ St.to_3x3())
    ci = corr.inverted()
    top_s = Vector((G["hc"].x, G["hc"].y + 0.01, G["HEAD_TOP"] - 0.01))
    top_t = Vector((hc.x, hc.y + 0.01, hc.z + hr.z - 0.005))
    for v in me.vertices:
        if name == "HeadPot":
            v.co = (UW @ v.co) - top_s + top_t
        else:
            vb = Ss.inverted() @ (UW @ v.co)
            v.co = St @ (ci @ (vb * K))
    src.name = name + "_ual"
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    o.vertex_groups.new(name=tb).add(list(range(len(me.vertices))), 1.0, "REPLACE")
    armature_mod(o, REF)



def place_in_pose(name, build, material, bone, action, frame, where):
    """Replace a carried prop by one placed on this rig in a given pose: where() gives its armature-space matrix."""
    old = bpy.data.objects[name]
    bpy.data.objects.remove(old)
    REF.animation_data.action = bpy.data.actions["T_" + action]
    scene.frame_set(int(bpy.data.actions["T_" + action].frame_range[0]) + frame)
    bpy.context.view_layer.update()
    pb = REF.pose.bones
    M_pose = where(pb)
    bm = bmesh.new()
    build(bm)
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me)
    bm.free()
    me.transform(REF.data.bones[bone].matrix_local @ pb[bone].matrix.inverted() @ M_pose)
    o = bpy.data.objects.new(name, me)
    scene.collection.objects.link(o)
    me.materials.append(material)
    o.vertex_groups.new(name=bone).add(list(range(len(me.vertices))), 1.0, "REPLACE")
    armature_mod(o, REF)


def palm(pb, side):
    """The middle of the palm: between the wrist and the knuckle of the middle finger."""
    return (pb[f"hand_{side}"].head + pb[f"middle_01_{side}"].head) / 2


hc0, hr0, front0 = head_box(BODIES[0][0])
place_in_pose("Book", G["b_book"], G["LEAF"], "hand_r", "WalkBook", 8,
              lambda pb: G["frame_to"]((palm(pb, "r") + palm(pb, "l")) / 2 + Vector((0, 0, 0.03)), Vector((0, 0, 1))))


def mouth(pb):
    rest = Vector((hc0.x, front0 + 0.01, hc0.z - hr0.z * 0.5))
    return pb["head"].matrix @ (REF.data.bones["head"].matrix_local.inverted() @ rest)


place_in_pose("Stick", G["b_stick"], G["WOOD"], "hand_r", "Toothwood", 10,
              lambda pb: G["frame_to"](palm(pb, "r"), mouth(pb) - palm(pb, "r")))

# the mannequin and its clips go
for o in UAL_OBJECTS:
    bpy.data.objects.remove(o)
for n in SRC_ACTIONS:
    bpy.data.actions.remove(bpy.data.actions[n])
for a in [a for a in bpy.data.actions if a.name.startswith("T_")]:
    a.name = a.name[2:]
REF.animation_data.action = bpy.data.actions["Idle_Loop"]

for o in scene.objects:
    if o.type == "MESH":
        print("MESH", o.name, len(o.data.vertices))
print("MODEL_H", round(REF_H, 3))

# ── previews: every clip, the bodies in turn ──
if PREVIEW:
    os.makedirs(PREVIEW, exist_ok=True)
    cam = bpy.data.objects.new("cam", bpy.data.cameras.new("cam"))
    scene.collection.objects.link(cam)
    cam.location = (1.6, -2.5, 1.15)
    cam.rotation_euler = (math.radians(83), 0, math.radians(33))
    scene.camera = cam
    sun = bpy.data.objects.new("sun", bpy.data.lights.new("sun", "SUN"))
    sun.data.energy = 3.5
    sun.rotation_euler = (0.8, 0.2, 0.7)
    scene.collection.objects.link(sun)
    scene.world = bpy.data.worlds.new("w")
    scene.world.color = (0.45, 0.45, 0.5)
    scene.render.engine = "BLENDER_EEVEE"
    scene.render.resolution_x, scene.render.resolution_y = 360, 480
    SHOW = {"Sweep": ["Broom"], "WalkHeadPot": ["HeadPot"], "WalkBook": ["Book"], "Toothwood": ["Stick"], "Write": ["Leaf", "Stylus"],
            "WalkLamp": ["Lamp", "LampFlame"], "SitCross": ["LapBook"]}
    acts = sorted(a.name for a in bpy.data.actions)
    if os.environ.get("ONLY"):
        acts = os.environ["ONLY"].split(",")
    for j, a in enumerate(acts):
        v = j % len(VARIANTS)
        for o in scene.objects:
            if o.type != "MESH":
                continue
            if o.name in PROPS:
                o.hide_render = o.name not in SHOW.get(a, [])
            else:
                o.hide_render = not o.name.endswith(f"_V{v}") or (o.name.startswith("Hair") and v not in (4, 6))
        REF.animation_data.action = bpy.data.actions[a]
        scene.frame_set(int(bpy.data.actions[a].frame_range[0] + 10))
        scene.render.filepath = os.path.join(PREVIEW, f"{a}.png")
        bpy.ops.render.render(write_still=True)
    for o in scene.objects:
        o.hide_render = False
    REF.animation_data.action = bpy.data.actions["Idle_Loop"]

for o in list(scene.objects):
    if o.type in ("CAMERA", "LIGHT", "EMPTY"):
        bpy.data.objects.remove(o)
set_mode(REF, "OBJECT")
for o in scene.objects:
    o.select_set(o.type in ("MESH", "ARMATURE"))
bpy.ops.export_scene.gltf(filepath=OUT, use_selection=True, export_animations=True, export_animation_mode="ACTIONS",
                          export_skins=True, export_morph=False, export_apply=False, export_yup=True,
                          export_image_format="WEBP", export_image_quality=82)
print("WROTE", OUT)
