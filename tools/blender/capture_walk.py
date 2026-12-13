"""Sample two CMU Graphics Lab walks for the browser's two-bone leg solver.
blender -b --factory-startup -P tools/blender/capture_walk.py -- assets/dist/mocap
Inputs are 07.asf, 07_01.amc and 07_02.amc. See ATTRIBUTION.md.
"""
from pathlib import Path
import json
import sys
import numpy as np
from mathutils import Euler, Matrix, Vector

data = Path(sys.argv[sys.argv.index("--") + 1])
parts = {}
for chunk in (data / "07.asf").read_text().split(":bonedata")[1].split(":hierarchy")[0].split("begin")[1:]:
    fields = {a[0]: a[1:] for line in chunk.splitlines() if (a := line.split())}
    direction = Vector(list(map(float, fields["direction"]))) * float(fields["length"][0])
    axes = Euler(np.radians(list(map(float, fields["axis"][:3])))).to_matrix()
    parts[fields["name"][0]] = axes, direction, fields.get("dof", [])


def capture(path):
    frames = []
    for line in path.read_text().splitlines():
        words = line.split()
        if not words or line[0] in "#:":
            continue
        if len(words) == 1:
            frames.append({})
        else:
            frames[-1][words[0]] = list(map(float, words[1:]))
    # Express displacement in the direction of travel. Remove root translation.
    root = np.array([f["root"] for f in frames])
    delta = root[-1] - root[0]
    heading = np.arctan2(delta[0], delta[2])
    inv = Matrix.Rotation(-heading, 3, "Y")
    rows = []
    for f in frames:
        pos = inv @ Vector(f["root"][:3])
        pose = inv @ Euler(np.radians(f["root"][3:])).to_matrix()
        row = [pos.x, pos.y, pos.z, pose.to_euler().z]
        for side in "lr":
            m, v = pose.copy(), Vector()
            for name in ["hipjoint", "femur", "tibia", "foot"]:
                axis, direction, dof = parts[side + name]
                rot = dict(zip(dof, f.get(side + name, [])))
                angles = [rot.get("r" + k, 0) for k in "xyz"]
                m = m @ axis @ Euler(np.radians(angles)).to_matrix() @ axis.transposed()
                v += m @ direction
                if name == "tibia":
                    row.extend([v.x, pos.y + v.y, v.z])
                if name == "foot":
                    d = m @ direction
                    row.append(np.arctan2(d.y, d.z))
        rows.append(row)
    return np.array(rows)


walks = []
for take in ("07_01", "07_02"):
    src = capture(data / (take + ".amc"))
    # A cycle begins with the left heel reaching full extension.
    peaks = np.where((src[1:-1, 6] > src[2:, 6]) & (src[1:-1, 6] >= src[:-2, 6]) & (src[1:-1, 6] > 3))[0] + 1
    a, b = peaks[:2]
    cycle = src[a:b+1].copy()
    # Detrend pelvis and ankle markers, which drift vertically across
    # the capture floor. Leave the measured weight shifts and foot roll.
    t = np.linspace(0, 1, len(cycle))
    cycle -= t[:, None] * (cycle[-1] - cycle[0])
    cycle[:, :4] -= cycle[:, :4].mean(axis=0)
    for i in (4, 8):
        cycle[:, i] -= cycle[:, i].mean()
        cycle[:, i+1] -= np.percentile(cycle[:, i+1], 12)
    phase = np.arange(48) / 48
    # Scale translation to millimetres. Angles use milliradians.
    channels = []
    for i in (0, 1, 3, 4, 5, 6, 7, 8, 9, 10, 11):
        scale = 1000 if i in (3, 7, 11) else 0.0254 / 0.45 * 1000
        channels.append(np.interp(phase, t, cycle[:, i]) * scale)
    walks.append(np.rint(np.array(channels).T).astype(int).tolist())

output = Path(__file__).resolve().parents[2] / "apps/world/src/scene/walkCurves.json"
output.write_text("[\n" + ",\n".join("[\n" + ",\n".join(map(json.dumps, rows)) + "\n]" for rows in walks) + "\n]\n")
