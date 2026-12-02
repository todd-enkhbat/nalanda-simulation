"""
Paint the palm-leaf (tāḍapatra) and wooden cover-board textures for the interface.

  /Applications/Blender.app/Contents/Resources/5.3/python/bin/python3.13 tools/ui/make_leaf.py apps/world/public/ui

Writes raw RGB(A) and converts with ffmpeg. The leaf is modelled on photographs of Pāla-period palm-leaf manuscripts:
a warm straw ground, long fibres running along the leaf, faint ribs, foxing and darker, worn edges and ends. The
cover is a lacquered wooden board (manuscripts were kept between painted boards).
"""
import sys, os, subprocess
import numpy as np

OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)
rng = np.random.default_rng(7)


def smooth_noise(h, w, sy, sx, oct=4):
    """Value noise: sum of upsampled random grids (bilinear), sy/sx = cell size of the first octave."""
    out = np.zeros((h, w))
    amp = 1.0
    for o in range(oct):
        gy, gx = max(2, int(h / sy) + 2), max(2, int(w / sx) + 2)
        g = rng.random((gy, gx))
        yy = np.linspace(0, gy - 1.001, h)
        xx = np.linspace(0, gx - 1.001, w)
        y0, x0 = yy.astype(int), xx.astype(int)
        fy, fx = (yy - y0)[:, None], (xx - x0)[None, :]
        fy, fx = fy * fy * (3 - 2 * fy), fx * fx * (3 - 2 * fx)
        a = g[y0][:, x0]; b = g[y0][:, x0 + 1]; c = g[y0 + 1][:, x0]; d = g[y0 + 1][:, x0 + 1]
        out += amp * (a * (1 - fx) * (1 - fy) + b * fx * (1 - fy) + c * (1 - fx) * fy + d * fx * fy)
        amp *= 0.5
        sy, sx = sy / 2, sx / 2
    return out / (2 - 2 ** (1 - oct))


def save(name, img, alpha=None):
    h, w, _ = img.shape
    data = np.clip(img * 255, 0, 255).astype(np.uint8)
    fmt = "rgb24"
    if alpha is not None:
        data = np.concatenate([data, np.clip(alpha * 255, 0, 255).astype(np.uint8)[..., None]], axis=2)
        fmt = "rgba"
    raw = os.path.join(OUT, name + ".raw")
    data.tofile(raw)
    subprocess.run(["ffmpeg", "-loglevel", "error", "-y", "-f", "rawvideo", "-pix_fmt", fmt, "-s", f"{w}x{h}", "-i", raw,
                    "-q:v", "3", os.path.join(OUT, name + ".jpg")], check=True)
    os.remove(raw)


# ── the leaf ──
H, W = 400, 1600
y = np.linspace(0, 1, H)[:, None]
x = np.linspace(0, 1, W)[None, :]
fib = smooth_noise(H, W, 2.5, 500, 3)                      # long fibres along the leaf
fine = smooth_noise(H, W, 1.2, 60, 2)
blot = smooth_noise(H, W, 140, 260, 4)                   # age stains
grain = rng.random((H, W))
ribs = np.zeros((H, 1))
for r in rng.uniform(0.06, 0.94, 9):                     # faint ribs (veins) of the leaf
    ribs += np.exp(-((y - r) / 0.0035) ** 2) * rng.uniform(0.3, 1)
ribs = ribs * (0.6 + 0.4 * smooth_noise(1, W, 1, 300, 2))

base = np.array([0.88, 0.77, 0.56])                     # straw
dark = np.array([0.55, 0.38, 0.20])
t = 0.32 * (fib - 0.5) + 0.14 * (fine - 0.5) + 0.04 * (grain - 0.5)
stain = np.clip((blot - 0.5) * 1.6, 0, 1) * 0.5
img = base[None, None, :] * (1 + 0.22 * t[..., None]) * (1 - stain[..., None] * 0.35)
img = img * (1 - 0.07 * ribs[..., None])
# foxing: small brown spots
for _ in range(14):
    cy, cx, r = rng.random(), rng.random(), rng.uniform(0.0015, 0.006)
    d = ((y - cy) / (r * 4)) ** 2 + ((x - cx) / r) ** 2
    img = img * (1 - 0.10 * np.exp(-d * 3)[..., None])
# worn, darkened long edges and ends
edge = np.clip(np.minimum(y, 1 - y) / 0.09, 0, 1) ** 0.6
ends = np.clip(np.minimum(x, 1 - x) / 0.035, 0, 1) ** 0.5
wear = edge * ends
img = img * (0.62 + 0.38 * wear[..., None]) + (dark - base)[None, None, :] * 0.0
img = img * np.array([1.0, 0.98, 0.93])[None, None, :]
save("leaf", np.clip(img, 0, 1))

# ── the cover board: lacquered wood, dark red-brown, with grain ──
H, W = 300, 1600
y = np.linspace(0, 1, H)[:, None]
x = np.linspace(0, 1, W)[None, :]
g1 = smooth_noise(H, W, 6, 400, 4)
warp = smooth_noise(H, W, 60, 300, 3)
rings = 0.5 + 0.5 * np.sin((y * 70 + warp * 9) * np.pi)
wood = np.array([0.30, 0.12, 0.07])
img = wood[None, None, :] * (0.75 + 0.35 * g1[..., None] + 0.12 * rings[..., None])
lac = np.clip(1 - np.abs(y - 0.3) * 2.6, 0, 1) ** 2 * 0.10   # lacquer sheen
img = img + lac[..., None]
edge = np.clip(np.minimum(y, 1 - y) / 0.06, 0, 1) ** 0.5 * np.clip(np.minimum(x, 1 - x) / 0.012, 0, 1) ** 0.5
img = img * (0.55 + 0.45 * edge[..., None])
save("cover", np.clip(img, 0, 1))
print("ok")
