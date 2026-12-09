import os, sys
from PIL import Image, ImageDraw
OUT = sys.argv[1]; SS = 4
BG = (20, 83, 45, 255); FG = (255, 255, 255, 255)
def leaf(size, scale):
    S = size * SS; im = Image.new('RGBA', (S, S), (0, 0, 0, 0)); d = ImageDraw.Draw(im)
    c = S / 2; r = S * scale / 2
    # daun: dua lengkung membentuk bentuk lonjong miring
    pts = []
    import math
    for i in range(0, 181):
        t = math.radians(i); pts.append((c + r * 0.9 * math.sin(t) * 0.62 - r * 0.0, c - r * 0.95 * math.cos(t)))
    for i in range(180, -1, -1):
        t = math.radians(i); pts.append((c - r * 0.9 * math.sin(t) * 0.62, c - r * 0.95 * math.cos(t)))
    d.polygon(pts, fill=FG)
    d.line([c, c + r * 0.95, c, c - r * 0.55], fill=BG, width=int(S * 0.025))
    return im.resize((size, size), Image.LANCZOS)
def full(size, rnd):
    base = Image.new('RGBA', (size, size), BG); base.alpha_composite(leaf(size, 0.62))
    if rnd:
        m = Image.new('L', (size * SS, size * SS), 0); ImageDraw.Draw(m).ellipse([0, 0, size * SS - 1, size * SS - 1], fill=255)
        m = m.resize((size, size), Image.LANCZOS); o = Image.new('RGBA', (size, size), (0, 0, 0, 0)); o.paste(base, (0, 0), m); return o
    return base
L = {'mdpi': (48, 108), 'hdpi': (72, 162), 'xhdpi': (96, 216), 'xxhdpi': (144, 324), 'xxxhdpi': (192, 432)}
for k, (a, f) in L.items():
    p = os.path.join(OUT, 'mipmap-' + k); os.makedirs(p, exist_ok=True)
    full(a, False).save(os.path.join(p, 'ic_launcher.png')); full(a, True).save(os.path.join(p, 'ic_launcher_round.png'))
    leaf(f, 0.58).save(os.path.join(p, 'ic_launcher_foreground.png'))
