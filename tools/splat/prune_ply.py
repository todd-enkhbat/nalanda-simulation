"""
Make a trained splat fit for the web: keep only well-defined splats (opacity) within `radius` of the subject's centre
(the floaters in the sky and the blurred foreground go), drop the view-dependent SH terms (base colour only), and turn
it right way up (Brush exports with y and z flipped relative to three.js).

  <python with numpy> tools/splat/prune_ply.py in.ply out.ply cx cy cz radius [min_opacity]
Centre and radius are in the file's own (exported) coordinates.
"""
import sys
import numpy as np

src, dst = sys.argv[1], sys.argv[2]
cx, cy, cz, rad = map(float, sys.argv[3:7])
minop = float(sys.argv[7]) if len(sys.argv) > 7 else 0.15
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
    d = np.frombuffer(f.read(n * 4 * len(props)), dtype=np.float32).reshape(n, len(props)).copy()
c = {p: i for i, p in enumerate(props)}
op = 1 / (1 + np.exp(-d[:, c["opacity"]]))
xyz = d[:, [c["x"], c["y"], c["z"]]]
dist = np.linalg.norm(xyz - np.array([cx, cy, cz]), axis=1)
# big, faint splats are haze; small or opaque ones carry the stone
scale = np.exp(d[:, [c["scale_0"], c["scale_1"], c["scale_2"]]]).max(axis=1)
keep = (op > minop) & (dist < rad) & (scale < rad * 0.3)
keep_props = ["x", "y", "z", "f_dc_0", "f_dc_1", "f_dc_2", "opacity", "scale_0", "scale_1", "scale_2", "rot_0", "rot_1", "rot_2", "rot_3"]
out = d[keep][:, [c[p] for p in keep_props]]
# right way up: rotate 180° about x (y -> -y, z -> -z), positions and orientations
out[:, 1] *= -1; out[:, 2] *= -1
w, x, y, z = out[:, 10].copy(), out[:, 11].copy(), out[:, 12].copy(), out[:, 13].copy()
# q' = (0,1,0,0) * q  (180° about x, applied on the left)
out[:, 10], out[:, 11], out[:, 12], out[:, 13] = -x, w, -z, y
hdr = "ply\nformat binary_little_endian 1.0\nelement vertex %d\n" % len(out) + "".join(f"property float {p}\n" for p in keep_props) + "end_header\n"
with open(dst, "wb") as f:
    f.write(hdr.encode())
    f.write(out.astype(np.float32).tobytes())
print("kept", len(out), "of", n, "->", dst)
