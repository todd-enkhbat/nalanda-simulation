"""Fit a Y-up similarity from paired [x,y,z] landmarks in levelled capture and model metres."""
import argparse
import json
from pathlib import Path
import numpy as np

parser = argparse.ArgumentParser()
parser.add_argument("pairs", type=Path, help="JSON list of {name, capture, model} records")
args = parser.parse_args()
pairs = json.loads(args.pairs.read_text())
a, b = (np.array([p[key] for p in pairs], float) for key in ("capture", "model"))
if a.shape != b.shape or a.shape != (len(pairs), 3) or len(pairs) < 3:
    parser.error("At least three matching 3D points are required")
ac, bc = a-a.mean(axis=0), b-b.mean(axis=0)
if min(np.linalg.matrix_rank(x[:, [0, 2]]) for x in (ac, bc)) < 2:
    parser.error("Landmarks must span the footprint")
yaw = np.arctan2(ac[:, 2]@bc[:, 0] - ac[:, 0]@bc[:, 2],
                 ac[:, 0]@bc[:, 0] + ac[:, 2]@bc[:, 2])
c, s = np.cos(yaw), np.sin(yaw)
rotation = np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])
scale = np.sum((ac @ rotation.T)*bc) / np.sum(ac**2)
if scale <= 0:
    parser.error("Correspondences yield a non-positive scale")
position = b.mean(axis=0) - scale * (a.mean(axis=0) @ rotation.T)
residuals = np.linalg.norm(scale*a@rotation.T + position - b, axis=1)
print(json.dumps(dict(position=position.tolist(), rotationY=float(np.degrees(yaw)), scale=scale,
                      residualMetres={p["name"]:r for p,r in zip(pairs,residuals)}), indent=2))
