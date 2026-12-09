"""Rebuild the container ship from the reference photo as a crisp 8K render.

Container colours, bay positions, bow and bridge layout are sampled from the
photo; everything is then redrawn at 8K so it stays sharp at any size.

usage: python tools/build_ship_8k.py <reference-photo>
"""
import sys, random
from pathlib import Path
import numpy as np
from PIL import Image, ImageDraw, ImageFilter

ROOT = Path(__file__).resolve().parent.parent
SRC = Image.open(sys.argv[1]).convert("RGB")
A = np.asarray(SRC).astype(float)
random.seed(7)

# ---- geometry measured on the photo (pixels of the original image) ----
BOW, STERN, CY, HW = 59.5, 330.5, 130.5, 23.0
BOW_END = 106.0
BAYS = [(84, 102.5, 7), (105, 122.6, 10), (125, 142.6, 10), (145, 162.6, 10),
        (165, 181.8, 10), (185, 202.6, 10), (206, 221.8, 10), (226, 242.6, 10),
        (246, 262.6, 10), (289, 308.6, 10), (311, 329.0, 10)]
BRIDGE = (265.5, 288.0)
Y_TOP, Y_BOT = 109.2, 151.8          # container stack edges (full-width bays)
Y_TOP_F, Y_BOT_F = 115.0, 146.0      # narrower forward bay

W8K = 7680
S = W8K / (STERN - BOW + 2)          # px per photo pixel
PAD = int(1.2 * S)
H = int((2 * HW + 2.4) * S)

def X(x): return (x - BOW + 1) * S
def Y(y): return (y - (CY - HW - 1.2)) * S

def hw_at(x):
    if x < BOW_END:
        t = (BOW_END - x) / (BOW_END - BOW)
        return HW * max(0.0, 1 - t ** 1.6) ** 0.8
    if x > STERN - 2:
        return HW - (x - (STERN - 2)) * 1.1
    return HW

def hull_poly(inset=0.0, scale=1):
    top, bot = [], []
    for i in range(801):
        x = BOW + inset * 1.6 + (STERN - inset - BOW - inset * 1.6) * i / 800
        h = max(0.0, hw_at(x) - inset)
        top.append((X(x) * scale, Y(CY - h) * scale))
        bot.append((X(x) * scale, Y(CY + h) * scale))
    return top + bot[::-1]

def sample(x0, x1, y0, y1):
    xs, xe = int(round(x0 + .6)), int(round(x1 - .6))
    ys, ye = int(round(y0 + .7)), int(round(y1 - .7))
    xe, ye = max(xe, xs + 1), max(ye, ys + 1)
    return np.median(A[ys:ye, xs:xe].reshape(-1, 3), axis=0)

def grade(c):
    """Clean up the JPEG colour: more saturation, slightly richer."""
    c = np.asarray(c, float)
    g = c.mean()
    c = g + (c - g) * 1.12
    c = (c - 128) * 1.04 + 128
    return tuple(int(v) for v in np.clip(c, 0, 255))

def shade(c, k):
    return tuple(int(np.clip(v * k, 0, 255)) for v in c)

img = Image.new("RGBA", (W8K + PAD, H), (0, 0, 0, 0))

# ---- hull (anti-aliased by drawing the mask at 2x) ----
def poly_mask(poly2x):
    m = Image.new("L", (img.width * 2, img.height * 2), 0)
    ImageDraw.Draw(m).polygon(poly2x, fill=255)
    return m.resize(img.size, Image.LANCZOS)

hull_mask = poly_mask(hull_poly(0, 2))
deck_mask = poly_mask(hull_poly(0.9, 2))
img.paste((22, 34, 42, 255), (0, 0), hull_mask)            # black hull rim
img.paste((84, 96, 102, 255), (0, 0), deck_mask)           # deck steel
d = ImageDraw.Draw(img)

# hull side highlight (thin light line inside the rim)
d.line(hull_poly(0.55)[:801], fill=(150, 165, 172, 255), width=max(2, int(S * .12)))

# ---- forecastle: green deck with markings ----
green = grade(sample(64, 80, 124, 137))
fore = Image.new("L", img.size, 0)
ImageDraw.Draw(fore).polygon(hull_poly(1.1), fill=255)
clip = Image.new("L", img.size, 0)
ImageDraw.Draw(clip).rectangle([0, 0, X(83.5), H], fill=255)
from PIL import ImageChops
fore = ImageChops.multiply(fore, clip)
img.paste(green + (255,), (0, 0), fore)
d = ImageDraw.Draw(img)
for k in (1, -1):  # white walkway lines following the bow
    pts = [(X(x), Y(CY + k * max(0, hw_at(x) - 3.2))) for x in np.linspace(66, 83.5, 60)]
    d.line(pts, fill=(235, 240, 238, 255), width=int(S * .22))
for (x, y) in [(70, 126), (70, 135), (76, 123), (76, 138)]:  # windlasses / bollards
    r = S * 1.2
    d.ellipse([X(x) - r, Y(y) - r, X(x) + r, Y(y) + r], fill=(46, 58, 64, 255), outline=(190, 200, 204, 255), width=int(S * .12))
d.polygon([(X(64.5), Y(CY)), (X(68.5), Y(CY - 1.4)), (X(68.5), Y(CY + 1.4))], fill=(240, 240, 236, 255))

