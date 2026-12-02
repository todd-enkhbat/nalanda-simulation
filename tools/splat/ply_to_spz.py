"""
Pack a Gaussian-splat .ply (base colour only) into Niantic's compressed .spz (version 2), which Spark loads:
24-bit fixed-point positions, 8-bit opacity, colour, log-scale and rotation, all gzipped — about a tenth of the .ply.

  <python with numpy> tools/splat/ply_to_spz.py in.ply out.spz
"""
import sys, gzip, struct
import numpy as np

src, dst = sys.argv[1], sys.argv[2]
with open(src, "rb") as f:
    props, n = [], 0
    while True:
        line = f.readline().decode().strip()
        if line.startswith("element vertex"):
            n = int(line.split()[-1])
        elif line.startswith("property"):
            props.append(line.split()[-1])
        elif line == "end_header":
            break
    d = np.frombuffer(f.read(n * 4 * len(props)), dtype=np.float32).reshape(n, len(props))
c = {p: i for i, p in enumerate(props)}
FRAC = 12
pos = np.round(d[:, [c["x"], c["y"], c["z"]]] * (1 << FRAC)).astype(np.int64)
pos = np.clip(pos, -(1 << 23), (1 << 23) - 1) & 0xFFFFFF
pb = np.stack([pos & 0xFF, (pos >> 8) & 0xFF, (pos >> 16) & 0xFF], axis=-1).astype(np.uint8).reshape(n, 9)
alpha = np.clip(np.round(255 / (1 + np.exp(-d[:, c["opacity"]]))), 0, 255).astype(np.uint8)
col = np.clip(np.round(d[:, [c["f_dc_0"], c["f_dc_1"], c["f_dc_2"]]] * (0.15 * 255) + 0.5 * 255), 0, 255).astype(np.uint8)
scl = np.clip(np.round((d[:, [c["scale_0"], c["scale_1"], c["scale_2"]]] + 10) * 16), 0, 255).astype(np.uint8)
q = d[:, [c["rot_0"], c["rot_1"], c["rot_2"], c["rot_3"]]].astype(np.float64)
q /= np.linalg.norm(q, axis=1, keepdims=True)
q[q[:, 0] < 0] *= -1  # w >= 0, so w can be recovered from x, y, z
rot = np.clip(np.round(q[:, 1:] * 127.5 + 127.5), 0, 255).astype(np.uint8)
body = struct.pack("<IIIBBBB", 0x5053474E, 2, n, 0, FRAC, 0, 0) + pb.tobytes() + alpha.tobytes() + col.tobytes() + scl.tobytes() + rot.tobytes()
with gzip.open(dst, "wb", compresslevel=9) as f:
    f.write(body)
print("wrote", dst, n, "splats")
