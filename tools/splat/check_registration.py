"""Triangulate the Temple 3 control and holdout pixels in the registered photographs.

Usage: python check_registration.py COLMAP_TXT_DIR LEVEL_JSON FIT_JSON
LEVEL_JSON and FIT_JSON are the standard output of level_ply.py and align.py.
Photo observations use inspection copies scaled to 900 pixels wide.
"""
import argparse
import json
from pathlib import Path
import numpy as np

parser = argparse.ArgumentParser(description=__doc__)
for arg in ("colmap", "level", "fit"):
    parser.add_argument(arg, type=Path)
args = parser.parse_args()
folder = Path(__file__).parent
poses = {line.split()[-1]: line.split() for line in (args.colmap/"images.txt").read_text().splitlines() if line.endswith(".jpg")}
cameras = {line.split()[0]: line.split() for line in (args.colmap/"cameras.txt").read_text().splitlines() if line and not line.startswith("#")}
level = json.loads(args.level.read_text())
fit = json.loads(args.fit.read_text())

def camera_ray(photo, x, y):
    pose = poses[photo + ".jpg"]
    camera = cameras[pose[-2]]
    if camera[1] != "SIMPLE_RADIAL":
        raise ValueError("Expected a COLMAP SIMPLE_RADIAL camera")
    w, *v = np.array(pose[1:5], float)
    v = np.asarray(v)
    def inverse(vector):
        return vector + 2*np.cross(-v, np.cross(-v, vector) + w*vector)
    f, cx, cy, k = map(float, camera[4:])
    distorted = (np.array([x,y])*int(camera[2])/900 - [cx,cy])/f
    undistorted = distorted.copy()
    for _ in range(10):
        undistorted = distorted/(1+k*(undistorted @ undistorted))
    ray = inverse(np.r_[undistorted,1])
    return inverse(-np.array(pose[5:8],float)), ray/np.linalg.norm(ray)

def triangulate(observations):
    cameras_and_rays = [camera_ray(*obs) for obs in observations]
    normal = [np.eye(3)-np.outer(ray,ray) for _,ray in cameras_and_rays]
    rhs = sum(n@center for n,(center,_) in zip(normal,cameras_and_rays))
    p = np.linalg.solve(sum(normal),rhs) * [1,-1,-1]
    up = np.array(level["up"])
    qw = np.sqrt((1+up[1])/2)
    qv = np.cross(up,[0,1,0])/(2*qw)
    p += 2*np.cross(qv,np.cross(qv,p)+qw*p)
    p[1] -= level["groundOffset"]
    return p

yaw = np.radians(fit["rotationY"])
c,s = np.cos(yaw),np.sin(yaw)
rotation = np.array([[c,0,s],[0,1,0],[-s,0,c]])
for file in ("temple3-landmarks.json","temple3-checkpoints.json"):
    for point in json.loads((folder/file).read_text()):
        p = triangulate(point["observations"])
        world = np.array(fit["position"])+fit["scale"]*(rotation@p)
        error = np.linalg.norm(world-np.array(point["model"]))
        print(f'{point["name"]}: {error:.3f} m')
        if error > 1:
            raise SystemExit("Outside the one-metre relative registration tolerance")
