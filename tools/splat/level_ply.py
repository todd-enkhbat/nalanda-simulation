"""Level a pruned Y-up splat by fitting a near-horizontal plane below median height."""
import argparse
import json
import numpy as np

parser = argparse.ArgumentParser()
parser.add_argument("source")
parser.add_argument("output")
args = parser.parse_args()
with open(args.source, "rb") as src:
    header = bytearray()
    fields = []
    for line in src:
        header.extend(line)
        if line.startswith(b"property float "):
            fields.append(line.split()[-1].decode())
        if line.strip() == b"end_header":
            break
    data = np.fromfile(src, dtype="<f4").reshape(-1, len(fields))
idx = [fields.index(k) for k in ("x", "y", "z")]
xyz = data[:, idx].astype(float)
rng = np.random.default_rng(31)
low = xyz[xyz[:, 1] < np.median(xyz[:, 1])]
sample = low[rng.choice(len(low), min(12000, len(low)), replace=False)]
best = np.zeros(len(sample), dtype=bool)
for _ in range(1600):
    a, b, c = sample[rng.choice(len(sample), 3, replace=False)]
    normal = np.cross(b-a, c-a)
    norm = np.linalg.norm(normal)
    if norm < 1e-8 or abs(normal[1])/norm < .8:
        continue
    inliers = np.abs((sample-a) @ (normal/norm)) < .045
    if inliers.sum() > best.sum():
        best = inliers
ground = sample[best]
origin = ground.mean(axis=0)
up = np.linalg.svd(ground-origin, full_matrices=False)[2][-1]
up *= np.sign(up[1])
axis = np.cross(up, [0, 1, 0])
qw = np.sqrt((1 + up[1])/2)
qv = axis / (2*qw)
data[:, idx] = xyz + 2*np.cross(qv, np.cross(qv, xyz) + qw*xyz)
data[:, idx[1]] -= origin @ up
qi = [fields.index("rot_"+str(k)) for k in range(4)]
w = data[:, qi[0]].copy()
v = data[:, qi[1:]].copy()
data[:, qi[0]] = qw*w - v@qv
data[:, qi[1:]] = qw*v + w[:, None]*qv + np.cross(qv,v)
with open(args.output,"wb") as dest:
    dest.write(header)
    data.tofile(dest)
print(json.dumps(dict(up=up.tolist(), groundOffset=float(origin@up), inliers=len(ground))))
