"""Run with blender -b --factory-startup --python-exit-code 1 -P ... -- SHOT [options]."""

import argparse
import sys
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
import json

import bpy
from mathutils import Vector as V
from stage import OUT, S, key, light, obj
from water import ORIGIN, pond

SHOTS = json.loads(Path(__file__).with_name("shots.json").read_text())
parser = argparse.ArgumentParser()
parser.add_argument("shot", type=int, choices=range(1, 7))
parser.add_argument("--width", type=int, default=960)
parser.add_argument("--samples", type=int, default=6)
parser.add_argument("--frames", default="mid")
parser.add_argument("--step", type=int, default=1)
parser.add_argument("--dest", default="proof")
parser.add_argument("--save", action="store_true")
parser.add_argument("--cpu", action="store_true")
args = parser.parse_args(sys.argv[sys.argv.index("--") + 1 :])
shot = args.shot
duration = SHOTS[shot - 1]["frames"]
folder = OUT / args.dest
folder.mkdir(exist_ok=True, parents=True)
bpy.ops.object.select_all(action="SELECT")
bpy.ops.object.delete()
S.render.engine = "CYCLES"
prefs = bpy.context.preferences.addons["cycles"].preferences
if sys.platform == "darwin" and not args.cpu:
    prefs.compute_device_type = "METAL"
    prefs.refresh_devices()
    for device in prefs.devices:
        device.use = device.type == "METAL"
    if any(d.use for d in prefs.devices):
        S.cycles.device = "GPU"
S.cycles.samples = args.samples
S.cycles.use_adaptive_sampling = True
S.cycles.adaptive_threshold = 0.055
S.cycles.use_denoising = True
S.cycles.denoiser = "OPENIMAGEDENOISE"
S.cycles.denoising_use_gpu = S.cycles.device == "GPU"
S.cycles.denoising_quality = "BALANCED"
S.cycles.denoising_prefilter = "FAST"
S.cycles.max_bounces = 3
S.cycles.diffuse_bounces = 1
S.cycles.glossy_bounces = 2
S.cycles.transmission_bounces = 3
S.cycles.sample_clamp_indirect = 3
S.cycles.use_animated_seed = False
S.render.use_persistent_data = True
S.render.use_motion_blur = shot in (3, 4)
S.render.motion_blur_shutter = 0.42
S.render.resolution_x = args.width
S.render.resolution_y = args.width * 9 // 16
S.render.resolution_percentage = 100
S.render.image_settings.file_format = "PNG"
S.render.image_settings.color_mode = "RGB"
S.render.image_settings.compression = 15
S.render.fps = 24
S.frame_end = duration
S.view_settings.view_transform = "AgX"
S.view_settings.look = "AgX - Medium High Contrast"
S.view_settings.exposure = 0.15
cam = obj("Camera", bpy.data.cameras.new("Cinema"))
cam.data.clip_start = 0.004
cam.data.clip_end = 3000
cam.data.dof.use_dof = True
cam.data.dof.aperture_blades = 9
S.camera = cam


def camera(f, eye, target, lens, stop, focus=None):
    eye, target = V(eye), V(target)
    key(cam, "location", eye, f)
    key(cam, "rotation_euler", (target - eye).to_track_quat("-Z", "Y").to_euler(), f)
    key(cam.data, "lens", lens, f)
    key(cam.data.dof, "focus_distance", (V(focus if focus is not None else target) - eye).length, f)
    cam.data.dof.aperture_fstop = stop


light(shot)
if shot in (1, 2, 6):
    pond(shot)
if shot == 1:
    from landscape import landscape

    landscape(1)
    for f, x, z, h in [
        (1, -0.53, 0.176, 0.096),
        (34, -0.56, 0.15, 0.071),
        (47, -0.62, 0.11, 0.029),
        (96, -1.09, 0.096, 0.026),
    ]:
        aim = ORIGIN + V((-0.026, 0.042, h))
        camera(f, ORIGIN + V((x, -0.125, z)), aim, 93, 7.8)
else:
    from blocking import stage_shot
    from landscape import landscape

    landscape(shot)
    stage_shot(shot, camera)

if args.save:
    S.render.filepath = str(folder / f"{shot}-")
    bpy.ops.wm.save_as_mainfile(filepath=str(OUT / f"shot-{shot}.blend"), compress=False)
frames = (
    range(1, duration + 1, args.step)
    if args.frames == "all"
    else ([duration // 2] if args.frames == "mid" else [int(a) for a in args.frames.split(",")])
)
for f in frames:
    if not 1 <= f <= duration:
        raise ValueError(f"Frame {f} outside shot {shot}")
    path = folder / f"{shot}-{f:04d}.png"
    if args.frames == "all" and path.exists():
        continue
    S.frame_set(f)
    temp = path.with_suffix(".working.png")
    S.render.filepath = str(temp)
    bpy.ops.render.render(write_still=True)
    temp.replace(path)
    print(f"Finished {path}", flush=True)
