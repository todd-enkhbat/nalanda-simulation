"""Render a separate wide view from the saved crane scene without cropping the frame."""

import json
from pathlib import Path

import bpy

root = Path(__file__).resolve().parents[3] / "assets/dist/film"
scene = bpy.context.scene
shots = json.loads(Path(__file__).with_name("shots.json").read_text())
scene.frame_set(shots[-1]["still"])
camera = scene.camera
# Retain the vertical field of view with a wider virtual sensor. Adjust the
# sensor rather than the keyframed lens so that the crane keeps its perspective.
width, height = 7680, 3216
camera.data.sensor_fit = "HORIZONTAL"
camera.data.sensor_width *= (width / height) / (16 / 9)
scene.render.resolution_x = width
scene.render.resolution_y = height
scene.render.resolution_percentage = 100
scene.cycles.device = "CPU"
scene.cycles.denoising_use_gpu = False
scene.cycles.samples = 12
temp = root / "panorama.working.png"
scene.render.filepath = str(temp)
bpy.ops.render.render(write_still=True)
temp.replace(root / "panorama.png")