# ---- containers ----
def container(x0, x1, y0, y1, col):
    x0p, x1p, y0p, y1p = X(x0), X(x1), Y(y0), Y(y1)
    gap = max(2, S * .09)
    d.rectangle([x0p, y0p, x1p, y1p], fill=(26, 30, 34, 255))
    x0p += gap; x1p -= gap; y0p += gap; y1p -= gap
    col = shade(col, random.uniform(.95, 1.05))
    d.rectangle([x0p, y0p, x1p, y1p], fill=col + (255,))
    # roof corrugation ribs
    step = S * .34
    x = x0p + step * .5
    i = 0
    while x < x1p - 1:
        d.line([(x, y0p), (x, y1p)], fill=shade(col, .86 if i % 2 else 1.08) + (255,), width=max(2, int(S * .07)))
        x += step; i += 1
    # door ends + light/shadow edges
    end = S * .28
    d.rectangle([x0p, y0p, x0p + end, y1p], fill=shade(col, .8) + (255,))
    d.rectangle([x1p - end, y0p, x1p, y1p], fill=shade(col, .8) + (255,))
    d.rectangle([x0p, y0p, x1p, y0p + S * .1], fill=shade(col, 1.18) + (255,))
    d.rectangle([x0p, y1p - S * .12, x1p, y1p], fill=shade(col, .7) + (255,))

for (bx0, bx1, rows) in BAYS:
    y0, y1 = (Y_TOP_F, Y_BOT_F) if rows == 7 else (Y_TOP, Y_BOT)
    rh = (y1 - y0) / rows
    for r in range(rows):
        cy0, cy1 = y0 + r * rh, y0 + (r + 1) * rh
        mid = (bx0 + bx1) / 2
        left, right = sample(bx0, mid, cy0, cy1), sample(mid, bx1, cy0, cy1)
        if np.abs(left - right).sum() > 70:          # two 20 ft boxes
            container(bx0, mid, cy0, cy1, grade(left))
            container(mid, bx1, cy0, cy1, grade(right))
        else:
            container(bx0, bx1, cy0, cy1, grade((left + right) / 2))
    # lashing bridge / hatch line at the forward edge of each bay
    d.rectangle([X(bx0 - 1.6), Y(y0 - .4), X(bx0 - .4), Y(y1 + .4)], fill=(38, 46, 52, 255))

# ---- bridge / accommodation block ----
bx0, bx1 = BRIDGE
bg = grade(sample(266, 268, 112, 120))
d.rectangle([X(bx0), Y(CY - HW + 1), X(bx1), Y(CY + HW - 1)], fill=(60, 140, 100, 255))   # green deck
d.rectangle([X(bx0 + 1.6), Y(CY - HW + .6), X(bx0 + 3.4), Y(CY + HW - .6)], fill=(236, 240, 240, 255))  # wheelhouse + wings
d.rectangle([X(bx0 + 1.6), Y(CY - HW + .6), X(bx0 + 2.2), Y(CY + HW - .6)], fill=(20, 34, 48, 255))   # bridge windows
d.rectangle([X(bx0 + 3.4), Y(CY - 9.5), X(bx1 - 4), Y(CY + 9.5)], fill=(226, 231, 233, 255))    # accommodation roof
for i, yy in enumerate(np.linspace(CY - 8, CY + 6, 5)):   # roof units
    d.rectangle([X(bx0 + 6 + (i % 2) * 3), Y(yy), X(bx0 + 8 + (i % 2) * 3), Y(yy + 1.8)], fill=(178, 186, 190, 255))
d.rounded_rectangle([X(bx1 - 9), Y(CY - 3.2), X(bx1 - 5), Y(CY + 3.2)], radius=S * .8, fill=(36, 38, 42, 255))  # funnel
d.rectangle([X(bx1 - 9), Y(CY - 3.2), X(bx1 - 8.2), Y(CY + 3.2)], fill=(196, 40, 40, 255))
for k in (-1, 1):  # orange lifeboats
    yy = CY + k * 11.5
    d.rounded_rectangle([X(bx0 + 7), Y(yy - 1.2), X(bx0 + 13), Y(yy + 1.2)], radius=S * 1.1, fill=(245, 120, 30, 255))
d.line([(X(bx0 + 5), Y(CY)), (X(bx0 + 5), Y(CY))], fill=(0, 0, 0, 255))

# ---- stern deck ----
d.rectangle([X(329.2), Y(CY - HW + 1.4), X(STERN - .8), Y(CY + HW - 1.4)], fill=(84, 96, 102, 255))

# ---- photographic pass ----
arr = np.asarray(img).astype(float)
# 2) weathering: soft blotches + streaks along the deck
rng = np.random.default_rng(11)
blot = Image.fromarray((rng.random((img.height // 40 + 2, img.width // 40 + 2)) * 255).astype(np.uint8)).resize(img.size, Image.BICUBIC)
streak = Image.fromarray((rng.random((img.height // 6 + 2, img.width // 160 + 2)) * 255).astype(np.uint8)).resize(img.size, Image.BICUBIC)
wear = (np.asarray(blot, float) / 255 - .5) * .05 + (np.asarray(streak, float) / 255 - .5) * .035
arr[..., :3] *= (1 + wear)[..., None]
# ---- lighting: soft cylinder shading across the beam + fine grain ----
yy = np.linspace(-1, 1, img.height)[:, None]
light = 1.04 - 0.10 * yy ** 2 - 0.04 * yy          # light from the top of the frame
arr[..., :3] *= light[..., None]
rng = np.random.default_rng(3)
arr[..., :3] += rng.normal(0, 2.2, arr[..., :3].shape)
arr[..., 3] = np.asarray(hull_mask)
img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8), "RGBA")
img = img.crop(img.getbbox())

out = ROOT / "assets"
img.save(out / "ship-8k.png", dpi=(300, 300), optimize=True)
up = img.rotate(-90, expand=True, resample=Image.BICUBIC)        # bow pointing up
web = up.resize((560, round(up.height * 560 / up.width)), Image.LANCZOS)
web.save(out / "ship.webp", "WEBP", quality=92, method=6)
print("8K:", img.size, " web:", web.size)
