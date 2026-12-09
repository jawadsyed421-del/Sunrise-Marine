"""Split the aerial container-ship photo into three real-photo layers for the hero.

  assets/ship-photo.webp   the ship, cut along its hull, bow pointing up
  assets/wake-photo.webp   the white wake from the photo (alpha), same frame as the ship
  assets/water-tile.jpg    a seamless tile of the photo's own open water

usage: python tools/build_photo_layers.py <photo>
"""
import sys
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

OUT = Path(__file__).resolve().parent.parent / "assets"
src = Image.open(sys.argv[1]).convert("RGB")
W, H = src.size                                   # 1494 x 1052
A = np.asarray(src).astype(np.float32)

# ---------- hull geometry (measured on the photo) ----------
TIP_X, BOW_END, STERN = 140.5, 286.0, 1402.0
BEAM = 88.5
def cy(x): return 525.5 + (x - 285) * 0.0052        # the ship sits ~0.3 deg off level
def hw(x):
    if x < BOW_END:
        t = (BOW_END - x) / (BOW_END - TIP_X)
        return BEAM * max(0.0, 1 - t ** 1.5) ** 0.6
    return BEAM

def hull_poly(grow=0.0):
    xs = np.linspace(TIP_X - grow, STERN + grow, 900)
    top = [(x, cy(x) - max(0, hw(x)) - grow) for x in xs]
    bot = [(x, cy(x) + max(0, hw(x)) + grow) for x in xs]
    return top + bot[::-1]

SS = 4  # supersample masks for clean edges
def poly_mask(poly, blur):
    m = Image.new("L", (W * SS, H * SS), 0)
    ImageDraw.Draw(m).polygon([(x * SS, y * SS) for x, y in poly], fill=255)
    m = m.resize((W, H), Image.LANCZOS)
    return m.filter(ImageFilter.GaussianBlur(blur)) if blur else m

ship_mask = poly_mask(hull_poly(0.3), 0.6)

# ---------- wake: white foam only, inside the V behind the bow ----------
lum = A.min(axis=2)                                # foam is bright in every channel
foam = np.clip((lum - 95) / 105, 0, 1) ** 1.2
yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
up = 428 - 0.355 * (xx - 355)                      # upper wake arm
lo = 622 + 0.330 * (xx - 360)                      # lower wake arm
inside = np.clip(np.minimum(yy - (up - 55), (lo + 55) - yy) / 40, 0, 1) * np.clip((xx - 330) / 30, 0, 1)
foam *= inside
foam *= 1 - np.asarray(poly_mask(hull_poly(2.5), 1.5), np.float32) / 255   # not on the ship itself

# extend the stern wash: repeat the real foam just behind the stern, fading out
EXT = 420
wash_src = foam[:, int(STERN) + 4: W]
wash_cols = []
k = 0
while sum(c.shape[1] for c in wash_cols) < EXT:
    piece = wash_src if k % 2 == 0 else wash_src[:, ::-1]
    wash_cols.append(piece); k += 1
wash = np.concatenate(wash_cols, axis=1)[:, :EXT]
band = np.exp(-((yy[:, :EXT] - cy(STERN)) / 70) ** 2)          # keep it to the ship's track
wash = wash * band * np.linspace(1, 0, EXT)[None, :] ** 1.3
foam_full = np.concatenate([foam, wash], axis=1)
# fade the arms where the photo ends
fade = np.ones(W + EXT, np.float32); fade[W - 260:W] = np.linspace(1, 0, 260) ** 1.4
foam_full[:, :W] *= fade[None, :W] + (1 - fade[None, :W]) * band[:, :1]   # keep the stern wash continuous

frame_w = W + EXT
wake_rgba = np.zeros((H, frame_w, 4), np.uint8)
wake_rgba[..., :3] = 248
wake_rgba[..., 3] = (np.clip(foam_full, 0, 1) * 255).astype(np.uint8)
wake = Image.fromarray(wake_rgba, "RGBA")

ship = Image.new("RGBA", (frame_w, H), (0, 0, 0, 0))
ship.paste(src, (0, 0), ship_mask)

# rotate both: bow left -> bow up, then trim the frame to where things are
def up_right(im): return im.rotate(-90, expand=True, resample=Image.BICUBIC)
ship_u, wake_u = up_right(ship), up_right(wake)
top = int(TIP_X) - 40                                 # 40 px of water above the bow tip
ship_u = ship_u.crop((0, top, ship_u.width, ship_u.height))
wake_u = wake_u.crop((0, top, wake_u.width, wake_u.height))
ship_u.save(OUT / "ship-photo.webp", "WEBP", quality=94, method=6)
wake_u.save(OUT / "wake-photo.webp", "WEBP", quality=88, method=6)

# ---------- seamless open-water tile from the photo (top-left is wake-free) ----------
patch = src.crop((10, 10, 610, 300)).rotate(-90, expand=True)     # 290 x 600, ripples oriented like the ship
t = np.asarray(patch).astype(np.float32)
# flatten the sun gradient so repeats don't show as tiles
low = np.asarray(patch.filter(ImageFilter.GaussianBlur(60))).astype(np.float32)
t = t / np.maximum(low, 1) * low.reshape(-1, 3).mean(0)
h, w = t.shape[:2]
sh = np.roll(np.roll(t, h // 2, 0), w // 2, 1)
wy = 1 - np.abs(np.linspace(-1, 1, h))[:, None]
wx = 1 - np.abs(np.linspace(-1, 1, w))[None, :]
m = np.clip(np.minimum(wy, wx) * 3, 0, 1)[..., None]          # 1 in the middle, 0 at the tile edges
tile = t * m + sh * (1 - m)
Image.fromarray(np.clip(tile, 0, 255).astype(np.uint8)).resize((512, 1024), Image.LANCZOS) \
     .save(OUT / "water-tile.jpg", quality=92)

print("frame", ship_u.size, "bow at y=40, beam px", 2 * BEAM, "tile src", (w, h))
