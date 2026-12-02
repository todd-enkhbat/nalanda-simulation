"""
Quick look at a trained Gaussian-splat .ply: projects the splat centres (coloured by their base SH colour, weighted
by opacity) onto three views so the capture can be judged without a viewer, and prints its extent.

  <python with numpy> tools/splat/inspect_ply.py in.ply out_prefix
"""
import sys, subprocess
import numpy as np

src, out = sys.argv[1], sys.argv[2]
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
    data = np.frombuffer(f.read(n * 4 * len(props)), dtype=np.float32).reshape(n, len(props))
col = {p: i for i, p in enumerate(props)}
xyz = data[:, [col["x"], col["y"], col["z"]]]
C0 = 0.28209479177387814
rgb = np.clip(0.5 + C0 * data[:, [col["f_dc_0"], col["f_dc_1"], col["f_dc_2"]]], 0, 1)
op = 1 / (1 + np.exp(-data[:, col["opacity"]]))
keep = op > 0.3
xyz, rgb, op = xyz[keep], rgb[keep], op[keep]
lo, hi = np.percentile(xyz, 2, axis=0), np.percentile(xyz, 98, axis=0)
print("splats", n, "kept", keep.sum(), "extent 2-98%", lo.round(2), hi.round(2))

S = 700
for name, (a, b) in {"xy": (0, 1), "xz": (0, 2), "yz": (1, 2)}.items():
    img = np.zeros((S, S, 3)); w = np.zeros((S, S, 1))
    u = ((xyz[:, a] - lo[a]) / (hi[a] - lo[a]) * (S - 1)).astype(int)
    v = ((xyz[:, b] - lo[b]) / (hi[b] - lo[b]) * (S - 1)).astype(int)
    ok = (u >= 0) & (u < S) & (v >= 0) & (v < S)
    np.add.at(img, (v[ok], u[ok]), rgb[ok] * op[ok, None])
    np.add.at(w, (v[ok], u[ok]), op[ok, None])
    img = img / np.maximum(w, 1e-6)
    raw = out + name + ".raw"
    (np.clip(img, 0, 1) * 255).astype(np.uint8).tofile(raw)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", "rgb24", "-s", f"{S}x{S}", "-i", raw, out + name + ".png"], check=True)
    import os; os.remove(raw)
